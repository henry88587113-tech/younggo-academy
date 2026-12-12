/**
 * learningGrowth (shared)
 * "학습 효과 상승 그래프" 집계 엔진.
 *
 * GameResult 원장만으로 계산한다 (집계값 저장 안 함).
 *  - 회차별: 학생의 세션 순서(index) 별 정답률·점수 추이
 *  - 주간별: 주(월요일 시작, Asia/Seoul) 단위 정답률·학습량 추이
 *  - 개인별 성장: 첫 3회 평균 정답률 → 최근 3회 평균 정답률 변화(Δ)
 *  - 반별 성장: 반 학생들의 주간 정답률 + 성장/하락 학생 수
 *
 * READ ONLY · academy_id 범위는 호출하는 서버 함수가 보장한다.
 */

export const GROWTH_TIMEZONE = 'Asia/Seoul';
const DAY_MS = 86400000;

export interface GrowthSessionPoint {
  index: number;
  date: string;
  accuracy: number;
  score: number;
  questions: number;
  game_code: string;
  game_name?: string;
}

export interface GrowthWeekPoint {
  week_start: string;
  label: string;
  sessions: number;
  students: number;
  accuracy: number;
  questions: number;
}

export interface GrowthStudentRow {
  student_id: string;
  student_name: string;
  class_id: string | null;
  class_name: string;
  sessions: number;
  questions: number;
  avg_accuracy: number;
  first_accuracy: number | null;
  recent_accuracy: number | null;
  delta: number;
  score_delta: number;
  trend: 'UP' | 'DOWN' | 'FLAT' | 'NEW';
  last_played_at: string | null;
  weekly: GrowthWeekPoint[];
  series: GrowthSessionPoint[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function toTime(value: any): number {
  if (!value) return NaN;
  const t = new Date(value).getTime();
  return isNaN(t) ? NaN : t;
}

/** KST 기준 날짜(YYYY-MM-DD) */
export function kstDateKey(value: any): string {
  const t = value instanceof Date ? value.getTime() : toTime(value);
  if (isNaN(t)) return '';
  const shifted = new Date(t + 9 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/** KST 기준 그 주 월요일 */
export function kstWeekStart(value: any): string {
  const key = kstDateKey(value);
  if (!key) return '';
  const [y, m, d] = key.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=일
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

function weekLabel(weekStart: string): string {
  if (!weekStart) return '';
  const [, m, d] = weekStart.split('-');
  return `${Number(m)}/${Number(d)}`;
}

function weekRange(weeks: number, now: number): string[] {
  const thisWeek = kstWeekStart(now);
  const [y, m, d] = thisWeek.split('-').map((n) => parseInt(n, 10));
  const out: string[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - i * 7);
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

function accuracyOf(list: any[]): number {
  let questions = 0;
  let correct = 0;
  for (const r of list) {
    questions += Number(r.total_questions) || 0;
    correct += Number(r.correct_count) || 0;
  }
  if (questions === 0) {
    // 문항 수가 없으면 세션 평균으로 대체
    if (list.length === 0) return 0;
    const sum = list.reduce((s, r) => s + (Number(r.accuracy_percent) || 0), 0);
    return round1(sum / list.length);
  }
  return round1((correct / questions) * 100);
}

/**
 * 반 이름 맵은 문자열(id→이름) 또는 buildClassMap 객체(id→{class_name}) 둘 다 허용한다.
 * 객체가 실수로 React 자식으로 렌더되는 사고를 막기 위해 항상 문자열로 만든다.
 */
function classLabel(classMap: Record<string, any>, classId: string | null): string {
  if (!classId) return '반 미배정';
  const v = classMap[classId];
  if (!v) return '반';
  if (typeof v === 'string') return v;
  return v.class_name || '반';
}

function avg(list: number[]): number | null {
  if (!list.length) return null;
  return round1(list.reduce((s, v) => s + v, 0) / list.length);
}

export function buildGrowth({
  results,
  students,
  classMap = {},
  weeks = 4,
  gameNames = {},
  now = Date.now(),
}: {
  results: any[];
  students: any[];
  classMap?: Record<string, string>;
  weeks?: number;
  gameNames?: Record<string, string>;
  now?: number;
}): {
  summary: any;
  weekly: GrowthWeekPoint[];
  students: GrowthStudentRow[];
  classes: any[];
} {
  const weekStarts = weekRange(weeks, now);
  const firstWeek = weekStarts[0];
  const weekSet = new Set(weekStarts);

  const scoped = (results || []).filter((r) => {
    const t = toTime(r.completed_at || r.created_date);
    if (isNaN(t)) return false;
    const ws = kstWeekStart(t);
    return ws >= firstWeek && weekSet.has(ws);
  });

  const studentById: Record<string, any> = {};
  for (const s of students || []) studentById[s.id] = s;

  const resultsByStudent: Record<string, any[]> = {};
  for (const r of scoped) {
    if (!r.student_id) continue;
    if (!resultsByStudent[r.student_id]) resultsByStudent[r.student_id] = [];
    resultsByStudent[r.student_id].push(r);
  }

  const rows: GrowthStudentRow[] = [];
  for (const [studentId, list] of Object.entries(resultsByStudent)) {
    const profile = studentById[studentId];
    if (!profile) continue;
    const ordered = [...list].sort(
      (a, b) => toTime(a.completed_at || a.created_date) - toTime(b.completed_at || b.created_date)
    );

    const series: GrowthSessionPoint[] = ordered.map((r, idx) => ({
      index: idx + 1,
      date: kstDateKey(r.completed_at || r.created_date),
      accuracy: round1(Number(r.accuracy_percent) || 0),
      score: Number(r.score) || 0,
      questions: Number(r.total_questions) || 0,
      game_code: r.game_code,
      game_name: gameNames[r.game_code] || r.game_code,
    }));

    const byWeek: Record<string, any[]> = {};
    for (const r of ordered) {
      const ws = kstWeekStart(r.completed_at || r.created_date);
      if (!byWeek[ws]) byWeek[ws] = [];
      byWeek[ws].push(r);
    }
    const weekly: GrowthWeekPoint[] = weekStarts
      .filter((ws) => byWeek[ws])
      .map((ws) => ({
        week_start: ws,
        label: weekLabel(ws),
        sessions: byWeek[ws].length,
        students: 1,
        accuracy: accuracyOf(byWeek[ws]),
        questions: byWeek[ws].reduce((s, r) => s + (Number(r.total_questions) || 0), 0),
      }));

    const accList = series.map((s) => s.accuracy);
    const head = accList.slice(0, 3);
    const tail = accList.slice(-3);
    const firstAcc = avg(head);
    const recentAcc = avg(tail);
    let delta = 0;
    if (firstAcc !== null && recentAcc !== null && series.length >= 4) {
      delta = round1(recentAcc - firstAcc);
    }
    const scoreHead = series.slice(0, 3).map((s) => s.score);
    const scoreTail = series.slice(-3).map((s) => s.score);
    const scoreDelta =
      scoreHead.length && scoreTail.length
        ? Math.round((avg(scoreTail) || 0) - (avg(scoreHead) || 0))
        : 0;

    let trend: 'UP' | 'DOWN' | 'FLAT' | 'NEW' = 'NEW';
    if (series.length >= 4) {
      if (delta >= 5) trend = 'UP';
      else if (delta <= -5) trend = 'DOWN';
      else trend = 'FLAT';
    }

    rows.push({
      student_id: studentId,
      student_name: profile.student_name || profile.student_number || '학생',
      class_id: profile.class_id || null,
      class_name: classLabel(classMap, profile.class_id || null),
      sessions: series.length,
      questions: series.reduce((s, x) => s + x.questions, 0),
      avg_accuracy: accuracyOf(ordered),
      first_accuracy: firstAcc,
      recent_accuracy: recentAcc,
      delta,
      score_delta: scoreDelta,
      trend,
      last_played_at: ordered.length
        ? new Date(toTime(ordered[ordered.length - 1].completed_at || ordered[ordered.length - 1].created_date)).toISOString()
        : null,
      weekly,
      series: series.slice(-12),
    });
  }

  rows.sort((a, b) => b.delta - a.delta || b.sessions - a.sessions);

  /* ---- 전체 주간 추이 ---- */
  const weeklyAll: GrowthWeekPoint[] = weekStarts.map((ws) => {
    const list = scoped.filter((r) => kstWeekStart(r.completed_at || r.created_date) === ws);
    const ids = new Set(list.map((r) => r.student_id));
    return {
      week_start: ws,
      label: weekLabel(ws),
      sessions: list.length,
      students: ids.size,
      accuracy: accuracyOf(list),
      questions: list.reduce((s, r) => s + (Number(r.total_questions) || 0), 0),
    };
  });

  /* ---- 반별 ---- */
  const classIds = new Set<string>();
  for (const r of rows) classIds.add(r.class_id || '');
  const classes = [...classIds].map((cid) => {
    const members = rows.filter((r) => (r.class_id || '') === cid);
    const weekly = weekStarts.map((ws) => {
      const memberIds = new Set(members.map((m) => m.student_id));
      const list = scoped.filter(
        (r) => memberIds.has(r.student_id) && kstWeekStart(r.completed_at || r.created_date) === ws
      );
      return {
        week_start: ws,
        label: weekLabel(ws),
        sessions: list.length,
        students: new Set(list.map((r) => r.student_id)).size,
        accuracy: accuracyOf(list),
        questions: list.reduce((s, r) => s + (Number(r.total_questions) || 0), 0),
      };
    });
    const withData = weekly.filter((w) => w.sessions > 0);
    const firstHalf = withData.slice(0, Math.max(1, Math.ceil(withData.length / 2)));
    const lastHalf = withData.slice(-Math.max(1, Math.ceil(withData.length / 2)));
    const classDelta =
      firstHalf.length && lastHalf.length && withData.length >= 2
        ? round1((avg(lastHalf.map((w) => w.accuracy)) || 0) - (avg(firstHalf.map((w) => w.accuracy)) || 0))
        : 0;
    return {
      class_id: cid || null,
      class_name: classLabel(classMap, cid || null),
      students: members.length,
      sessions: members.reduce((s, m) => s + m.sessions, 0),
      avg_accuracy: accuracyOf(scoped.filter((r) => members.some((m) => m.student_id === r.student_id))),
      delta: classDelta,
      improving: members.filter((m) => m.trend === 'UP').length,
      declining: members.filter((m) => m.trend === 'DOWN').length,
      weekly,
    };
  });
  classes.sort((a, b) => b.sessions - a.sessions);

  /* ---- 요약 ---- */
  const withData = weeklyAll.filter((w) => w.sessions > 0);
  const half = Math.max(1, Math.ceil(withData.length / 2));
  const early = withData.slice(0, half);
  const late = withData.slice(-half);
  const overallDelta =
    withData.length >= 2
      ? round1((avg(late.map((w) => w.accuracy)) || 0) - (avg(early.map((w) => w.accuracy)) || 0))
      : 0;

  const summary = {
    weeks,
    sessions: scoped.length,
    students: rows.length,
    avg_accuracy: accuracyOf(scoped),
    delta: overallDelta,
    improving: rows.filter((r) => r.trend === 'UP').length,
    declining: rows.filter((r) => r.trend === 'DOWN').length,
    flat: rows.filter((r) => r.trend === 'FLAT' || r.trend === 'NEW').length,
    top_student: rows[0]
      ? { student_id: rows[0].student_id, student_name: rows[0].student_name, delta: rows[0].delta }
      : null,
  };

  return { summary, weekly: weeklyAll, students: rows, classes };
}
