/**
 * checkinKiosk.js — 등·하원 키패드(4자리 PIN) · 결석·보강 캘린더 공용 헬퍼 (₩0)
 *
 * · 학생 PIN = StudentProfile.checkin_pin (4자리, 원장님이 바꿀 수 있음)
 *   비어 있으면 학생 번호(student_number) 숫자 끝 4자리 → 그래도 없으면 전화번호 끝 4자리 → 그래도 없으면 id 기반.
 * · 키패드 기록은 attendance_logs 컬렉션에 1줄씩 쌓는다.
 *   { academy_id, student_id, student_name, class_id, class_name, type: 'IN'|'OUT'|'ABSENT',
 *     date: 'YYYY-MM-DD'(KST), checked_at: ISO, via: 'KIOSK'|'OWNER' }
 * · 보강 일정은 MakeupClass 컬렉션.
 */

export const ATTENDANCE_LOGS_COLLECTION = 'attendance_logs';
export const MAKEUP_COLLECTION = 'MakeupClass';

export function pad2(n) {
  return String(n).padStart(2, '0');
}

/** 한국시간 기준 YYYY-MM-DD */
export function kstToday(input) {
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

/** 한국시간 HH:MM */
export function kstTimeLabel(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch (e) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
}

/** 'YYYY-MM-DD' + 'HH:MM' 한국시간 → ISO 문자열 */
export function kstDateTimeToIso(dateStr, timeStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return '';
  const t = /^\d{2}:\d{2}$/.test(String(timeStr || '')) ? timeStr : '09:00';
  const d = new Date(`${dateStr}T${t}:00+09:00`);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

/** 12월 23일 (화) — 보강 안내 문구용 */
export function koreanDateWithWeekday(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return String(dateStr || '');
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
  return `${Number(m[2])}월 ${Number(m[3])}일 (${dow})`;
}

/** YYYY-MM-DD 에 며칠 더하기 */
export function shiftDateStr(dateStr, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + Number(delta || 0));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** 그 달의 1일 · 마지막 날 */
export function monthBounds(year, month) {
  const first = `${year}-${pad2(month)}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { first, last: `${year}-${pad2(month)}-${pad2(lastDay)}`, lastDay };
}

export function isValidPin(pin) {
  return /^\d{4}$/.test(String(pin || ''));
}

/** 학생 번호 → 기본 PIN (숫자 끝 4자리, 부족하면 앞을 0으로 채움) */
export function deriveDefaultPin(student) {
  const numberDigits = String(student?.student_number || '').replace(/\D/g, '');
  if (numberDigits) return numberDigits.slice(-4).padStart(4, '0');
  const phoneDigits = String(student?.phone || student?.parent_phone || '').replace(/\D/g, '');
  if (phoneDigits.length >= 4) return phoneDigits.slice(-4);
  let hash = 0;
  for (const ch of String(student?.id || student?.student_name || 'student')) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return String(hash % 10000).padStart(4, '0');
}

export function effectivePin(student) {
  const custom = String(student?.checkin_pin || '').replace(/\D/g, '');
  if (/^\d{4}$/.test(custom)) return custom;
  return deriveDefaultPin(student);
}

export function isCustomPin(student) {
  return /^\d{4}$/.test(String(student?.checkin_pin || '').replace(/\D/g, ''));
}

export function matchStudentsByPin(students, pin) {
  const target = String(pin || '').replace(/\D/g, '');
  if (!/^\d{4}$/.test(target)) return [];
  return (students || []).filter((s) => effectivePin(s) === target);
}

/** 같은 PIN 을 쓰는 학생 수 (PIN → 학생 배열) */
export function pinUsageMap(students) {
  const map = new Map();
  for (const s of students || []) {
    const pin = effectivePin(s);
    if (!map.has(pin)) map.set(pin, []);
    map.get(pin).push(s);
  }
  return map;
}

/** 오늘 기록에서 그 학생의 다음 동작을 정한다: 등원(IN) → 하원(OUT) → 등원(IN) … */
export function nextCheckinType(todayLogsForStudent) {
  const rows = (todayLogsForStudent || [])
    .filter((l) => l.type === 'IN' || l.type === 'OUT' || l.type === 'ABSENT')
    .sort((a, b) => String(a.checked_at || a.created_date || '').localeCompare(String(b.checked_at || b.created_date || '')));
  if (!rows.length) return 'IN';
  const last = rows[rows.length - 1];
  if (last.type === 'OUT' || last.type === 'ABSENT') return 'IN';
  return 'OUT';
}

/** 하루치 기록을 학생별로 묶는다 */
export function summarizeDayLogs(logs, date) {
  const byStudent = new Map();
  for (const log of logs || []) {
    const day = log.date || kstToday(log.checked_at || log.created_date);
    if (day !== date) continue;
    const key = String(log.student_id || log.student_name || '');
    if (!byStudent.has(key)) byStudent.set(key, { in: null, out: null, absent: null, count: 0 });
    const row = byStudent.get(key);
    row.count += 1;
    if (log.type === 'IN') {
      if (!row.in || String(log.checked_at) < String(row.in)) row.in = log.checked_at;
    } else if (log.type === 'OUT') {
      if (!row.out || String(log.checked_at) > String(row.out)) row.out = log.checked_at;
    } else if (log.type === 'ABSENT') {
      row.absent = log.checked_at || log.created_date || true;
    }
  }
  return byStudent;
}

/** 반 시작 시간 기준 지각 판정 (시작 + 10분 초과 등원) */
export function isLateByClass(inIso, cls) {
  if (!inIso || !cls || !/^\d{2}:\d{2}$/.test(String(cls.start_time || ''))) return false;
  const inLabel = kstTimeLabel(inIso);
  if (!inLabel) return false;
  const [sh, sm] = String(cls.start_time).split(':').map(Number);
  const [ih, im] = inLabel.split(':').map(Number);
  return ih * 60 + im > sh * 60 + sm + 10;
}

export function buildCheckinParentMessage({ academyName, studentName, type, timeLabel, dateLabel }) {
  if (type === 'OUT') {
    return `[${academyName || '학원'}] ${studentName || '학생'} 하원 완료 (${dateLabel || '오늘'} ${timeLabel || ''})`.trim();
  }
  return `[${academyName || '학원'}] ${studentName || '학생'} 등원 완료 (${dateLabel || '오늘'} ${timeLabel || ''})`.trim();
}

export function buildMakeupParentMessage({ academyName, studentName, className, absentDate, makeupDate, makeupTime, note }) {
  const lines = [];
  lines.push(`[${academyName || '학원'}] ${studentName || '학생'} 결석 보강 안내`);
  if (className) lines.push(`· 반: ${className}`);
  lines.push(`· 결석일: ${koreanDateWithWeekday(absentDate)}`);
  lines.push(`· 보강 일시: ${koreanDateWithWeekday(makeupDate)} ${makeupTime || ''}`);
  if (note) lines.push(`· 안내: ${note}`);
  lines.push('시간이 맞지 않으면 학원으로 알려 주세요. 감사합니다.');
  return lines.join('\n');
}
