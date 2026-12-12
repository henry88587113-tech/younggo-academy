/**
 * homeworkAnalytics (shared)
 * 게임 숙제 이력 분석 엔진.
 *
 *  LearningAssignment(PUBLISHED) + LearningAssignmentItem 을
 *  GameSession(COMPLETED) / GameResult 원장과 매칭해 학생별로
 *    완료(COMPLETE) · 진행중(IN_PROGRESS) · 미완료(기한 임박 DUE_SOON / 지연 OVERDUE / 시작 전 NOT_STARTED)
 *  를 계산한다.
 *
 * 원칙:
 *  - READ ONLY (Entity.create/update/delete 호출 없음).
 *  - 소비(consumption) 규칙은 attendanceEvaluator 와 동일하게 맞춘다:
 *      · completed_at ∈ [published_at, due_at]
 *      · item.min_accuracy_percent 이상
 *      · 같은 GameResult 는 한 번만 소비 (학생 단위 전역)
 *    → 출석 판정과 "완료" 표시가 어긋나지 않는다.
 *  - award 결과는 서버가 정한 DTO 만 반환한다 (raw entity 반환 금지).
 */

export const HOMEWORK_TIMEZONE = 'Asia/Seoul';
export const DEFAULT_WINDOW_DAYS = 14;
const DAY_MS = 86400000;

export type HomeworkStatus = 'COMPLETE' | 'IN_PROGRESS' | 'DUE_SOON' | 'OVERDUE' | 'NOT_STARTED';

export interface HomeworkItemProgress {
  item_id: string;
  game_code: string;
  game_name?: string;
  requirement_type: string;
  required_count: number;
  completed_count: number;
  remaining: number;
  min_accuracy_percent: number | null;
  completed: boolean;
  sequence_no: number;
}

export interface HomeworkAssignmentProgress {
  assignment_id: string;
  title: string;
  assignment_date: string;
  due_at: string;
  timezone: string;
  status: HomeworkStatus;
  overdue_days: number;
  items: HomeworkItemProgress[];
  missing_games: string[];
  progress: number; // 0~100 (필수 항목 수 기준)
}

export interface HomeworkStudentRow {
  student_id: string;
  student_name: string;
  student_number?: string | null;
  class_id: string | null;
  class_name: string;
  status: HomeworkStatus;
  total_assignments: number;
  completed_assignments: number;
  incomplete_assignments: number;
  overdue_assignments: number;
  due_soon_assignments: number;
  in_progress_assignments: number;
  incomplete_items: number;
  earliest_due_at: string | null;
  max_overdue_days: number;
  missing: HomeworkAssignmentProgress[];
}

export interface HomeworkSummary {
  students_total: number;
  students_with_incomplete: number;
  assignments_considered: number;
  incomplete_assignments: number;
  overdue_assignments: number;
  due_soon_assignments: number;
  completion_rate: number;
}

function timeOf(value: any): number {
  if (!value) return NaN;
  const t = new Date(value).getTime();
  return isNaN(t) ? NaN : t;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * 학생 1명에 적용되는 숙제(반 지정 or 학생 지정)인지.
 */
function assignmentAppliesToStudent(assignment: any, student: any): boolean {
  if (assignment.target_type === 'STUDENT') {
    return !!assignment.student_id && assignment.student_id === student.id;
  }
  // CLASS(기본값)
  return !!assignment.class_id && !!student.class_id && assignment.class_id === student.class_id;
}

/**
 * 숙제 이력 분석 본체.
 * 한 번 읽어 온 원장을 그대로 넘겨받아 계산만 한다 (추가 DB 조회 없음).
 */
export function analyzeHomework({
  students,
  assignments,
  items,
  results,
  sessions,
  classMap = {},
  now = Date.now(),
  windowDays = DEFAULT_WINDOW_DAYS,
}: {
  students: any[];
  assignments: any[];
  items: any[];
  results: any[];
  sessions: any[];
  classMap?: Record<string, string>;
  now?: number;
  windowDays?: number;
}): { students: HomeworkStudentRow[]; summary: HomeworkSummary } {
  const cutoff = now - windowDays * DAY_MS;

  /* ---- 1. 분석 대상 숙제 (게시됨 + 마감이 창 안쪽이거나 아직 남음) ---- */
  const itemsByAssignment: Record<string, any[]> = {};
  for (const it of items || []) {
    if (!it || !it.assignment_id) continue;
    if (it.is_required === false) continue;
    if (!itemsByAssignment[it.assignment_id]) itemsByAssignment[it.assignment_id] = [];
    itemsByAssignment[it.assignment_id].push(it);
  }

  const relevantAssignments = (assignments || []).filter((a) => {
    if (!a || a.status !== 'PUBLISHED') return false;
    const due = timeOf(a.due_at);
    if (isNaN(due)) return false;
    if (!timeOf(a.published_at)) return false;
    // 창: 최근 windowDays 안에 마감된 숙제 + 아직 마감 전인 숙제
    return due >= cutoff;
  });

  for (const a of relevantAssignments) {
    const list = itemsByAssignment[a.id] || [];
    list.sort((x, y) => {
      const sx = Number(x.sequence_no) || 0;
      const sy = Number(y.sequence_no) || 0;
      if (sx !== sy) return sx - sy;
      return String(x.id || '').localeCompare(String(y.id || ''));
    });
    itemsByAssignment[a.id] = list;
  }
  const usableAssignments = relevantAssignments.filter((a) => (itemsByAssignment[a.id] || []).length > 0);

  /* ---- 2. 세션 상태 맵 (COMPLETED 만 인정) ---- */
  const sessionStatus = new Map<string, string>();
  for (const s of sessions || []) {
    if (s && s.id) sessionStatus.set(s.id, s.session_status);
  }

  /* ---- 3. 학생별 결과 묶음 ---- */
  const resultsByStudent: Record<string, any[]> = {};
  for (const gr of results || []) {
    if (!gr || !gr.student_id) continue;
    if (!resultsByStudent[gr.student_id]) resultsByStudent[gr.student_id] = [];
    resultsByStudent[gr.student_id].push(gr);
  }

  const rows: HomeworkStudentRow[] = [];
  let totalIncomplete = 0;
  let totalOverdue = 0;
  let totalDueSoon = 0;
  let totalAssignments = 0;
  let completedAssignments = 0;
  let studentsWithIncomplete = 0;

  for (const student of students || []) {
    const applicable = usableAssignments
      .filter((a) => assignmentAppliesToStudent(a, student))
      .sort((a, b) => {
        const pa = timeOf(a.published_at);
        const pb = timeOf(b.published_at);
        if (pa !== pb) return pa - pb;
        return String(a.id || '').localeCompare(String(b.id || ''));
      });

    const studentResults = (resultsByStudent[student.id] || [])
      .filter((gr) => sessionStatus.get(gr.session_id) === 'COMPLETED' && timeOf(gr.completed_at))
      .sort((a, b) => timeOf(a.completed_at) - timeOf(b.completed_at));

    const consumed = new Set<string>();
    const missing: HomeworkAssignmentProgress[] = [];
    let completedCount = 0;

    for (const a of applicable) {
      const publishedAt = timeOf(a.published_at);
      const dueAt = timeOf(a.due_at);
      const itemList = itemsByAssignment[a.id] || [];
      let consumedForAssignment = 0;
      const itemProgress: HomeworkItemProgress[] = [];

      for (const item of itemList) {
        let consumedForItem = 0;
        const required = Math.max(1, Number(item.required_count) || 1);
        const minAcc =
          item.min_accuracy_percent === null || item.min_accuracy_percent === undefined
            ? null
            : Number(item.min_accuracy_percent);

        for (const gr of studentResults) {
          if (consumedForItem >= required) break;
          if (consumed.has(gr.id)) continue;
          if (gr.game_code !== item.game_code) continue;
          const completedAt = timeOf(gr.completed_at);
          if (completedAt < publishedAt || completedAt > dueAt) continue;
          if (minAcc !== null) {
            if (typeof gr.accuracy_percent !== 'number' || isNaN(gr.accuracy_percent)) continue;
            if (gr.accuracy_percent < minAcc) continue;
          }
          consumed.add(gr.id);
          consumedForItem += 1;
        }

        consumedForAssignment += consumedForItem;
        itemProgress.push({
          item_id: item.id,
          game_code: item.game_code,
          requirement_type: item.requirement_type || 'COMPLETED_SESSION_COUNT',
          required_count: required,
          completed_count: consumedForItem,
          remaining: Math.max(0, required - consumedForItem),
          min_accuracy_percent: minAcc,
          completed: consumedForItem >= required,
          sequence_no: Number(item.sequence_no) || 0,
        });
      }

      const requiredItems = itemProgress.length;
      const doneItems = itemProgress.filter((i) => i.completed).length;
      const allDone = requiredItems > 0 && doneItems >= requiredItems;
      let status: HomeworkStatus;
      let overdueDays = 0;

      if (allDone) {
        status = 'COMPLETE';
        completedCount += 1;
      } else if (dueAt < now) {
        status = 'OVERDUE';
        overdueDays = Math.max(1, Math.floor((now - dueAt) / DAY_MS));
      } else if (dueAt - now <= DAY_MS) {
        status = 'DUE_SOON';
      } else if (consumedForAssignment > 0) {
        status = 'IN_PROGRESS';
      } else {
        status = 'NOT_STARTED';
      }

      if (status !== 'COMPLETE') {
        missing.push({
          assignment_id: a.id,
          title: a.title || '게임 숙제',
          assignment_date: a.assignment_date || '',
          due_at: a.due_at,
          timezone: a.timezone || HOMEWORK_TIMEZONE,
          status,
          overdue_days: overdueDays,
          items: itemProgress,
          missing_games: itemProgress.filter((i) => !i.completed).map((i) => i.game_code),
          progress: requiredItems > 0 ? Math.round((doneItems / requiredItems) * 100) : 0,
        });
      }
    }

    const overdue = missing.filter((m) => m.status === 'OVERDUE');
    const dueSoon = missing.filter((m) => m.status === 'DUE_SOON');
    const inProgress = missing.filter((m) => m.status === 'IN_PROGRESS');
    const incompleteItems = missing.reduce(
      (sum, m) => sum + m.items.reduce((s, i) => s + i.remaining, 0),
      0
    );
    const earliestDue = missing
      .map((m) => timeOf(m.due_at))
      .filter((t) => !isNaN(t))
      .sort((a, b) => a - b)[0];

    let overall: HomeworkStatus = 'COMPLETE';
    if (overdue.length > 0) overall = 'OVERDUE';
    else if (dueSoon.length > 0) overall = 'DUE_SOON';
    else if (inProgress.length > 0) overall = 'IN_PROGRESS';
    else if (missing.length > 0) overall = 'NOT_STARTED';

    totalAssignments += applicable.length;
    completedAssignments += completedCount;
    if (missing.length > 0) {
      totalIncomplete += missing.length;
      totalOverdue += overdue.length;
      totalDueSoon += dueSoon.length;
      studentsWithIncomplete += 1;
    }

    rows.push({
      student_id: student.id,
      student_name: student.student_name || student.student_number || '학생',
      student_number: student.student_number || null,
      class_id: student.class_id || null,
      class_name: (student.class_id && classMap[student.class_id]) || '반 미배정',
      status: overall,
      total_assignments: applicable.length,
      completed_assignments: completedCount,
      incomplete_assignments: missing.length,
      overdue_assignments: overdue.length,
      due_soon_assignments: dueSoon.length,
      in_progress_assignments: inProgress.length,
      incomplete_items: incompleteItems,
      earliest_due_at: earliestDue ? new Date(earliestDue).toISOString() : null,
      max_overdue_days: overdue.reduce((m, o) => Math.max(m, o.overdue_days), 0),
      missing,
    });
  }

  /* ---- 4. 정렬: 지연 → 임박 → 진행중 → 이름 ---- */
  const rank: Record<string, number> = { OVERDUE: 0, DUE_SOON: 1, IN_PROGRESS: 2, NOT_STARTED: 3, COMPLETE: 4 };
  rows.sort((a, b) => {
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    if (ra !== rb) return ra - rb;
    if (b.incomplete_items !== a.incomplete_items) return b.incomplete_items - a.incomplete_items;
    return String(a.student_name).localeCompare(String(b.student_name), 'ko');
  });

  const completionRate =
    totalAssignments > 0 ? round1((completedAssignments / totalAssignments) * 100) : 100;

  return {
    students: rows,
    summary: {
      students_total: (students || []).length,
      students_with_incomplete: studentsWithIncomplete,
      assignments_considered: usableAssignments.length,
      incomplete_assignments: totalIncomplete,
      overdue_assignments: totalOverdue,
      due_soon_assignments: totalDueSoon,
      completion_rate: completionRate,
    },
  };
}

/**
 * 학생 1명 요약(알림 배지용).
 */
export function summarizeStudentHomework(row: HomeworkStudentRow | null) {
  if (!row) {
    return {
      total: 0,
      overdue: 0,
      due_soon: 0,
      in_progress: 0,
      incomplete_items: 0,
      headline: '미완료 게임 숙제가 없습니다',
    };
  }
  const total = row.incomplete_assignments;
  const parts: string[] = [];
  if (row.overdue_assignments > 0) parts.push(`지연 ${row.overdue_assignments}건`);
  if (row.due_soon_assignments > 0) parts.push(`오늘 마감 ${row.due_soon_assignments}건`);
  if (row.in_progress_assignments > 0) parts.push(`진행중 ${row.in_progress_assignments}건`);
  return {
    total,
    overdue: row.overdue_assignments,
    due_soon: row.due_soon_assignments,
    in_progress: row.in_progress_assignments,
    incomplete_items: row.incomplete_items,
    headline:
      total > 0
        ? `미완료 게임 숙제 ${total}건이 있습니다${parts.length ? ` (${parts.join(' · ')})` : ''}`
        : '미완료 게임 숙제가 없습니다',
  };
}
