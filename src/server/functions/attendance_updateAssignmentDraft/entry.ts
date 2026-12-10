import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_updateAssignmentDraft
 * 학습 완료형 출석 시스템 — DRAFT 상태의 Assignment 기본정보 수정.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - body.academy_id 신뢰 금지 → context.academy.id 사용.
 *   - status !== DRAFT 이면 수정 거부 (PUBLISHED/CANCELLED/ARCHIVED 차단).
 *   - status / published_at / created_by_user_id / created_by_role / academy_id 수정 금지.
 *   - title / target_type / class_id / student_id / assignment_date / due_at /
 *     attendance_required / timezone 만 수정.
 *   - target_type = CLASS → class_id 필수, student_id 제거.
 *   - target_type = STUDENT → student_id 필수, class_id 제거.
 *   - Teacher 는 기존 attendanceAuth + class scope 정책 그대로 적용.
 *   - LearningAssignmentItem / AttendanceRecord / GameResult / GameSession 접근 없음.
 *   - Evaluator 호출 없음.
 *   - 모든 검증 통과 후 LearningAssignment.update 정확히 1회.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-UPDATE';
const TITLE_MAX = 200;
const DEFAULT_TIMEZONE = 'Asia/Seoul';

function fail(error_code, error_message, status) {
  return jsonResponse(
    { success: false, error_code, error_message },
    { status: status || 400 }
  );
}

function isValidDateTime(value) {
  if (typeof value !== 'string') return false;
  const d = new Date(value);
  return !isNaN(d.getTime());
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. 인증 / 권한 / tenant 결정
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

    // 5. DRAFT only
    if (assignment.status !== 'DRAFT') {
      return fail(ERROR_PREFIX + '-004', 'DRAFT 상태의 Assignment만 수정할 수 있습니다. (NOT-EDITABLE)', 403);
    }

    // 6. Teacher scope (기존 target 기준)
    if (ctx.actorRole === 'TEACHER') {
      if (assignment.target_type === 'CLASS') {
        if (!assignment.class_id || !canManageAttendanceClass(ctx, assignment.class_id)) {
          return fail(ERROR_PREFIX + '-005', '해당 Assignment에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
        }
      } else if (assignment.target_type === 'STUDENT') {
        let profile = null;
        try {
          profile = await svc.entities.StudentProfile.get(assignment.student_id);
        } catch (e) {
          profile = null;
        }
        if (!profile || profile.academy_id !== academyId || !profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-006', '해당 Assignment에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
    }

    // 7. title validation
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      return fail(ERROR_PREFIX + '-007', '숙제 제목은 필수입니다.');
    }
    if (title.length > TITLE_MAX) {
      return fail(ERROR_PREFIX + '-008', '숙제 제목은 ' + TITLE_MAX + '자 이하여야 합니다.');
    }

    // 8. target_type validation
    const targetType = body.target_type;
    if (targetType !== 'CLASS' && targetType !== 'STUDENT') {
      return fail(ERROR_PREFIX + '-009', 'target_type은 CLASS 또는 STUDENT 이어야 합니다.');
    }

    // 9. assignment_date validation
    if (!isValidDateTime(body.assignment_date)) {
      return fail(ERROR_PREFIX + '-010', 'assignment_date는 유효한 날짜/시간이어야 합니다.');
    }

    // 10. due_at validation (optional)
    let dueAt = null;
    if (body.due_at !== undefined && body.due_at !== null && body.due_at !== '') {
      if (!isValidDateTime(body.due_at)) {
        return fail(ERROR_PREFIX + '-011', 'due_at는 유효한 날짜/시간이어야 합니다.');
      }
      dueAt = body.due_at;
      if (new Date(dueAt).getTime() < new Date(body.assignment_date).getTime()) {
        return fail(ERROR_PREFIX + '-012', 'due_at는 assignment_date 이후여야 합니다. (INVALID-DUE)');
      }
    }

    // 11. attendance_required validation
    let attendanceRequired = true;
    if (body.attendance_required !== undefined && body.attendance_required !== null) {
      if (typeof body.attendance_required !== 'boolean') {
        return fail(ERROR_PREFIX + '-013', 'attendance_required는 boolean이어야 합니다.');
      }
      attendanceRequired = body.attendance_required;
    }

    // 12. timezone validation (optional, 기존 create 정책과 일관되게 기본 Asia/Seoul)
    let timezone = assignment.timezone || DEFAULT_TIMEZONE;
    if (body.timezone !== undefined && body.timezone !== null && body.timezone !== '') {
      if (typeof body.timezone !== 'string' || !body.timezone.trim()) {
        return fail(ERROR_PREFIX + '-014', 'timezone은 유효한 문자열이어야 합니다.');
      }
      timezone = body.timezone.trim();
    }

    // 13. target 검증 (createAssignment 정책 재사용)
    let classId = null;
    let studentId = null;

    if (targetType === 'CLASS') {
      const cid = typeof body.class_id === 'string' ? body.class_id.trim() : '';
      if (!cid) {
        return fail(ERROR_PREFIX + '-015', 'CLASS target에는 class_id가 필수입니다.');
      }

      let academyClass = null;
      try {
        academyClass = await svc.entities.AcademyClass.get(cid);
      } catch (e) {
        academyClass = null;
      }
      if (!academyClass) {
        return fail(ERROR_PREFIX + '-016', '반을 찾을 수 없습니다. (CLASS-NOT-FOUND)', 404);
      }
      if (academyClass.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-017', '다른 학원의 반에 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      if (!canManageAttendanceClass(ctx, cid)) {
        return fail(ERROR_PREFIX + '-018', '해당 반에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
      }
      classId = cid;
    } else {
      // STUDENT target
      const sid = typeof body.student_id === 'string' ? body.student_id.trim() : '';
      if (!sid) {
        return fail(ERROR_PREFIX + '-019', 'STUDENT target에는 student_id가 필수입니다.');
      }

      let profile = null;
      try {
        profile = await svc.entities.StudentProfile.get(sid);
      } catch (e) {
        profile = null;
      }
      if (!profile) {
        return fail(ERROR_PREFIX + '-020', '학생을 찾을 수 없습니다. (STUDENT-NOT-FOUND)', 404);
      }
      if (profile.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-021', '다른 학원의 학생에게 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      if (ctx.actorRole === 'TEACHER') {
        if (!profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-022', '해당 학생에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
      studentId = sid;
    }

    // 14. WRITE — 모든 검증 통과 후 LearningAssignment.update 1회
    const updated = await svc.entities.LearningAssignment.update(assignmentId, {
      title,
      target_type: targetType,
      class_id: classId,
      student_id: studentId,
      assignment_date: body.assignment_date,
      due_at: dueAt,
      attendance_required: attendanceRequired,
      timezone,
      // status / published_at / created_by_user_id / created_by_role / academy_id 수정 금지
    });

    // 15. SAFE DTO 반환
    return jsonResponse({
      ok: true,
      assignment: {
        id: updated.id,
        title: updated.title,
        target_type: updated.target_type,
        class_id: updated.class_id,
        student_id: updated.student_id,
        assignment_date: updated.assignment_date,
        due_at: updated.due_at,
        attendance_required: updated.attendance_required,
        status: updated.status,
        timezone: updated.timezone,
        created_by_role: updated.created_by_role,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: ERROR_PREFIX + '-500',
        error_message: error.message || 'Assignment 수정에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}