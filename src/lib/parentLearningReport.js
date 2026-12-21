/**
 * parentLearningReport.js — 학부모 주간/월간 학습 리포트 (₩0 공유 링크)
 *
 * · 주간 = 최근 7일, 월간 = 최근 30일 (오늘 포함, 한국시간 기준)
 * · 기존 학습 데이터(GameResult · GameCatalog 이름 · AttendanceRecord · attendance_logs)를
 *   그대로 모아서 계산한다 — 새 스키마를 만들지 않는다.
 * · 리포트는 ParentReport 컬렉션에 '스냅샷'으로 저장된다. (id = 공유 토큰)
 *   → 학부모는 로그인 없이 #/r/<토큰> 으로 열고, 학부모 전화번호·이메일 같은
 *     개인정보는 리포트에 담지 않는다. 학생 이름 · 반 · 기간 · 집계 숫자 · 선생님 한마디만.
 */
import { publicSiteBase } from '@/lib/absenceLink';

export const REPORT_PERIODS = [
  { key: 'weekly', label: '주간', sub: '최근 7일', days: 7 },
  { key: 'monthly', label: '월간', sub: '최근 30일', days: 30 },
];

export function periodDays(periodKey) {
  return periodKey === 'monthly' ? 30 : 7;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

/** 한국시간 기준 YYYY-MM-DD */
export function kstDateString(input) {
  const d = input instanceof Date ? input : (input ? new Date(input) : new Date());
  if (isNaN(d.getTime())) return '';
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    let y = '', m = '', day = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') day = p.value;
    }
    return `${y}-${m}-${day}`;
  } catch (e) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
}

/** 'YYYY-MM-DD' 에 며칠 더하기 (한국 달력 기준) */
export function shiftDateString(dateStr, deltaDays) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + Number(deltaDays || 0));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** 2026.12.15 ~ 12.21 처럼 짧게 */
export function formatPeriodShort(start, end) {
  if (!start || !end) return '';
  const [sy, sm, sd] = start.split('-');
  const [ey, em, ed] = end.split('-');
  const left = `${sy}.${sm}.${sd}`;
  const right = sy === ey ? `${em}.${ed}` : `${ey}.${em}.${ed}`;
  return `${left} ~ ${right}`;
}

export function buildPeriodRange(periodKey, refDateStr) {
  const days = periodDays(periodKey);
  const end = refDateStr || kstDateString();
  const start = shiftDateString(end, -(days - 1));
  return {
    key: periodKey === 'monthly' ? 'monthly' : 'weekly',
    days,
    start,
    end,
    label: formatPeriodShort(start, end),
  };
}

/** ISO/날짜값 → 한국시간 YYYY-MM-DD */
export function toKstDate(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const iso = /^\d{4}-\d{2}-\d{2}/.test(String(value)) ? `${String(value).slice(0, 10)}T00:00:00+09:00` : value;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return kstDateString(d);
}

function inRange(dateStr, start, end) {
  return !!dateStr && dateStr >= start && dateStr <= end;
}

/**
 * 기간 안의 학습 기록을 모아 리포트 숫자를 만든다.
 * @param {object} p
 * @param {Array} p.results          GameResult[]
 * @param {Array} p.attendanceRecords AttendanceRecord[]
 * @param {Array} p.logs             attendance_logs[] (등·하원 키패드 · 결석 기록)
 * @param {string} p.periodKey       'weekly' | 'monthly'
 * @param {string} [p.refDate]       기준일 (YYYY-MM-DD, 기본 오늘 KST)
 * @param {function} [p.getGameName] game_code → 게임 이름
 */
export function computeLearningStats({ results = [], attendanceRecords = [], logs = [], periodKey = 'weekly', refDate, getGameName }) {
  const range = buildPeriodRange(periodKey, refDate);
  const nameOf = typeof getGameName === 'function' ? getGameName : (code) => code;

  const periodResults = results.filter((r) => inRange(toKstDate(r.completed_at || r.created_date), range.start, range.end));

  let totalQuestions = 0;
  let correctCount = 0;
  let studySeconds = 0;
  const byGame = new Map();

  for (const r of periodResults) {
    const total = Number(r.total_questions) || 0;
    const correct = Number(r.correct_count) || 0;
    totalQuestions += total;
    correctCount += correct;
    studySeconds += Number(r.duration_seconds) || 0;
    const code = r.game_code || 'GAME';
    const prev = byGame.get(code) || { game_code: code, game_name: nameOf(code) || code, total: 0, correct: 0, plays: 0 };
    prev.total += total;
    prev.correct += correct;
    prev.plays += 1;
    byGame.set(code, prev);
  }

  const games = [...byGame.values()]
    .map((g) => ({
      ...g,
      accuracy: g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0,
    }))
    .sort((a, b) => b.plays - a.plays || b.total - a.total);

  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // 약한 영역: 문제가 3개 이상 쌓인 게임 중 정답률이 낮은 것부터 (없으면 가장 낮은 게임)
  const ranked = [...games].sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  const weak = ranked.filter((g) => g.total >= 3);
  const weakAreas = (weak.length ? weak : ranked).slice(0, 2).filter((g) => g.total > 0 && g.accuracy < 90);
  const strongGame = ranked.length ? ranked[ranked.length - 1] : null;

  // 출석: AttendanceRecord(출석 완료) + 키패드 등원 기록을 날짜 집합으로 합친다
  const presentDates = new Set();
  let absentDays = 0;
  const absentDates = new Set();
  for (const rec of attendanceRecords) {
    const day = rec.attendance_date || toKstDate(rec.created_date);
    if (!inRange(day, range.start, range.end)) continue;
    if (rec.status === 'PRESENT_AUTO' || rec.status === 'PRESENT_MANUAL') presentDates.add(day);
    if (rec.status === 'ABSENT') absentDates.add(day);
  }
  for (const log of logs) {
    const day = log.date || toKstDate(log.checked_at || log.created_date);
    if (!inRange(day, range.start, range.end)) continue;
    if (log.type === 'IN') presentDates.add(day);
    if (log.type === 'ABSENT') absentDates.add(day);
  }
  for (const d of presentDates) absentDates.delete(d);
  absentDays = absentDates.size;

  const attendanceDays = presentDates.size;

  return {
    range,
    games_played: periodResults.length,
    total_questions: totalQuestions,
    correct_count: correctCount,
    accuracy,
    study_minutes: Math.round(studySeconds / 60),
    attendance_days: attendanceDays,
    absent_days: absentDays,
    games: games.map((g) => ({
      game_code: g.game_code,
      game_name: g.game_name,
      plays: g.plays,
      total: g.total,
      correct: g.correct,
      accuracy: g.accuracy,
    })),
    weak_areas: weakAreas.map((g) => ({
      game_code: g.game_code,
      game_name: g.game_name,
      accuracy: g.accuracy,
      total: g.total,
    })),
    strong_game: strongGame
      ? { game_code: strongGame.game_code, game_name: strongGame.game_name, accuracy: strongGame.accuracy }
      : null,
  };
}

/** 학생 이름을 부드럽게 — '박주은' → '주은' (성 빼고, 2~3글자 한글 이름만) */
export function friendlyName(name) {
  const s = String(name || '').trim();
  if (/^[가-힣]{3}$/.test(s)) return s.slice(1);
  return s || '친구';
}

/** 선생님 한마디 자동 초안 (원장님이 고쳐 쓸 수 있다) */
export function buildAutoTeacherNote(stats, studentName) {
  const name = friendlyName(studentName);
  if (!stats || stats.games_played === 0) {
    return `${name} 학생, 이번 기간에는 아직 게임 학습 기록이 없어요. 학원에서 함께 시작해 봐요!`;
  }
  const parts = [];
  if (stats.accuracy >= 90) parts.push(`${name} 학생, 정답률 ${stats.accuracy}%로 아주 훌륭해요!`);
  else if (stats.accuracy >= 75) parts.push(`${name} 학생, 정답률 ${stats.accuracy}%로 좋은 페이스예요.`);
  else parts.push(`${name} 학생, 정답률 ${stats.accuracy}%예요. 조금만 더 연습하면 금방 올라가요!`);
  if (stats.weak_areas && stats.weak_areas.length > 0) {
    parts.push(`${stats.weak_areas[0].game_name}을(를) 집에서 10분만 복습해 보세요.`);
  } else if (stats.games_played > 0) {
    parts.push('틀린 문제를 한 번 더 풀어 보면 더 단단해져요.');
  }
  return parts.join(' ');
}

/** 공유 토큰 — 추측할 수 없는 14자리 (소문자+숫자, 헷갈리는 글자 제외) */
export function makeReportToken() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const out = [];
  const buf = new Uint32Array(14);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i += 1) buf[i] = Math.floor(Math.random() * 4294967296);
  }
  for (let i = 0; i < buf.length; i += 1) out.push(chars[buf[i] % chars.length]);
  return out.join('');
}

export function reportShareUrl(token) {
  return `${publicSiteBase()}#/r/${token}`;
}

/** 카톡·문자로 붙여넣을 안내 문구 (링크 포함 · 개인정보 없음) */
export function buildReportShareMessage({ academyName, studentName, periodLabel, stats, token }) {
  const lines = [];
  lines.push(`[${academyName || '학원'}] ${studentName || '학생'} ${stats?.range?.days >= 30 ? '월간' : '주간'} 학습 리포트가 도착했어요 📚`);
  lines.push(`· 기간: ${periodLabel || stats?.range?.label || ''}`);
  if (stats && stats.games_played > 0) {
    lines.push(
      `· 게임 ${stats.games_played}회 · 정답률 ${stats.accuracy}% · 맞힌 문제 ${stats.correct_count}개 · 출석 ${stats.attendance_days}일`
    );
  } else {
    lines.push('· 이번 기간에는 아직 게임 학습 기록이 없어요.');
  }
  lines.push(`▶ 리포트 보기: ${reportShareUrl(token)}`);
  return lines.join('\n');
}

/** 공개 리포트에 넣을 스냅샷만 추린다 (민감정보 제외) */
export function buildReportSnapshot({
  token,
  academy,
  studentName,
  className,
  stats,
  teacherNote,
  createdByName,
}) {
  const periodKey = stats?.range?.key === 'monthly' ? 'monthly' : 'weekly';
  return {
    id: token,
    report_token: token,
    academy_id: academy?.id || null,
    academy_code: academy?.academy_code || '',
    academy_name: academy?.academy_name || '학원',
    academy_color: academy?.primary_color || '#2563EB',
    student_name: studentName || '학생',
    class_name: className || '',
    period_type: periodKey,
    period_label: stats?.range?.label || '',
    period_start: stats?.range?.start || '',
    period_end: stats?.range?.end || '',
    stats: {
      games_played: stats?.games_played || 0,
      total_questions: stats?.total_questions || 0,
      correct_count: stats?.correct_count || 0,
      accuracy: stats?.accuracy || 0,
      study_minutes: stats?.study_minutes || 0,
      attendance_days: stats?.attendance_days || 0,
      absent_days: stats?.absent_days || 0,
      games: stats?.games || [],
      weak_areas: stats?.weak_areas || [],
      strong_game: stats?.strong_game || null,
    },
    teacher_note: String(teacherNote || '').slice(0, 200),
    created_by_name: createdByName || '',
  };
}
