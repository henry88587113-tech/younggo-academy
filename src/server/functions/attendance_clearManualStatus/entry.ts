import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAttendanceManagerContext,
  canManageAttendanceClass,
} from '../../shared/attendanceAuth.ts';
import { evaluateAttendanceForStudent } from '../../shared/attendanceEvaluator.ts';

/**
 * attendance_clearManualStatus
 *
 * 학원 운영자(OWNER / ADMIN / TEACHER)가 잘못 설정한 수동 출석 상태를 해제하고,
 * 학생의 현재 실제 학습 진행도에 따른 AUTO 출석 상태로 안전하게 복귀시킨다.
 *
 * 원칙:
 *   - AUTO 복귀 상태는 오직 Evaluator의 computed_status로 결정한다. (client status 사용 금지)
 *   - 먼저 Evaluator를 1회 호출하여 현재 학습 진행도 + computed_status를 확정한다.
 *   - NO_REQUIREMENT / INTEGRITY_ERROR / ERROR 상태에서는 복귀 금지.
 *   - 이미 AUTO 상태라면 조용히 성공 처리하지 않고 BLOCK 한다.
 *   - AttendanceRecord UPDATE 1회만 허용.
 *   - required_item_count / completed_item_count / last_evaluated_at 직접 변경 금지.
 *   - LearningAssignment / GameResult / GameSession / QuestionResult / StudentProfile 수정 금지.
 */

const ERROR_PREFIX = 'ATTENDANCE';

const ALLOWED_COMPUTED_STATUSES = ['PENDING', 'IN_PROGRESS', 'PRESENT_AUTO', 'ABSENT'];

/**
 * 서버 기준 오늘 날짜 (Asia/Seoul).
 */
function getTodayInTimezone(timezone: string): string {
  const dt = new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(dt);
    let year = '', month = '', day = '';
    for (const part of parts) {
      if (part.type === 'year') year = part.value;
      else if (part.type === 'month') month = part.value;
      else if (part.type === 'day') day = part.value;
    }
    return `${year}-${month}-${day}`;
  } catch (e) {
    return getTodayInTimezone('Asia/Seoul');
  }
}

/**
 * YYYY-MM-DD 형식 및 유효 날짜 검증.
 */
function isValidDateString(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const re = /^(\d{4})-(\d{2})-(\d{2})$/;
  const m = dateStr.match(re);
  if (!m) return false;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return false;
  }
  return true;
}

function fail(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

async function getJsonBody(req): Promise<any> {
  try {
    if (req.body) {
      const text = await req.text();
      if (text) {
        return JSON.parse(text);
      }
    }
  } catch (e) {
    // body parse error
  }
  return {};
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Manager auth — server-resolved context
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return fail(ctx.error_code, ctx.error_message, 403);
    }

    const academyId = ctx.academy.id;
    const actorRole = ctx.actorRole;
    const svc = base44.asServiceRole;

    // 2. Parse input
    const body = await getJsonBody(req);

    // 3. student_id required
    const studentId = body.student_id;
    if (!studentId || typeof studentId !== 'string') {
      return fail(ERROR_PREFIX + '-INPUT-001', 'student_id는 필수입니다.', 400);
    }

    // 4. attendance_date validation
    const rawDate = body.attendance_date;
    if (!rawDate || typeof rawDate !== 'string') {
      return fail(ERROR_PREFIX + '-INPUT-002', 'attendance_date는 필수입니다. (YYYY-MM-DD)', 400);
    }
    if (!isValidDateString(rawDate)) {
      return fail(ERROR_PREFIX + '-DATE-001', '올바른 날짜 형식이 아닙니다. (YYYY-MM-DD)', 400);
    }
    const attendanceDate = rawDate;

    // 5. Future date block
    const todayStr = getTodayInTimezone('Asia/Seoul');
    if (attendanceDate > todayStr) {
      return fail(ERROR_PREFIX + '-FUTURE-DATE', '미래 날짜의 출석은 처리할 수 없습니다.', 400);
    }

    // 6. Student verification — server-side lookup, never trust body academy_id/class_id
    let student = null;
    try {
      student = await svc.entities.StudentProfile.get(studentId);
    } catch (e) {
      student = null;
    }
    if (!student) {
      return fail(ERROR_PREFIX + '-STUDENT-001', '학생 정보를 찾을 수 없습니다.', 404);
    }
    if (student.academy_id !== academyId) {
      return fail(ERROR_PREFIX + '-STUDENT-002', '해당 학생은 다른 학원의 학생입니다.', 403);
    }
    if (student.status !== 'ACTIVE') {
      return fail(ERROR_PREFIX + '-STUDENT-003', '활성 상태가 아닌 학생입니다.', 400);
    }

    // 7. Teacher class scope enforcement
    const studentClassId = student.class_id || null;
    if (actorRole === 'TEACHER') {
      if (!studentClassId) {
        return fail(
          ERROR_PREFIX + '-TEACHER-001',
          '담당 반에 배정되지 않은 학생은 처리할 수 없습니다.',
          403
        );
      }
      if (!canManageAttendanceClass(ctx, studentClassId)) {
        return fail(ERROR_PREFIX + '-TEACHER-002', '담당하지 않는 반의 학생입니다.', 403);
      }
    }

    // 8. Run Evaluator exactly once — refresh auto attendance + progress
    const evalResult = await evaluateAttendanceForStudent({
      base44,
      academyId,
      studentId: student.id,
      classId: studentClassId,
      attendanceDate,
    });

    // 9. NO_REQUIREMENT — no assignment that day, no valid AUTO status to restore
    if (evalResult.outcome === 'NO_REQUIREMENT') {
      return fail(
        ERROR_PREFIX + '-NO-REQUIREMENT',
        '해당 날짜에 출석 필수 과제가 없어 수동 출석 해제를 할 수 없습니다.',
        400
      );
    }

    // 10. INTEGRITY_ERROR / ERROR — partial data, do not finalize
    if (evalResult.outcome === 'INTEGRITY_ERROR' || evalResult.outcome === 'ERROR') {
      const code = evalResult?.error?.code || ERROR_PREFIX + '-EVAL-ERROR';
      const message = evalResult?.error?.message || '출석 평가 중 오류가 발생했습니다.';
      return fail(
        ERROR_PREFIX + '-EVAL-BLOCK',
        `출석 평가 오류로 수동 해제를 할 수 없습니다. (${code}: ${message})`,
        400
      );
    }

    // 11. Look up AttendanceRecord by deterministic key
    const attendanceKey = `${academyId}:${student.id}:${attendanceDate}`;
    const existingRecords = await svc.entities.AttendanceRecord.filter(
      { attendance_key: attendanceKey },
      '-created_date',
      10
    );
    const record = (existingRecords && existingRecords.length > 0) ? existingRecords[0] : null;

    if (!record) {
      return fail(
        ERROR_PREFIX + '-RECORD-NOT-FOUND',
        '출석 기록이 존재하지 않습니다. (INTEGRITY-ERROR)',
        500
      );
    }

    // 12. Verify the record is actually in a MANUAL state
    const isManual =
      record.decision_source === 'MANUAL' ||
      record.status === 'PRESENT_MANUAL' ||
      record.status === 'EXCUSED';

    if (!isManual) {
      return fail(
        ERROR_PREFIX + '-NOT-MANUAL',
        '이미 자동 출석 상태입니다. 수동 해제 대상이 아닙니다.',
        400
      );
    }

    // 13. Restore target status — strictly from Evaluator computed_status
    const computedStatus = evalResult.computed_status;
    if (!computedStatus || !ALLOWED_COMPUTED_STATUSES.includes(computedStatus)) {
      return fail(
        ERROR_PREFIX + '-COMPUTED-STATUS-INVALID',
        `복귀할 AUTO 상태가 유효하지 않습니다. (${computedStatus})`,
        500
      );
    }

    // 14. AUTO restore UPDATE — progress fields preserved
    const nowIso = new Date().toISOString();

    const updateData: any = {
      status: computedStatus,
      decision_source: 'AUTO',
      override_by_user_id: null,
      override_by_role: null,
      override_reason: null,
    };
    if (studentClassId !== null) {
      updateData.class_id = studentClassId;
    }

    // finalized_at — PENDING / IN_PROGRESS → null, PRESENT_AUTO / ABSENT → server now
    if (computedStatus === 'PENDING' || computedStatus === 'IN_PROGRESS') {
      updateData.finalized_at = null;
    } else {
      // PRESENT_AUTO or ABSENT
      updateData.finalized_at = nowIso;
    }

    // qualified_at — PRESENT_AUTO → preserve existing or server now
    //                PENDING / IN_PROGRESS / ABSENT → null (clear stale)
    if (computedStatus === 'PRESENT_AUTO') {
      updateData.qualified_at = record.qualified_at || nowIso;
    } else {
      updateData.qualified_at = null;
    }

    await svc.entities.AttendanceRecord.update(record.id, updateData);

    // 15. Safe response — progress from evaluator, status from evaluator
    const requiredCount = evalResult.required_item_count ?? record.required_item_count ?? 0;
    const completedCount = evalResult.completed_item_count ?? record.completed_item_count ?? 0;

    return jsonResponse({
      ok: true,
      attendance: {
        date: attendanceDate,
        status: computedStatus,
        computed_status: computedStatus,
        decision_source: 'AUTO',
        required_item_count: requiredCount,
        completed_item_count: completedCount,
        manual_override_cleared: true,
      },
    });
  } catch (error) {
    return fail(
      ERROR_PREFIX + '-500',
      error.message || '수동 출석 해제 중 오류가 발생했습니다.',
      500
    );
  }
}