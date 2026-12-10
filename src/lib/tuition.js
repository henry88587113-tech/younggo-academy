/**
 * 원생 수납(수강료) 계산·저장 헬퍼.
 *
 * - 수강료 정책(기본료/할인율/보강 차감액)은 학원별 localStorage 설정으로 보관한다.
 * - 완납 여부와 학생별 수동 조정(형제/장기/중도 등록일)도 학원·월 단위로 보관한다.
 * - 서버 청구서가 없는 데모 단계이므로, 실제 결제 연동 전까지의 "정산표" 역할을 한다.
 */

const SETTINGS_KEY = 'playon_tuition_settings_v1';
const PAYMENTS_KEY = 'playon_tuition_payments_v1';
const OVERRIDES_KEY = 'playon_tuition_overrides_v1';

export const DEFAULT_SETTINGS = {
  baseFees: { 초급: 180000, 중급: 220000, 고급: 260000 },
  siblingRate: 10,
  longTermRate: 5,
  longTermMonths: 6,
  makeupUnit: 10000,
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* 저장 실패는 데모 동작에 치명적이지 않다 */
  }
}

export function loadSettings(academyId) {
  const all = readJson(SETTINGS_KEY, {});
  const saved = all[academyId] || {};
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    baseFees: { ...DEFAULT_SETTINGS.baseFees, ...(saved.baseFees || {}) },
  };
}

export function saveSettings(academyId, settings) {
  const all = readJson(SETTINGS_KEY, {});
  all[academyId] = settings;
  writeJson(SETTINGS_KEY, all);
}

export function loadPayments(academyId, month) {
  const all = readJson(PAYMENTS_KEY, {});
  return all[`${academyId}|${month}`] || {};
}

export function savePayments(academyId, month, payments) {
  const all = readJson(PAYMENTS_KEY, {});
  all[`${academyId}|${month}`] = payments;
  writeJson(PAYMENTS_KEY, all);
}

export function loadOverrides(academyId, month) {
  const all = readJson(OVERRIDES_KEY, {});
  return all[`${academyId}|${month}`] || {};
}

export function saveOverrides(academyId, month, overrides) {
  const all = readJson(OVERRIDES_KEY, {});
  all[`${academyId}|${month}`] = overrides;
  writeJson(OVERRIDES_KEY, all);
}

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key) {
  const [y, m] = key.split('-');
  return `${y}년 ${Number(m)}월`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map((n) => parseInt(n, 10));
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

function daysInMonth(key) {
  const [y, m] = key.split('-').map((n) => parseInt(n, 10));
  return new Date(y, m, 0).getDate();
}

function parseDate(value) {
  if (!value) return null;
  const s = String(value).slice(0, 10);
  const d = new Date(`${s}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

function round10(n) {
  return Math.round(n / 10) * 10;
}

function monthsBetween(from, to) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

function surnameOf(name) {
  if (!name) return '';
  const trimmed = String(name).trim();
  // 한국 이름은 보통 3글자, 성은 첫 글자
  return trimmed.length >= 2 ? trimmed.slice(0, 1) : trimmed;
}

/**
 * 학생 1명 정산 행 계산.
 * @param student StudentProfile
 * @param ctx { month, settings, overrides, makeupCountByStudent, siblingGroups }
 */
export function computeRow(student, ctx) {
  const { month, settings, overrides, makeupCountByStudent, siblingGroups } = ctx;
  const override = overrides[student.id] || {};

  const level = student.level || '중급';
  const base = Number(settings.baseFees[level] ?? settings.baseFees['중급'] ?? 220000);

  const group = siblingGroups[surnameOf(student.student_name)] || [];
  const siblingRank = group.indexOf(student.id);
  const siblingAuto = siblingRank > 0;
  const siblingOn = override.sibling === undefined ? siblingAuto : !!override.sibling;
  const siblingDiscount = siblingOn ? round10((base * Number(settings.siblingRate || 0)) / 100) : 0;

  const joined = parseDate(student.joined_at);
  const monthStart = new Date(`${month}-01T00:00:00`);
  const longTermAuto = !!joined && monthsBetween(joined, monthStart) >= Number(settings.longTermMonths || 6);
  const longTermOn = override.longTerm === undefined ? longTermAuto : !!override.longTerm;
  const longTermDiscount = longTermOn ? round10((base * Number(settings.longTermRate || 0)) / 100) : 0;

  // 중도 등록 일할 계산 — 이번 달에 등록한 학생만 (override.midMonthDate 로 조정 가능)
  const midMonthRaw = override.midMonthDate
    ? parseDate(override.midMonthDate)
    : joined && joined >= monthStart
      ? joined
      : null;
  let prorationReduction = 0;
  let prorationDays = null;
  const totalDays = daysInMonth(month);
  if (midMonthRaw) {
    const day = midMonthRaw.getDate();
    prorationDays = Math.max(1, totalDays - day + 1);
    prorationReduction = round10(base * (1 - prorationDays / totalDays));
  }

  const makeupCount = Number(makeupCountByStudent[student.id] || 0);
  const makeupDeduction = round10(makeupCount * Number(settings.makeupUnit || 0));

  const total = Math.max(
    0,
    round10(base - siblingDiscount - longTermDiscount - prorationReduction - makeupDeduction)
  );

  return {
    student_id: student.id,
    student_name: student.student_name,
    student_number: student.student_number,
    class_id: student.class_id,
    level,
    base,
    siblingOn,
    siblingDiscount,
    longTermOn,
    longTermDiscount,
    prorationDays,
    prorationReduction,
    makeupCount,
    makeupDeduction,
    total,
    joined_at: student.joined_at,
    override,
  };
}

/** 같은 성(姓) 2명 이상을 형제 그룹으로 묶는다 (데모 휴리스틱). */
export function buildSiblingGroups(students) {
  const groups = {};
  for (const s of students) {
    const key = surnameOf(s.student_name);
    if (!groups[key]) groups[key] = [];
    groups[key].push(s);
  }
  const out = {};
  for (const key of Object.keys(groups)) {
    const ids = groups[key]
      .slice()
      .sort((a, b) => String(a.student_number).localeCompare(String(b.student_number)))
      .map((s) => s.id);
    out[key] = ids;
  }
  return out;
}

/** 보강 미션(숙제) 개수 — 제목이 [보강] 으로 시작하는 학생 대상 숙제를 월 단위로 센다. */
export function countMakeups(assignments, students, month) {
  const idToStudent = {};
  for (const s of students) idToStudent[s.id] = s;
  const out = {};
  for (const a of assignments || []) {
    if (!a || !a.student_id) continue;
    if (!String(a.title || '').startsWith('[보강]')) continue;
    if (String(a.assignment_date || '').slice(0, 7) !== month) continue;
    if (a.status === 'CANCELLED') continue;
    out[a.student_id] = (out[a.student_id] || 0) + 1;
  }
  return out;
}

export function formatWon(n) {
  const v = Number(n) || 0;
  return `${v.toLocaleString('ko-KR')}원`;
}

export function buildUnpaidMessage({ academyName, studentName, month, amount }) {
  return `[${academyName}] ${studentName} 학부모님, ${monthLabel(month)} 수강료 ${formatWon(amount)}이 아직 납부되지 않았습니다. 납부 확인 부탁드립니다. 문의는 학원으로 연락 주세요.`;
}
