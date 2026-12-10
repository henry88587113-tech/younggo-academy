import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext } from '../../shared/attendanceAuth.ts';

/**
 * attendance_listAssignments
 * 학습 완료형 출석 시스템 — 현재 Attendance Manager가 관리 가능한 Assignment 목록 조회.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - academy_id는 항상 context.academy.id에서 결정 (body 신뢰 금지).
 *   - OWNER/ADMIN: 자기 academy 전체 Assignment.
 *   - TEACHER: 담당 반(allowedClassIds)에 속한 Assignment만.
 *   - LearningAssignmentItem join 없음. READ ONLY.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-LIST';
const VALID_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'];
const VALID_TARGET_TYPES = ['CLASS', 'STUDENT'];

function fail(error_code, error_message, status) {
  return jsonResponse(
    { success: false, error_code, error_message },
    { status: status || 400 }
  );
}

function toDTO(a) {
  return {
    id: a.id,
    title: a.title,
    target_type: a.target_type,
    class_id: a.class_id,
    student_id: a.student_id,
    assignment_date: a.assignment_date,
    due_at: a.due_at,
    attendance_required: a.attendance_required,
    status: a.status,
    timezone: a.timezone,
    created_by_role: a.created_by_role,
    created_date: a.created_date,
  };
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

    // 2. body 파싱 (optional filters)
    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    // 3. filter validation — 조용히 무시하지 않고 400
    const statusFilter = body.status;
    if (statusFilter !== undefined && statusFilter !== null && statusFilter !== '') {
      if (!VALID_STATUSES.includes(statusFilter)) {
        return fail(ERROR_PREFIX + '-001', '유효하지 않은 status filter입니다.');
      }
    }
    const targetTypeFilter = body.target_type;
    if (targetTypeFilter !== undefined && targetTypeFilter !== null && targetTypeFilter !== '') {
      if (!VALID_TARGET_TYPES.includes(targetTypeFilter)) {
        return fail(ERROR_PREFIX + '-002', '유효하지 않은 target_type filter입니다.');
      }
    }

    // 4. query build — academy_id 항상 서버 context
    const query = { academy_id: academyId };
    if (statusFilter) query.status = statusFilter;
    if (targetTypeFilter) query.target_type = targetTypeFilter;

    const assignments = await svc.entities.LearningAssignment.filter(query);

    // 5. TEACHER scope filtering
    let result = assignments;
    if (ctx.actorRole === 'TEACHER') {
      const allowed = ctx.allowedClassIds; // array of class IDs

      // STUDENT target Assignment의 student.class_id를 확인하기 위해 profile 조회
      const studentIds = assignments
        .filter((a) => a.target_type === 'STUDENT')
        .map((a) => a.student_id)
        .filter(Boolean);

      const studentClassMap = {};
      for (const sid of studentIds) {
        try {
          const p = await svc.entities.StudentProfile.get(sid);
          if (p && p.academy_id === academyId) {
            studentClassMap[sid] = p.class_id || null;
          } else {
            studentClassMap[sid] = null;
          }
        } catch (e) {
          studentClassMap[sid] = null;
        }
      }

      result = assignments.filter((a) => {
        if (a.target_type === 'CLASS') {
          return a.class_id && allowed.includes(a.class_id);
        }
        if (a.target_type === 'STUDENT') {
          const cid = studentClassMap[a.student_id];
          return cid && allowed.includes(cid);
        }
        return false;
      });
    }

    // 6. SAFE DTO 반환
    return jsonResponse({ ok: true, assignments: result.map(toDTO) });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: ERROR_PREFIX + '-500',
        error_message: error.message || 'Assignment 목록 조회에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}