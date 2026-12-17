import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { seedAcademyOwnerIndexes } from '../../../lib/academyOwnerIndex.js';
import { validateAdminLinkRole, isAdminRole } from '../../shared/academyRolePolicy.ts';

/**
 * academy_linkAdmin
 * HQ 관리자가 사용자를 특정 학원의 ACADEMY_OWNER 또는 ACADEMY_ADMIN 으로 연결한다.
 *
 * V2 정책 (역할 덮어쓰기 금지):
 *   - 전역 STUDENT / TEACHER membership → ACADEMY_ADMIN/OWNER 연결 거부 (ADMIN-LINK-GLOBAL-ROLE-CONFLICT)
 *   - 전역 StudentProfile / TeacherProfile user_id 연결 → 관리자 연결 거부 (ADMIN-LINK-GLOBAL-ROLE-CONFLICT)
 *   - ACADEMY_OWNER → ACADEMY_ADMIN downgrade 금지 (ALREADY_HIGHER_ROLE)
 *   - ACADEMY_ADMIN 중복 → idempotent (ALREADY_LINKED)
 *   - 다른 학원의 관리자 → 거부 (MULTI-ACADEMY-DENIED, 기존 정책 유지)
 *
 * 데이터 변경 순서: 모든 검증 후에만 create 수행.
 * 검증 도중 오류 발생 시 AcademyMember / StudentProfile / TeacherProfile 변경 없음.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    const { academy_id, user_email, role } = body;

    if (!academy_id || !user_email || !role) {
      return jsonResponse(fail('ONBOARDING-001', 'academy_id, user_email, role 는 필수입니다.'));
    }
    if (role !== 'ACADEMY_OWNER' && role !== 'ACADEMY_ADMIN') {
      return jsonResponse(fail('ONBOARDING-003', '역할은 ACADEMY_OWNER 또는 ACADEMY_ADMIN 이어야 합니다.'));
    }

    // 1. 학원 존재 확인
    let academy;
    try {
      academy = await svc.entities.Academy.get(academy_id);
    } catch (e) {
      return jsonResponse(fail('ADMIN-LINK-ACADEMY-NOT-FOUND', '학원을 찾을 수 없습니다.'));
    }

    // 2. 사용자 조회 (email)
    const users = await svc.entities.User.filter({ email: String(user_email).trim().toLowerCase() });
    if (!users || users.length === 0) {
      return jsonResponse(
        fail('ADMIN-LINK-USER-NOT-FOUND', '해당 이메일의 사용자를 찾을 수 없습니다. 먼저 회원가입이 필요합니다.')
      );
    }
    const targetUser = users[0];

    // 3. 기존 멤버십 전체 조회
    const existing = await svc.entities.AcademyMember.filter({ user_id: targetUser.id });

    // 3a. 다른 학원의 ACTIVE 관리자인 경우 → DENY (기존 정책 유지)
    const existingActiveAdmin = (existing || []).filter(
      (m) => isAdminRole(m.role) && m.status === 'ACTIVE'
    );
    if (existingActiveAdmin.length > 0) {
      const otherAcademyAdmin = existingActiveAdmin.some((m) => m.academy_id !== academy_id);
      if (otherAcademyAdmin) {
        return jsonResponse(
          fail('ONBOARDING-005', '해당 사용자는 이미 다른 학원의 관리자입니다. (MULTI-ACADEMY-DENIED)')
        );
      }
      // 3b. 이 학원의 기존 ACTIVE 관리자 처리
      const thisAcademyAdmin = existingActiveAdmin.find((m) => m.academy_id === academy_id);
      if (thisAcademyAdmin) {
        // ACADEMY_OWNER → ACADEMY_ADMIN downgrade 금지
        if (thisAcademyAdmin.role === 'ACADEMY_OWNER' && role === 'ACADEMY_ADMIN') {
          return jsonResponse({
            success: true,
            data: {
              academy_id,
              user_id: targetUser.id,
              membership_id: thisAcademyAdmin.id,
              role: thisAcademyAdmin.role,
              link_status: 'ALREADY_HIGHER_ROLE',
              action: 'already_linked',
              user_email: targetUser.email,
            },
          });
        }
        // 동일 역할 또는 ADMIN→OWNER 요청 → idempotent (ALREADY_LINKED)
        return jsonResponse({
          success: true,
          data: {
            academy_id,
            user_id: targetUser.id,
            membership_id: thisAcademyAdmin.id,
            role: thisAcademyAdmin.role,
            link_status: 'ALREADY_LINKED',
            action: 'already_linked',
            user_email: targetUser.email,
          },
        });
      }
    }

    // 4. 전역 역할 충돌 검증 (전역 STUDENT / TEACHER membership + Profile)
    //    어느 학원에서든 학생/강사로 연결된 계정은 관리자 역할로 사용할 수 없다.
    //    [제거된 위험 코드] 기존 V1: membership.role = role 로 덮어쓰기
    const conflictCheck = await validateAdminLinkRole(svc, targetUser.id, academy_id);
    if (conflictCheck.error) return jsonResponse(conflictCheck.error);

    // 5. 이 학원의 비활성 관리자 멤버십 확인 (INACTIVE/SUSPENDED)
    //    자동 재활성화하지 않고 안전하게 거부한다 (정책 불명확 → 임의 전환 금지).
    const inactiveAdmin = (existing || []).find(
      (m) => m.academy_id === academy_id && isAdminRole(m.role) && m.status !== 'ACTIVE'
    );
    if (inactiveAdmin) {
      return jsonResponse(
        fail('ADMIN-LINK-INACTIVE-ADMIN', '기존 관리자 멤버십이 비활성 상태입니다. 별도 처리가 필요합니다. (INACTIVE-ADMIN)')
      );
    }

    // 6. 모든 검증 통과 → 신규 멤버십 생성
    const membership = await svc.entities.AcademyMember.create({
      user_id: targetUser.id,
      academy_id,
      role,
      status: 'ACTIVE',
    });

    // 원장·관리자 신원 인덱스 — 2027 신청서 읽기 권한(규칙)에 쓰인다. 본사 세션이라 생성 가능.
    try {
      await seedAcademyOwnerIndexes(academy_id, academy.academy_code || '');
    } catch (e) {
      /* 실패해도 연결 자체는 성공 */
    }

    return jsonResponse({
      success: true,
      data: {
        membership_id: membership.id,
        academy_id,
        user_id: targetUser.id,
        user_email: targetUser.email,
        role,
        link_status: 'LINKED',
        action: 'created',
      },
    });
  } catch (error) {
    return jsonResponse(fail('ONBOARDING-007', error.message), { status: 500 });
  }
}