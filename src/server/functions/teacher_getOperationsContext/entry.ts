import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext } from '../../shared/attendanceAuth.ts';

/**
 * teacher_getOperationsContext
 * TEACHER 전용 운영 Context 조회 (숙제/출석 UI 진입용).
 *
 * 절대 원칙:
 *   - academyAuth / resolveAcademyContext는 수정하지 않는다. (TEACHER 추가 금지)
 *   - attendanceAuth.resolveAttendanceManagerContext를 재사용한다. (새 auth helper 생성 금지)
 *   - actorRole이 정확히 TEACHER일 때만 성공. OWNER/ADMIN은 거부.
 *   - 모든 context는 서버에서 결정. 클라이언트 payload(academy_id/teacher_id/class_id/role) 신뢰 금지.
 *   - DB WRITE 0. Entity create/update/delete 0.
 *   - Academy management 권한 의미의 값 노출 금지.
 *   - HQ auth 사용 금지.
 *
 * Safe DTO:
 *   { ok, role, user, academy, teacher, allowed_class_ids }
 */

function fail(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 403 }
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. attendanceAuth 재사용 — 서버에서 context 결정
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return fail(ctx.error_code, ctx.error_message, 403);
    }

    // 2. TEACHER only — OWNER/ADMIN 거부
    if (ctx.actorRole !== 'TEACHER') {
      return fail(
        'TEACHER-CTX-001',
        '강사 전용 컨텍스트입니다. (ROLE-NOT-TEACHER)',
        403
      );
    }

    // 3. TeacherProfile 검증 — attendanceAuth에서 이미 검증되었으나 이중 확인
    const teacherProfile = ctx.teacherProfile;
    if (!teacherProfile) {
      return fail('TEACHER-CTX-002', '강사 프로필이 없습니다.', 403);
    }
    if (teacherProfile.user_id !== ctx.user.id) {
      return fail('TEACHER-CTX-003', '강사 프로필 사용자 정보가 일치하지 않습니다.', 403);
    }
    if (teacherProfile.academy_id !== ctx.academy.id) {
      return fail('TEACHER-CTX-004', '강사 프로필 학원 정보가 일치하지 않습니다.', 403);
    }

    // 4. allowedClassIds 서버 도출값 그대로 사용 (빈 배열 우회 금지 — attendanceAuth 정책 준수)
    const allowedClassIds = ctx.allowedClassIds;
    if (!Array.isArray(allowedClassIds) || allowedClassIds.length === 0) {
      return fail('TEACHER-CTX-005', '담당 반이 없습니다. (NO-ASSIGNED-CLASSES)', 403);
    }

    // 5. Safe DTO — 불필요한 내부 필드 노출 금지
    return jsonResponse({
      ok: true,
      role: 'TEACHER',
      user: {
        id: ctx.user.id,
        email: ctx.user.email,
        full_name: ctx.user.full_name,
      },
      academy: {
        id: ctx.academy.id,
        academy_name: ctx.academy.academy_name,
      },
      teacher: {
        id: teacherProfile.id,
        name: teacherProfile.teacher_name,
      },
      allowed_class_ids: allowedClassIds,
    });
  } catch (error) {
    return fail(
      'TEACHER-CTX-000',
      error.message || '강사 운영 컨텍스트 확인에 실패했습니다.',
      500
    );
  }
}