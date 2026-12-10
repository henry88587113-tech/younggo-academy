import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * academy_getDashboardOverview (Academy Owner/Admin — READ ONLY)
 *
 * 원장 Dashboard용 일일 운영 집계를 한 번에 안전하게 반환한다.
 *   1. 오늘 출석 현황 (기존 AttendanceRecord READ 집계 — 평가 미수행)
 *   2. 오늘 숙제 현황 (LearningAssignment READ 집계)
 *   3. 최근 7일 학습 현황 (GameResult READ 집계)
 *
 * 원칙:
 *   - resolveAcademy() 로 OWNER/ADMIN 권한 + academy_id 서버 결정.
 *     TEACHER / STUDENT / HQ 멤버십은 resolveAcademyContext 에서 거부된다.
 *   - academy_id 는 membership 에서 도출하며 body 의 academy_id/user_id/role 을 신뢰하지 않는다.
 *   - READ ONLY: Entity.create/update/delete 호출 금지. DB WRITE 0.
 *   - attendanceEvaluator / attendance_listDaily / attendance_getStudentToday 호출 금지
 *     (평가 과정에서 AttendanceRecord WRITE 가 발생할 수 있음).
 *   - 오늘 날짜는 서버에서 Asia/Seoul 기준으로 계산 (body 의 today 신뢰 금지).
 *   - raw entity 반환 금지 — 집계값만 safe DTO 로 반환.
 *   - SDK 가 완전한 pagination 을 지원하지 않으므로, 조회 limit 에 도달하여
 *     결과가 잘렸을 가능성이 있으면 partial flag 로 명시한다.
 *
 * 입력: 없음 (body 무시)
 * 출력: { ok, date, attendance, assignments, learning_7d }
 */

const DEFAULT_TIMEZONE = 'Asia/Seoul';

const ATTENDANCE_LIMIT = 500;
const ASSIGNMENT_LIMIT = 500;
const GAME_RESULT_LIMIT = 2000;

const VALID_ATTENDANCE_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'PRESENT_AUTO',
  'PRESENT_MANUAL',
  'EXCUSED',
  'ABSENT',
];

const VALID_ASSIGNMENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'];

/**
 * 서버 기준 오늘 날짜 (Asia/Seoul) → YYYY-MM-DD.
 * Intl.DateTimeFormat formatToParts 사용 — locale 출력 문자열 의존 금지.
 * (attendance_listDaily 의 getTodayInTimezone convention 재사용)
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
 * ISO timestamp 를 지정 timezone 기준 YYYY-MM-DD 로 변환.
 * (attendanceEvaluator 의 normalizeDateInTimezone convention 재사용)
 */
function normalizeDateInTimezone(isoTimestamp: string, timezone: string): string {
  if (!isoTimestamp) return '';
  const dt = new Date(isoTimestamp);
  if (isNaN(dt.getTime())) return '';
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
    return '';
  }
}

/**
 * YYYY-MM-DD 에서 offset 일 수만큼 이동한 날짜 반환 (Asia/Seoul 경계 유지).
 */
function shiftDate(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function errorResponse(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Auth — OWNER/ADMIN only, academy_id server-derived.
    //    (body 의 academy_id/user_id/role 은 무시)
    const ctx = await resolveAcademy(base44);
    if (ctx.error) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error.error_code, message: ctx.error.error_message } },
        { status: 403 }
      );
    }
    const { academy_id, svc } = ctx;

    // body 파싱 (이 함수는 입력을 사용하지 않지만 convention 유지)
    await getJsonBody(req);

    // 2. 기준 날짜 — 서버 Asia/Seoul 기준 오늘
    const today = getTodayInTimezone(DEFAULT_TIMEZONE);
    const sevenDaysAgo = shiftDate(today, -6); // 오늘 포함 7일

    // 3. 병렬 READ — 평가/쓰기 함수 호출 없이 기존 기록만 조회
    const [attendanceRaw, assignmentRaw, gameResultRaw] = await Promise.all([
      svc.entities.AttendanceRecord.filter(
        { academy_id },
        '-created_date',
        ATTENDANCE_LIMIT
      ),
      svc.entities.LearningAssignment.filter(
        { academy_id },
        '-created_date',
        ASSIGNMENT_LIMIT
      ),
      svc.entities.GameResult.filter(
        { academy_id },
        '-created_date',
        GAME_RESULT_LIMIT
      ),
    ]);

    const attendanceRecords = attendanceRaw || [];
    const assignments = assignmentRaw || [];
    const gameResults = gameResultRaw || [];

    // 4. Completeness flags — limit 도달 시 잘렸을 가능성 명시
    const attendance_partial = attendanceRecords.length === ATTENDANCE_LIMIT;
    const assignment_partial = assignments.length === ASSIGNMENT_LIMIT;
    const learning_partial = gameResults.length === GAME_RESULT_LIMIT;

    // 5. 오늘 출석 집계 (RECORDED STATUS ONLY)
    //    attendance_date 를 Asia/Seoul 기준 YYYY-MM-DD 로 정규화하여 오늘과 비교.
    //    NO_REQUIREMENT 정책에서는 AttendanceRecord 가 생성되지 않으므로
    //    임의로 NO_REQUIREMENT 숫자를 계산하지 않는다.
    const attendance = {
      recorded_total: 0,
      present_auto: 0,
      present_manual: 0,
      present_total: 0,
      excused: 0,
      absent: 0,
      in_progress: 0,
      pending: 0,
      partial: attendance_partial,
    };

    for (const r of attendanceRecords) {
      const recDate = normalizeDateInTimezone(r.attendance_date, DEFAULT_TIMEZONE);
      if (recDate !== today) continue;
      if (!VALID_ATTENDANCE_STATUSES.includes(r.status)) continue;
      attendance.recorded_total += 1;
      switch (r.status) {
        case 'PRESENT_AUTO':
          attendance.present_auto += 1;
          break;
        case 'PRESENT_MANUAL':
          attendance.present_manual += 1;
          break;
        case 'EXCUSED':
          attendance.excused += 1;
          break;
        case 'ABSENT':
          attendance.absent += 1;
          break;
        case 'IN_PROGRESS':
          attendance.in_progress += 1;
          break;
        case 'PENDING':
          attendance.pending += 1;
          break;
      }
    }
    attendance.present_total = attendance.present_auto + attendance.present_manual;

    // 6. 오늘 숙제 집계
    //    assignment_date 를 해당 Assignment 의 timezone 기준 YYYY-MM-DD 로 정규화.
    //    단순 slice(0,10) 으로 timezone 무시 금지.
    //    학생별 완료율은 이번 B1 에서 계산하지 않는다 (evaluator 로직 중복 방지).
    const assignmentsAgg = {
      total: 0,
      draft: 0,
      published: 0,
      cancelled: 0,
      archived: 0,
      attendance_required_published: 0,
      partial: assignment_partial,
    };

    for (const a of assignments) {
      const tz = a.timezone || DEFAULT_TIMEZONE;
      const aDate = normalizeDateInTimezone(a.assignment_date, tz);
      if (aDate !== today) continue;
      if (!VALID_ASSIGNMENT_STATUSES.includes(a.status)) continue;
      assignmentsAgg.total += 1;
      switch (a.status) {
        case 'DRAFT':
          assignmentsAgg.draft += 1;
          break;
        case 'PUBLISHED':
          assignmentsAgg.published += 1;
          if (a.attendance_required === true) {
            assignmentsAgg.attendance_required_published += 1;
          }
          break;
        case 'CANCELLED':
          assignmentsAgg.cancelled += 1;
          break;
        case 'ARCHIVED':
          assignmentsAgg.archived += 1;
          break;
      }
    }

    // 7. 최근 7일 학습 집계 (오늘 포함, Asia/Seoul 날짜 경계)
    //    GameResult.completed_at 기준. accuracy_percent 가 유효한 숫자인 결과만
    //    평균 정확도 계산에 사용 (0% 도 유효 — falsey 처리로 누락 금지).
    let result_count = 0;
    const studentSet = new Set<string>();
    const activeDaySet = new Set<string>();
    let accuracySum = 0;
    let accuracyCount = 0;

    for (const gr of gameResults) {
      const completedDate = normalizeDateInTimezone(gr.completed_at, DEFAULT_TIMEZONE);
      if (!completedDate) continue;
      if (completedDate < sevenDaysAgo || completedDate > today) continue;
      result_count += 1;
      if (gr.student_id) studentSet.add(gr.student_id);
      activeDaySet.add(completedDate);
      if (typeof gr.accuracy_percent === 'number' && !isNaN(gr.accuracy_percent)) {
        accuracySum += gr.accuracy_percent;
        accuracyCount += 1;
      }
    }

    const average_accuracy = accuracyCount > 0
      ? Math.round((accuracySum / accuracyCount) * 100) / 100
      : 0;

    const learning_7d = {
      result_count,
      unique_student_count: studentSet.size,
      average_accuracy,
      active_days: activeDaySet.size,
      partial: learning_partial,
    };

    // 8. Safe DTO 반환 — raw entity / 민감정보 노출 금지
    return jsonResponse({
      ok: true,
      date: today,
      attendance,
      assignments: assignmentsAgg,
      learning_7d,
    });
  } catch (error) {
    return errorResponse(
      'DASHBOARD-OVERVIEW-500',
      error.message || 'Dashboard 집계 조회에 실패했습니다.',
      500
    );
  }
}