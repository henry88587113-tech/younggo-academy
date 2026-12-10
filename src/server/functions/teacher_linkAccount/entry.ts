import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';
import { linkAccountToUser } from '../../shared/accountLinking.ts';

/**
 * teacher_linkAccount
 * TeacherProfile 에 실제 로그인 User 를 연결한다.
 *
 * 입력: { teacher_id, user_email }
 * academy_id, user_id 는 클라이언트에서 받지 않는다.
 *
 * 처리 순서:
 * 1. Academy 관리자 인증 → academy_id, svc 도출
 * 2. TeacherProfile 소속 검증 (cross-academy 방지)
 * 3. 이미 user_id 연결 여부 확인 (ALREADY-LINKED)
 * 4. 이메일 정규화 + Base44 User 조회
 * 5. 역할 충돌 검증 (다른 학원 TEACHER, 다른 역할 카테고리)
 * 6. Profile 중복 연결 검사 (한 User → 한 TeacherProfile)
 * 7. AcademyMember 생성 또는 재활성화
 * 8. TeacherProfile.user_id 연결
 *
 * 에러 코드: TEACHER-ACCOUNT-003 ~ TEACHER-ACCOUNT-008
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;

    const body = await getJsonBody(req);
    const teacher_id = (body.teacher_id || '').trim();
    const user_email = body.user_email || '';

    if (!teacher_id) {
      return jsonResponse(fail('TEACHER-ACCOUNT-001', '강사 ID가 필요합니다.'));
    }
    if (!user_email || !user_email.trim()) {
      return jsonResponse(fail('TEACHER-ACCOUNT-002', '이메일이 필요합니다.'));
    }

    const result = await linkAccountToUser({
      svc,
      academyId: academy_id,
      profileId: teacher_id,
      profileEmail: user_email,
      profileEntityName: 'TeacherProfile',
      targetRole: 'TEACHER',
      prefix: 'TEACHER-ACCOUNT-',
    });

    if (!result.success) {
      return jsonResponse(result);
    }

    return jsonResponse(result);
  } catch (error) {
    return jsonResponse(fail('TEACHER-ACCOUNT-002', error.message), { status: 500 });
  }
}