import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_createAssignment
 * 학습 완료형 출석 시스템 — 숙제(Assignment) DRAFT 생성.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - body.academy_id 신뢰 금지 → context.academy.id 사용.
 *   - status = DRAFT 서버 강제 (body status 무시).
 *   - created_by_user_id / created_by_role 서버 결정.
 *   - LearningAssignmentItem / AttendanceRecord / GameResult 접근 없음.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT';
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

    // 3. title validation
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      return fail(ERROR_PREFIX + '-001', '숙제 제목은 필수입니다.');
    }
    if (title.length > TITLE_MAX) {
      return fail(ERROR_PREFIX + '-002', '숙제 제목은 ' + TITLE_MAX + '자 이하여야 합니다.');
    }

    // 4. target_type validation
    const targetType = body.target_type;
    if (targetType !== 'CLASS' && targetType !== 'STUDENT') {
      return fail(ERROR_PREFIX + '-003', 'target_type은 CLASS 또는 STUDENT 이어야 합니다.');
    }

    // 5. assignment_date validation
    if (!isValidDateTime(body.assignment_date)) {
      return fail(ERROR_PREFIX + '-004', 'assignment_date는 유효한 날짜/시간이어야 합니다.');
    }

    // 6. due_at validation (optional)
    let dueAt = null;
    if (body.due_at !== undefined && body.due_at !== null && body.due_at !== '') {
      if (!isValidDateTime(body.due_at)) {
        return fail(ERROR_PREFIX + '-005', 'due_at는 유효한 날짜/시간이어야 합니다.');
      }
      dueAt = body.due_at;
      if (new Date(dueAt).getTime() < new Date(body.assignment_date).getTime()) {
        return fail(ERROR_PREFIX + '-006', 'due_at는 assignment_date 이후여야 합니다. (INVALID-DUE)');
      }
    }

    // 7. attendance_required validation
    let attendanceRequired = true;
    if (body.attendance_required !== undefined && body.attendance_required !== null) {
      if (typeof body.attendance_required !== 'boolean') {
        return fail(ERROR_PREFIX + '-007', 'attendance_required는 boolean이어야 합니다.');
      }
      attendanceRequired = body.attendance_required;
    }

    // 8. target 검증
    let classId = null;
    let studentId = null;

    if (targetType === 'CLASS') {
      const cid = typeof body.class_id === 'string' ? body.class_id.trim() : '';
      if (!cid) {
        return fail(ERROR_PREFIX + '-008', 'CLASS target에는 class_id가 필수입니다.');
      }

      // 서버에서 AcademyClass 조회
      let academyClass = null;
      try {
        academyClass = await svc.entities.AcademyClass.get(cid);
      } catch (e) {
        academyClass = null;
      }
      if (!academyClass) {
        return fail(ERROR_PREFIX + '-009', '반을 찾을 수 없습니다. (CLASS-NOT-FOUND)', 404);
      }
      // 같은 academy 검증
      if (academyClass.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-010', '다른 학원의 반에 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      // Teacher scope 검증
      if (!canManageAttendanceClass(ctx, cid)) {
        return fail(ERROR_PREFIX + '-011', '해당 반에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
      }
      classId = cid;
    } else {
      // STUDENT target
      const sid = typeof body.student_id === 'string' ? body.student_id.trim() : '';
      if (!sid) {
        return fail(ERROR_PREFIX + '-012', 'STUDENT target에는 student_id가 필수입니다.');
      }

      // 서버에서 StudentProfile 조회
      let profile = null;
      try {
        profile = await svc.entities.StudentProfile.get(sid);
      } catch (e) {
        profile = null;
      }
      if (!profile) {
        return fail(ERROR_PREFIX + '-013', '학생을 찾을 수 없습니다. (STUDENT-NOT-FOUND)', 404);
      }
      // 같은 academy 검증
      if (profile.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-014', '다른 학원의 학생에게 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      // Teacher scope: student.class_id가 allowedClassIds에 포함되어야 함
      if (ctx.actorRole === 'TEACHER') {
        if (!profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-015', '해당 학생에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
      studentId = sid;
    }

    // 9. LearningAssignment.create — 서버 강제 값
    const created = await svc.entities.LearningAssignment.create({
      academy_id: academyId,
      title,
      target_type: targetType,
      class_id: classId,
      student_id: studentId,
      assignment_date: body.assignment_date,
      attendance_required: attendanceRequired,
      status: 'DRAFT', // 서버 강제 (body status 무시)
      timezone: DEFAULT_TIMEZONE, // V1 = Asia/Seoul
      published_at: null,
      due_at: dueAt,
      created_by_user_id: ctx.user.id,
      created_by_role: ctx.actorRole,
    });

    // 10. SAFE DTO 반환
    return jsonResponse({
      ok: true,
      assignment: {
        id: created.id,
        title: created.title,
        target_type: created.target_type,
        class_id: created.class_id,
        student_id: created.student_id,
        assignment_date: created.assignment_date,
        due_at: created.due_at,
        attendance_required: created.attendance_required,
        status: created.status,
        timezone: created.timezone,
        created_by_role: created.created_by_role,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: ERROR_PREFIX + '-500',
        error_message: error.message || 'Assignment 생성에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}