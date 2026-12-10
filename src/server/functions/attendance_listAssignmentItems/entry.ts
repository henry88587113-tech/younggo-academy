import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_listAssignmentItems
 * 학습 완료형 출석 시스템 — Assignment 의 LearningAssignmentItem 목록 조회.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - assignment_id 는 서버에서 조회하여 academy_id 일치 확인.
 *   - Teacher 는 담당 반/학생 범위의 Assignment만 조회.
 *   - sequence_no ascending 정렬.
 *   - READ ONLY. LearningAssignmentItem 외 접근 없음.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-ITEM-LIST';

function fail(error_code, error_message, status) {
  return jsonResponse(
    { success: false, error_code, error_message },
    { status: status || 400 }
  );
}

function itemToDTO(it) {
  return {
    id: it.id,
    game_code: it.game_code,
    requirement_type: it.requirement_type,
    required_count: it.required_count,
    min_accuracy_percent: it.min_accuracy_percent,
    sequence_no: it.sequence_no,
    is_required: it.is_required,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. 인증 / 권한 / tenant
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { success: false, error_code: ctx.error_code, error_message: ctx.error_message },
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

    // 5. Teacher Assignment scope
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

    // 6. Item 조회 (academy_id + assignment_id)
    const items = await svc.entities.LearningAssignmentItem.filter({
      academy_id: academyId,
      assignment_id: assignmentId,
    });

    // 7. sequence_no ascending 정렬
    const sorted = (items || []).slice().sort((a, b) => (a.sequence_no || 0) - (b.sequence_no || 0));

    // 8. SAFE DTO 반환
    return jsonResponse({
      ok: true,
      assignment_id: assignmentId,
      count: sorted.length,
      items: sorted.map(itemToDTO),
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: ERROR_PREFIX + '-500',
        error_message: error.message || 'Assignment Item 목록 조회에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}