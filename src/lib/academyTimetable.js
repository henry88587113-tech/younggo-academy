/**
 * academyTimetable.js — 반/시간표 보드 공용 헬퍼 (₩0)
 *
 * AcademyClass 에 아래 선택 필드를 더해 쓴다 (기존 반 데이터는 그대로 유효):
 *   days: ['MON','WED','FRI']  ·  start_time: '15:00'  ·  end_time: '16:00'  ·  room: '1교실'
 */
export const DAY_KEYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
export const DAY_LABEL = {
  MON: '월',
  TUE: '화',
  WED: '수',
  THU: '목',
  FRI: '금',
  SAT: '토',
  SUN: '일',
};
// JS Date.getDay() (0=일) → DAY_KEYS
export const JS_DAY_TO_KEY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function isTimeString(v) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
}

export function normalizeDays(days) {
  if (!Array.isArray(days)) return [];
  const set = new Set(days.filter((d) => DAY_KEYS.includes(d)));
  return DAY_KEYS.filter((d) => set.has(d));
}

export function timeToMinutes(v) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** '월·수·금 15:00~16:00' */
export function scheduleLabel(cls) {
  const days = normalizeDays(cls?.days);
  const hasStart = isTimeString(cls?.start_time);
  const hasEnd = isTimeString(cls?.end_time);
  const dayText = days.length ? days.map((d) => DAY_LABEL[d]).join('·') : '';
  const timeText = hasStart && hasEnd ? `${cls.start_time}~${cls.end_time}` : hasStart ? `${cls.start_time}~` : '';
  if (!dayText && !timeText) return '';
  return [dayText, timeText].filter(Boolean).join(' ');
}

export function hasSchedule(cls) {
  return normalizeDays(cls?.days).length > 0 && isTimeString(cls?.start_time);
}

/** 시간표 색 (학생 눈에 잘 띄는 밝은 색) */
export const CLASS_PALETTE = [
  { bar: 'bg-blue-500', soft: 'bg-blue-50 border-blue-200 text-blue-900', dot: 'bg-blue-500' },
  { bar: 'bg-emerald-500', soft: 'bg-emerald-50 border-emerald-200 text-emerald-900', dot: 'bg-emerald-500' },
  { bar: 'bg-violet-500', soft: 'bg-violet-50 border-violet-200 text-violet-900', dot: 'bg-violet-500' },
  { bar: 'bg-amber-500', soft: 'bg-amber-50 border-amber-200 text-amber-900', dot: 'bg-amber-500' },
  { bar: 'bg-rose-500', soft: 'bg-rose-50 border-rose-200 text-rose-900', dot: 'bg-rose-500' },
  { bar: 'bg-cyan-500', soft: 'bg-cyan-50 border-cyan-200 text-cyan-900', dot: 'bg-cyan-500' },
  { bar: 'bg-orange-500', soft: 'bg-orange-50 border-orange-200 text-orange-900', dot: 'bg-orange-500' },
  { bar: 'bg-indigo-500', soft: 'bg-indigo-50 border-indigo-200 text-indigo-900', dot: 'bg-indigo-500' },
];

export function classColor(index) {
  const i = Number(index) || 0;
  return CLASS_PALETTE[((i % CLASS_PALETTE.length) + CLASS_PALETTE.length) % CLASS_PALETTE.length];
}

/** 이번 주 월요일(YYYY-MM-DD) — 달력 계산용 */
export function mondayOfWeek(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = d.getUTCDay(); // 0=일
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(dateStr, delta) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + Number(delta || 0));
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
