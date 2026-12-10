import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_cancelAssignment
 * 학습 완료형 출석 시스템 — Assignment 상태 전이 (DRAFT/PUBLISHED → CANCELLED).
 *
 * V1 정책:
 *   - DRAFT → CANCELLED: 항상 허용.
 *   - PUBLISHED → CANCELLED: assignment_date 이전(학습 적용 시점 전)에만 허용.
 *   - CANCELLED / ARCHIVED: 거부.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - assignment_id 는 서버에서 조회하여 academy_id 일치 확인 (body academy_id 신뢰 금지).
 *   - Teacher 는 담당 반/학생 범위의 Assignment만 접근.
 *   - 모든 검증이 통과한 후에만 LearningAssignment.update 수행.
 *   - Item / AttendanceRecord / GameResult 접근 없음.
 *   - published_at 등 기존 필드 보존 (status만 변경).
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-CANCEL';

function fail(error_code, error_message, status) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message: error_message } },
    { status: status || 400 }
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. 인증 / 권한 / tenant
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error_code, message: ctx.error_message } },
        { status: 403 }
      );
    }

    const svc = base44.asServiceRole;
    const academyId = ctx.academy.id;

    // 2. body 파싱
    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    // 3. assignment_id 검증
    const assignmentId = typeof body.assignment_id === 'string' ? body.assignment_id.trim() : '';
    if (!assignmentId) {
      return fail(ERROR_PREFIX + '-001', 'assignment_id는 필수입니다.');
    }

    // 4. Assignment 서버 조회
    let assignment = null;
    try {
      assignment = await svc.entities.LearningAssignment.get(assignmentId);
    } catch (e) {
      assignment = null;
    }
    if (!assignment) {
      return fail(ERROR_PREFIX + '-002', 'Assignment를 찾을 수 없습니다. (ASSIGNMENT-NOT-FOUND)', 404);
    }
    // Cross-Academy 차단
    if (assignment.academy_id !== academyId) {
      return fail(ERROR_PREFIX + '-003', '다른 학원의 Assignment에 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
    }

    // 5. Teacher scope
    if (ctx.actorRole === 'TEACHER') {
      if (assignment.target_type === 'CLASS') {
        if (!assignment.class_id || !canManageAttendanceClass(ctx, assignment.class_id)) {
          return fail(ERROR_PREFIX + '-004', '해당 Assignment에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
        }
      } else if (assignment.target_type === 'STUDENT') {
        let profile = null;
        try {
          profile = await svc.entities.StudentProfile.get(assignment.student_id);
        } catch (e) {
          profile = null;
        }
        if (!profile || profile.academy_id !== academyId || !profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-005', '해당 Assignment에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
    }

    // 6. 상태 전이 검증
    const status = assignment.status;

    if (status === 'CANCELLED' || status === 'ARCHIVED') {
      return fail(ERROR_PREFIX + '-006', '이미 취소되었거나 보관된 Assignment입니다. (ALREADY-CANCELLED)', 403);
    }

    if (status === 'DRAFT') {
      // DRAFT → CANCELLED: 항상 허용
    } else if (status === 'PUBLISHED') {
      // PUBLISHED → CANCELLED: assignment_date 이전(학습 적용 시점 전)에만 허용
      const assignmentDateMs = new Date(assignment.assignment_date).getTime();
      if (isNaN(assignmentDateMs)) {
        return fail(ERROR_PREFIX + '-007', 'assignment_date가 유효하지 않습니다. (INVALID-ASSIGNMENT-DATE)');
      }
      if (Date.now() >= assignmentDateMs) {
        return fail(ERROR_PREFIX + '-008', '학습 적용 시각이 이미 시작/지났으므로 취소할 수 없습니다. (CANCEL-WINDOW-CLOSED)', 403);
      }
    } else {
      return fail(ERROR_PREFIX + '-009', '알 수 없는 Assignment 상태입니다. (UNKNOWN-STATUS)', 400);
    }

    // 7. WRITE — status = CANCELLED only (기존 필드 보존)
    const updated = await svc.entities.LearningAssignment.update(assignmentId, {
      status: 'CANCELLED',
    });

    // 8. SAFE DTO 반환
    return jsonResponse({
      ok: true,
      assignment: {
        id: updated.id,
        title: updated.title,
        status: updated.status,
        assignment_date: updated.assignment_date,
        due_at: updated.due_at,
        attendance_required: updated.attendance_required,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: ERROR_PREFIX + '-500',
          message: error.message || 'Assignment 취소에 실패했습니다.',
        },
      },
      { status: 500 }
    );
  }
}