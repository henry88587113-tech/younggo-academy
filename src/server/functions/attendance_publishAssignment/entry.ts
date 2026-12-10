import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_publishAssignment
 * 학습 완료형 출석 시스템 — Assignment DRAFT → PUBLISHED 상태 전이.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - assignment_id 는 서버에서 조회하여 academy_id 일치 확인 (body academy_id 신뢰 금지).
 *   - DRAFT only. PUBLISHED/CANCELLED/ARCHIVED 거부.
 *   - Teacher 는 담당 반/학생 범위의 Assignment만 접근.
 *   - 모든 검증이 통과한 후에만 LearningAssignment.update 수행.
 *   - Item / AttendanceRecord / GameResult WRITE 없음.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-PUBLISH';
const COUNT_MIN = 1;
const COUNT_MAX = 20;
const ACC_MIN = 0;
const ACC_MAX = 100;
const REQUIREMENT_TYPE = 'COMPLETED_SESSION_COUNT';

function fail(error_code, error_message, status) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message: error_message } },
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

    // 5. DRAFT only
    if (assignment.status !== 'DRAFT') {
      return fail(ERROR_PREFIX + '-004', 'DRAFT 상태의 Assignment만 게시할 수 있습니다. (NOT-DRAFT)', 403);
    }

    // 6. Teacher scope (초기 검증)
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

    // 7. Item 조회 (academy_id + assignment_id)
    const items = await svc.entities.LearningAssignmentItem.filter({
      academy_id: academyId,
      assignment_id: assignmentId,
    });

    // 8. Item 존재 검증 (≥1)
    if (!items || items.length === 0) {
      return fail(ERROR_PREFIX + '-007', '게시할 숙제 항목이 없습니다. (NO-ITEMS)');
    }

    // 9. 출석 필수 숙제 검증
    const attendanceRequired = assignment.attendance_required === true;
    if (attendanceRequired) {
      // 9a. is_required === true 인 Item이 최소 1개 존재
      const hasRequiredItem = items.some((it) => it.is_required === true);
      if (!hasRequiredItem) {
        return fail(ERROR_PREFIX + '-008', '출석 필수 숙제에는 필수 항목(is_required=true)이 최소 1개 필요합니다. (NO-REQUIRED-ITEM)');
      }

      // 9b. due_at 필수
      if (!assignment.due_at) {
        return fail(ERROR_PREFIX + '-009', '출석 필수 숙제에는 due_at이 필수입니다. (DUE-AT-REQUIRED)');
      }
    }

    // 10. 날짜 검증
    if (!isValidDateTime(assignment.assignment_date)) {
      return fail(ERROR_PREFIX + '-010', 'assignment_date가 유효하지 않습니다. (INVALID-ASSIGNMENT-DATE)');
    }

    if (assignment.due_at) {
      if (!isValidDateTime(assignment.due_at)) {
        return fail(ERROR_PREFIX + '-011', 'due_at가 유효하지 않습니다. (INVALID-DUE-AT)');
      }
      if (new Date(assignment.due_at).getTime() < new Date(assignment.assignment_date).getTime()) {
        return fail(ERROR_PREFIX + '-012', 'due_at는 assignment_date 이후여야 합니다. (INVALID-DUE)');
      }
    }

    if (attendanceRequired && assignment.due_at) {
      const now = Date.now();
      if (new Date(assignment.due_at).getTime() <= now) {
        return fail(ERROR_PREFIX + '-013', '마감 시간이 이미 지난 출석 숙제는 게시할 수 없습니다. (DUE-AT-PASSED)');
      }
    }

    // 11. Target 재검증 (DRAFT 생성 이후 학생/반 관계가 바뀌었을 수 있음)
    if (assignment.target_type === 'CLASS') {
      let academyClass = null;
      try {
        academyClass = await svc.entities.AcademyClass.get(assignment.class_id);
      } catch (e) {
        academyClass = null;
      }
      if (!academyClass) {
        return fail(ERROR_PREFIX + '-014', '반을 찾을 수 없습니다. (CLASS-NOT-FOUND)', 404);
      }
      if (academyClass.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-015', '다른 학원의 반에 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      // Teacher scope 재검증
      if (ctx.actorRole === 'TEACHER' && !canManageAttendanceClass(ctx, academyClass.id)) {
        return fail(ERROR_PREFIX + '-016', '해당 반에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
      }
    } else if (assignment.target_type === 'STUDENT') {
      let profile = null;
      try {
        profile = await svc.entities.StudentProfile.get(assignment.student_id);
      } catch (e) {
        profile = null;
      }
      if (!profile) {
        return fail(ERROR_PREFIX + '-017', '학생을 찾을 수 없습니다. (STUDENT-NOT-FOUND)', 404);
      }
      if (profile.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-018', '다른 학원의 학생에게 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
      }
      // Teacher scope 재검증
      if (ctx.actorRole === 'TEACHER') {
        if (!profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-019', '해당 학생에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
    }

    // 12. Game availability 재검증 (C2와 동일한 authoritative source 사용)
    const gameCodes = items.map((it) => it.game_code);
    const [catalogGames, academyConfigs] = await Promise.all([
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }),
      svc.entities.AcademyGameConfig.filter({ academy_id: academyId }),
    ]);

    const catalogActiveCodes = new Set((catalogGames || []).map((g) => g.game_code));
    const academyEnabledCodes = new Set(
      (academyConfigs || []).filter((c) => c.enabled === true).map((c) => c.game_code)
    );

    for (const code of gameCodes) {
      if (!catalogActiveCodes.has(code)) {
        return fail(ERROR_PREFIX + '-020', '유효하지 않은 game_code입니다: ' + code + ' (GAME-NOT-IN-CATALOG)', 400);
      }
      if (!academyEnabledCodes.has(code)) {
        return fail(ERROR_PREFIX + '-021', '해당 학원에서 사용할 수 없는 game_code입니다: ' + code + ' (GAME-NOT-ENABLED)', 400);
      }
    }

    // 13. Item integrity 재검증 (자동 수정하지 않고 차단)
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.requirement_type !== REQUIREMENT_TYPE) {
        return fail(ERROR_PREFIX + '-022', '항목 ' + i + '의 requirement_type이 유효하지 않습니다. (INVALID-REQUIREMENT-TYPE)');
      }
      if (typeof it.required_count !== 'number' || !Number.isInteger(it.required_count) || it.required_count < COUNT_MIN || it.required_count > COUNT_MAX) {
        return fail(ERROR_PREFIX + '-023', '항목 ' + i + '의 required_count가 유효하지 않습니다. (INVALID-REQUIRED-COUNT)');
      }
      if (it.min_accuracy_percent !== null && it.min_accuracy_percent !== undefined) {
        if (typeof it.min_accuracy_percent !== 'number' || isNaN(it.min_accuracy_percent) || it.min_accuracy_percent < ACC_MIN || it.min_accuracy_percent > ACC_MAX) {
          return fail(ERROR_PREFIX + '-024', '항목 ' + i + '의 min_accuracy_percent가 유효하지 않습니다. (INVALID-ACCURACY)');
        }
      }
      if (typeof it.is_required !== 'boolean') {
        return fail(ERROR_PREFIX + '-025', '항목 ' + i + '의 is_required가 유효하지 않습니다. (INVALID-IS-REQUIRED)');
      }
    }

    // 14. WRITE — 모든 검증 통과 후에만
    const nowIso = new Date().toISOString();
    const updated = await svc.entities.LearningAssignment.update(assignmentId, {
      status: 'PUBLISHED',
      published_at: nowIso,
    });

    // 15. SAFE DTO 반환
    const requiredItemCount = items.filter((it) => it.is_required === true).length;
    return jsonResponse({
      ok: true,
      assignment: {
        id: updated.id,
        title: updated.title,
        status: updated.status,
        published_at: updated.published_at,
        assignment_date: updated.assignment_date,
        due_at: updated.due_at,
        attendance_required: updated.attendance_required,
        required_item_count: requiredItemCount,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: ERROR_PREFIX + '-500',
          message: error.message || 'Assignment 게시에 실패했습니다.',
        },
      },
      { status: 500 }
    );
  }
}