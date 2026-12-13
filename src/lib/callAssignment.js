/**
 * callAssignment.js — 원장님·본사 「AI 전화 배정」·오늘 AI 사용량·통화 리플레이 저장 계층.
 *
 * 저장 위치 (플레이온 Firebase `playon-academy`, 익명/실계정 세션이면 읽기·쓰기 가능)
 *   ai_call_assignments/{학생키}      원장님이 배정한 학생 1명 (주기·제한 시간·주제 / 학생이 고른 시간)
 *   ai_call_devices/{기기ID}          학생이 튜터 화면을 연 기기 (배정 목록에 자동 등록)
 *   ai_call_usage/{YYYY-MM-DD}        그날 Gemini 대화 턴·통화 분 (무료 한도 500회 기준)
 *   ai_call_stats/{학생키}:{YYYY-MM}  학생별 이번 달 통화 횟수·분·턴
 *   ai_call_replays/{로그ID}          통화 대본·교정 리포트 (문서 크기 안전장치 포함)
 *
 * 원칙
 *  · 서버 저장이 실패해도 화면은 멈추지 않는다. 배정 정보는 localStorage 에도 함께 남긴다.
 *  · 학생키는 `student:{학원ID}:{학생ID}` — 같은 학생이 폰·PC 어디서 열어도 같은 배정을 받는다.
 *    (학생 ID 가 없는 방문자·기기는 `device:{기기ID}`)
 *  · 모든 문서는 작게 유지한다(대본은 140턴·문장 1200자 제한, 700KB 넘으면 자동 축약).
 */
import {
  collection, deleteDoc, doc, getDoc, getDocs, increment, limit, onSnapshot, query, setDoc, where,
} from 'firebase/firestore';
import { getFbDb } from '@/api/firebase';
import { isFirestore } from '@/api/firestoreDb';
import { getDeviceId, safeKey, timezoneName } from '@/lib/callTelemetry';

export const ASSIGN_COLLECTION = 'ai_call_assignments';
export const DEVICE_COLLECTION = 'ai_call_devices';
export const USAGE_COLLECTION = 'ai_call_usage';
export const STAT_COLLECTION = 'ai_call_stats';
export const REPLAY_COLLECTION = 'ai_call_replays';

/** Gemini 무료 한도(하루) — 화면 게이지 기준 */
export const DAILY_FREE_LIMIT = 500;
/** 기본 통화 제한 시간(분) */
export const DEFAULT_CALL_MINUTES = 5;

export const PERIOD_OPTIONS = [
  { id: 'daily', label: '매일', short: '매일', days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'mwf', label: '주 3회 (월·수·금)', short: '월·수·금', days: [1, 3, 5] },
  { id: 'tts', label: '주 3회 (화·목·토)', short: '화·목·토', days: [2, 4, 6] },
];
export const PERIOD_IDS = PERIOD_OPTIONS.map((p) => p.id);
export const MINUTE_OPTIONS = [3, 5, 10, 15];

const ASSIGN_LOCAL_KEY = 'playon_call_assignment_v1';

export function periodById(id) {
  return PERIOD_OPTIONS.find((p) => p.id === id) || PERIOD_OPTIONS[0];
}

export function daysForPeriod(id) {
  return periodById(id).days.slice();
}

export function periodText(id) {
  return periodById(id).label;
}

/* ─────────────────────── 이 화면의 '누구' ─────────────────────── */

/**
 * 튜터 화면·학생 포털이 아는 신원을 배정·통계용 키로 바꾼다.
 * @param {{user?:object, studentName?:string, studentId?:string|number,
 *          academyId?:string, academyCode?:string, academyName?:string}} p
 */
export function makeIdentity(p = {}) {
  const studentId = p.studentId !== null && p.studentId !== undefined ? String(p.studentId) : '';
  const academyId = String(p.academyId || '');
  const email = String(p.user?.email || '').toLowerCase();
  const device_id = getDeviceId();
  let student_key = '';
  if (studentId) student_key = `student:${academyId || 'academy'}:${studentId}`;
  else if (email) student_key = `email:${email}`;
  else student_key = `device:${device_id}`;
  return {
    student_key,
    student_name: String(p.studentName || p.user?.full_name || p.user?.name || (studentId ? '학생' : '기기')),
    student_email: email,
    academy_id: academyId,
    academy_code: String(p.academyCode || ''),
    academy_name: String(p.academyName || ''),
    device_id,
    role: String(p.user?.role || (p.variant === 'preview' ? 'admin' : 'learner')),
  };
}

/** 내 배정을 찾을 후보 키 — 학생키 → 기기키 (관리자가 기기로 배정한 경우도 받는다) */
export function myKeys(identity) {
  const keys = [];
  if (identity?.student_key) keys.push(identity.student_key);
  const dev = `device:${identity?.device_id || getDeviceId()}`;
  if (!keys.includes(dev)) keys.push(dev);
  return keys;
}

export function isAdminIdentity(identity) {
  return identity?.role === 'hq' || identity?.role === 'admin' || identity?.role === 'director'
    || identity?.role === 'academy' || identity?.role === 'admin_preview';
}

export function keyForStudent(academyId, studentId) {
  return `student:${academyId || 'academy'}:${String(studentId || '')}`;
}

export function keyForDevice(deviceId) {
  return `device:${String(deviceId || '')}`;
}

/* ─────────────────────── 배정 정보 정규화 ─────────────────────── */

export function normalizeAssignment(raw, docId = '') {
  if (!raw) return null;
  const minutes = Number(raw.minutes);
  const hour = raw.student_hour !== undefined && raw.student_hour !== null ? Number(raw.student_hour) : NaN;
  const minute = Number(raw.student_minute);
  return {
    docId,
    student_key: String(raw.student_key || ''),
    student_name: String(raw.student_name || '학생'),
    student_email: String(raw.student_email || ''),
    device_id: String(raw.device_id || ''),
    academy_id: String(raw.academy_id || ''),
    academy_code: String(raw.academy_code || ''),
    academy_name: String(raw.academy_name || ''),
    enabled: raw.enabled !== false,
    period: PERIOD_IDS.includes(raw.period) ? raw.period : 'daily',
    minutes: MINUTE_OPTIONS.includes(minutes) ? minutes : DEFAULT_CALL_MINUTES,
    scenario: String(raw.scenario || 'intro'),
    hour: Number.isFinite(hour) && hour >= 0 && hour <= 23 ? hour : null,
    minute: Number.isFinite(minute) && minute >= 0 && minute <= 59 ? minute : null,
    student_time_at: Number(raw.student_time_at) || 0,
    assigned_at: Number(raw.assigned_at) || 0,
    assigned_by: String(raw.assigned_by || ''),
  };
}

/** 배정 정보를 이 기기의 예약 형식(scheduledCall)으로 바꾼다
 *  · 학생이 아직 시간을 고르지 않았으면 예약은 켜지 않고, 시간을 고른 뒤에만 울린다. */
export function assignmentToSchedule(assignment, base) {
  if (!assignment || !assignment.enabled) return null;
  const hasTime = assignment.hour !== null && assignment.hour !== undefined;
  return {
    ...(base || {}),
    enabled: !!hasTime,
    hour: hasTime ? assignment.hour : (base?.hour ?? 20),
    minute: hasTime ? (assignment.minute ?? 0) : (base?.minute ?? 0),
    repeat: 'custom',
    days: daysForPeriod(assignment.period),
    scenario: assignment.scenario || 'intro',
    route: base?.route || undefined,
  };
}

/* ─────────────────────── 로컬 저장(폴백) ─────────────────────── */

function readLocalMap() {
  try {
    const raw = localStorage.getItem(ASSIGN_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeLocalMap(map) {
  try {
    localStorage.setItem(ASSIGN_LOCAL_KEY, JSON.stringify(map));
  } catch (e) {
    /* noop */
  }
}

function saveLocalAssignment(assignment) {
  if (!assignment) return;
  const map = readLocalMap();
  map[safeKey(assignment.student_key)] = { ...assignment, saved_at: Date.now() };
  writeLocalMap(map);
}

function readLocalAssignment(keys) {
  if (!keys?.length) return null;
  const map = readLocalMap();
  for (const key of keys) {
    const row = map[safeKey(key)];
    if (row && row.enabled) return normalizeAssignment(row, `local:${safeKey(key)}`);
  }
  return null;
}

function db() {
  return isFirestore() ? getFbDb() : null;
}

function docToAssignment(d) {
  return normalizeAssignment({ ...(d.data() || {}), id: d.id }, d.id);
}

/* ─────────────────────── 학생: 내 배정 ─────────────────────── */

/** 내 배정 실시간 구독 — 원장님이 배정/변경하면 학생 화면이 바로 따라간다 */
export function subscribeMyAssignment(keys, onData) {
  let closed = false;
  let unsub = null;
  const list = (keys || []).filter(Boolean).slice(0, 10);
  (async () => {
    const conn = db();
    if (!conn || list.length === 0) {
      onData?.(readLocalAssignment(keys));
      return;
    }
    try {
      const q = query(collection(conn, ASSIGN_COLLECTION), where('student_key', 'in', list));
      unsub = onSnapshot(q, (snap) => {
        const all = (snap?.docs || []).map(docToAssignment).filter(Boolean);
        const mine = list.map((key) => all.find((a) => a.student_key === key && a.enabled)).find(Boolean) || null;
        if (mine) saveLocalAssignment(mine);
        onData?.(mine);
      }, () => onData?.(readLocalAssignment(keys)));
    } catch (e) {
      onData?.(readLocalAssignment(keys));
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/* ─────────────────────── 관리자: 배정 목록 ─────────────────────── */

function academyFilter(list, academyId) {
  if (!academyId) return list;
  return list.filter((a) => !a.academy_id || String(a.academy_id) === String(academyId));
}

export async function fetchAssignments({ academyId = '' } = {}) {
  const conn = db();
  if (!conn) {
    return academyFilter(
      Object.values(readLocalMap())
        .filter((r) => r && r.student_key)
        .map((r) => normalizeAssignment(r, `local:${safeKey(r.student_key)}`)),
      academyId,
    );
  }
  try {
    const snap = await getDocs(query(collection(conn, ASSIGN_COLLECTION), limit(500)));
    return academyFilter((snap?.docs || []).map(docToAssignment).filter(Boolean), academyId);
  } catch (e) {
    return [];
  }
}

export function subscribeAssignments({ academyId = '' } = {}, onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    const conn = db();
    if (!conn) {
      onData?.(await fetchAssignments({ academyId }));
      return;
    }
    try {
      unsub = onSnapshot(
        query(collection(conn, ASSIGN_COLLECTION), limit(500)),
        (snap) => onData?.(academyFilter((snap?.docs || []).map(docToAssignment).filter(Boolean), academyId)),
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/** 관리자: 학생 1명 배정 저장 */
export async function saveAssignment(row) {
  const data = {
    student_key: String(row.student_key || ''),
    student_name: String(row.student_name || '학생'),
    student_email: String(row.student_email || ''),
    device_id: String(row.device_id || ''),
    academy_id: String(row.academy_id || ''),
    academy_code: String(row.academy_code || ''),
    academy_name: String(row.academy_name || ''),
    enabled: row.enabled !== false,
    period: PERIOD_IDS.includes(row.period) ? row.period : 'daily',
    minutes: MINUTE_OPTIONS.includes(Number(row.minutes)) ? Number(row.minutes) : DEFAULT_CALL_MINUTES,
    scenario: String(row.scenario || 'intro'),
    assigned_at: Number(row.assigned_at) || Date.now(),
    assigned_by: String(row.assigned_by || 'admin'),
    timezone: timezoneName(),
  };
  const docId = safeKey(data.student_key);
  const saved = normalizeAssignment({ ...data }, docId);
  saveLocalAssignment(saved);
  const conn = db();
  if (!conn) return { ok: false, local: true, assignment: saved };
  try {
    await setDoc(doc(conn, ASSIGN_COLLECTION, docId), data, { merge: true });
    return { ok: true, assignment: saved };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', assignment: saved };
  }
}

/** 관리자: 배정 해제 */
export async function removeAssignment(row) {
  const docId = row?.docId && !String(row.docId).startsWith('local:')
    ? row.docId
    : safeKey(row?.student_key);
  const map = readLocalMap();
  delete map[safeKey(row?.student_key)];
  writeLocalMap(map);
  const conn = db();
  if (!conn) return { ok: false, local: true };
  try {
    await deleteDoc(doc(conn, ASSIGN_COLLECTION, docId));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'delete_failed' };
  }
}

/** 학생: 자기 통화 시간(시:분) 저장 */
export async function saveStudentTime(assignment, hour, minute, identity = {}) {
  const key = assignment?.student_key || identity.student_key || `device:${getDeviceId()}`;
  const h = Math.min(23, Math.max(0, Number(hour) || 0));
  const m = Math.min(59, Math.max(0, Number(minute) || 0));
  const patch = {
    student_key: key,
    student_name: assignment?.student_name || identity.student_name || '학생',
    student_email: assignment?.student_email || identity.student_email || '',
    device_id: assignment?.device_id || identity.device_id || getDeviceId(),
    academy_id: assignment?.academy_id || identity.academy_id || '',
    academy_code: assignment?.academy_code || identity.academy_code || '',
    academy_name: assignment?.academy_name || identity.academy_name || '',
    enabled: assignment?.enabled !== false,
    period: assignment?.period || 'daily',
    minutes: assignment?.minutes || DEFAULT_CALL_MINUTES,
    scenario: assignment?.scenario || 'intro',
    student_hour: h,
    student_minute: m,
    student_time_at: Date.now(),
    student_time_iso: new Date().toISOString(),
  };
  const docId = safeKey(key);
  const merged = normalizeAssignment({ ...(assignment || {}), ...patch }, docId);
  saveLocalAssignment(merged);
  const conn = db();
  if (!conn) return { ok: false, local: true, hour: h, minute: m, docId };
  try {
    await setDoc(doc(conn, ASSIGN_COLLECTION, docId), patch, { merge: true });
    return { ok: true, hour: h, minute: m, docId };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', hour: h, minute: m, docId };
  }
}

/* ─────────────────────── 기기 등록(관리자 배정 목록) ─────────────────────── */

const DEVICE_REG_KEY = 'playon_call_device_reg_v1';

/**
 * 이 기기를 원장님·본사 배정 목록에 올린다 — 학생이 튜터 화면을 열기만 해도
 * 「AI 전화 배정」에 '기기' 줄로 나타나 바로 배정할 수 있다.
 * 10분에 한 번만 서버에 쓴다(불필요한 쓰기 방지).
 */
export async function registerDevice(identity, force = false) {
  const stamp = `${identity?.device_id}|${identity?.student_key}|${identity?.student_name}`;
  try {
    const raw = localStorage.getItem(DEVICE_REG_KEY);
    const prev = raw ? JSON.parse(raw) : null;
    if (!force && prev && prev.stamp === stamp && Date.now() - Number(prev.at || 0) < 600000) {
      return { ok: true, skipped: true };
    }
  } catch (e) {
    /* noop */
  }
  const row = {
    device_id: identity?.device_id || getDeviceId(),
    student_key: String(identity?.student_key || ''),
    student_name: String(identity?.student_name || '기기'),
    student_email: String(identity?.student_email || ''),
    academy_id: String(identity?.academy_id || ''),
    academy_code: String(identity?.academy_code || ''),
    academy_name: String(identity?.academy_name || ''),
    role: String(identity?.role || 'learner'),
    timezone: timezoneName(),
    updated_at: Date.now(),
  };
  const conn = db();
  if (!conn) return { ok: false, local: true };
  try {
    await setDoc(doc(conn, DEVICE_COLLECTION, safeKey(row.device_id)), row, { merge: true });
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
  try {
    localStorage.setItem(DEVICE_REG_KEY, JSON.stringify({ stamp, at: Date.now() }));
  } catch (e) {
    /* noop */
  }
  return { ok: true };
}

/** 관리자: 학생 기기 목록 실시간 구독 */
export function subscribeDevices({ academyId = '' } = {}, onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    const conn = db();
    if (!conn) {
      onData?.([]);
      return;
    }
    try {
      unsub = onSnapshot(
        query(collection(conn, DEVICE_COLLECTION), limit(400)),
        (snap) => {
          const rows = (snap?.docs || []).map((d) => ({ id: d.id, ...(d.data() || {}) }));
          onData?.(academyId ? rows.filter((r) => !r.academy_id || String(r.academy_id) === String(academyId)) : rows);
        },
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/* ─────────────────────── 오늘 AI 사용량 · 학생별 월 통계 ─────────────────────── */

function pad2(n) {
  return String(n).padStart(2, '0');
}

/** 한국 시간 기준 YYYY-MM-DD (앱의 다른 통계와 같은 기준) */
export function dayKeyOf(date = new Date()) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function monthKeyOf(date = new Date()) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCFullYear()}-${pad2(kst.getUTCMonth() + 1)}`;
}

/** Gemini 대화 1턴·통화 1분 사용량 누적 (실패해도 대화는 계속된다 — 호출부에서 await 하지 않는다) */
export async function bumpAiUsage({ turns = 0, minutes = 0 } = {}) {
  if (!turns && !minutes) return { ok: false };
  const conn = db();
  if (!conn) return { ok: false, local: true };
  const data = { date: dayKeyOf(), timezone: timezoneName(), updated_at: Date.now() };
  if (turns) data.turns = increment(turns);
  if (minutes) data.minutes = increment(minutes);
  try {
    await setDoc(doc(conn, USAGE_COLLECTION, dayKeyOf()), data, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}

/** 학생별 이번 달 통화 횟수·통화 분 누적 */
export async function bumpCallStat({ studentKey, studentName, academyId = '', calls = 0, minutes = 0, turns = 0 } = {}) {
  if (!calls && !minutes && !turns) return { ok: false };
  const conn = db();
  if (!conn) return { ok: false, local: true };
  const key = studentKey || `device:${getDeviceId()}`;
  const month = monthKeyOf();
  const data = { month, student_key: key, updated_at: Date.now() };
  if (studentName) data.student_name = String(studentName);
  if (academyId) data.academy_id = String(academyId);
  if (calls) data.calls = increment(calls);
  if (minutes) data.minutes = increment(minutes);
  if (turns) data.turns = increment(turns);
  try {
    await setDoc(doc(conn, STAT_COLLECTION, `${safeKey(key)}:${month}`), data, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed' };
  }
}

/** 관리자: 오늘 사용량 실시간 구독 */
export function subscribeUsageToday(onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    const conn = db();
    if (!conn) {
      onData?.({ date: dayKeyOf(), turns: 0, minutes: 0 });
      return;
    }
    try {
      unsub = onSnapshot(
        doc(conn, USAGE_COLLECTION, dayKeyOf()),
        (snap) => onData?.({ date: dayKeyOf(), ...(snap?.data?.() || {}) }),
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/** 관리자: 이번 달 학생별 통계 실시간 구독 */
export function subscribeMonthlyStats({ academyId = '' } = {}, onData, onError) {
  let closed = false;
  let unsub = null;
  (async () => {
    const conn = db();
    if (!conn) {
      onData?.([]);
      return;
    }
    try {
      unsub = onSnapshot(
        query(collection(conn, STAT_COLLECTION), limit(500)),
        (snap) => {
          const month = monthKeyOf();
          const rows = (snap?.docs || [])
            .map((d) => ({ id: d.id, ...(d.data() || {}) }))
            .filter((r) => r.month === month)
            .filter((r) => !academyId || !r.academy_id || String(r.academy_id) === String(academyId));
          onData?.(rows);
        },
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsub?.(); } catch (e) { /* noop */ }
  };
}

/* ─────────────────────── 통화 리플레이(대본) ─────────────────────── */

const REPLAY_MAX_TURNS = 140;
const REPLAY_MAX_CHARS = 1400;
const REPLAY_MAX_BYTES = 700 * 1024;

function clip(text, max = REPLAY_MAX_CHARS) {
  const value = String(text || '');
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/**
 * 통화 대본 저장 — Firestore 1MB 문서 제한을 넘지 않게 자동 축약한다.
 * @param {object} payload { logId, identity, scenario, startedAt, endedAt, minutes }
 * @param {Array} turns [{ at, role: 'tutor'|'student'|'tip', en, ko, note }]
 */
export async function saveCallReplay(payload, turns) {
  const list = (Array.isArray(turns) ? turns : [])
    .filter((t) => t && (t.en || t.note || t.ko))
    .slice(0, REPLAY_MAX_TURNS)
    .map((t) => ({
      at: Math.max(0, Math.round(Number(t.at) || 0)),
      role: t.role === 'student' ? 'student' : t.role === 'tip' ? 'tip' : 'tutor',
      en: clip(t.en),
      ko: clip(t.ko, 400),
      note: clip(t.note, 400),
    }));

  const logId = payload?.logId || `r${Date.now()}`;
  const identity = payload?.identity || {};
  const base = {
    log_id: String(logId),
    device_id: String(identity.device_id || ''),
    student_key: String(identity.student_key || ''),
    student_name: String(identity.student_name || ''),
    student_email: String(identity.student_email || ''),
    academy_id: String(identity.academy_id || ''),
    academy_code: String(identity.academy_code || ''),
    academy_name: String(identity.academy_name || ''),
    scenario: String(payload?.scenario || 'intro'),
    started_at: Number(payload?.startedAt) || 0,
    ended_at: Number(payload?.endedAt) || Date.now(),
    minutes: Number(payload?.minutes) || 0,
    turns: list,
    turn_count: list.length,
    trimmed: false,
    timezone: timezoneName(),
    updated_at: Date.now(),
  };

  let body = { ...base, turns: list };
  if (JSON.stringify(body).length > REPLAY_MAX_BYTES) {
    body = { ...base, turns: list.slice(-60), trimmed: true };
  }
  if (JSON.stringify(body).length > REPLAY_MAX_BYTES) {
    body = {
      ...base,
      turns: list.slice(-30).map((t) => ({ ...t, en: clip(t.en, 300), ko: clip(t.ko, 160), note: clip(t.note, 160) })),
      trimmed: true,
    };
  }

  const conn = db();
  const docId = safeKey(logId);
  if (!conn) return { ok: false, local: true, docId };
  try {
    await setDoc(doc(conn, REPLAY_COLLECTION, docId), body);
    return { ok: true, docId, bytes: JSON.stringify(body).length };
  } catch (e) {
    return { ok: false, error: e?.code || e?.message || 'write_failed', docId };
  }
}

export async function fetchCallReplay(logId) {
  if (!logId) return null;
  const conn = db();
  if (!conn) return null;
  try {
    const snap = await getDoc(doc(conn, REPLAY_COLLECTION, safeKey(logId)));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return { ...data, id: snap.id, turns: Array.isArray(data.turns) ? data.turns : [] };
  } catch (e) {
    return null;
  }
}

/* ─────────────────────── 표시용 도우미 ─────────────────────── */

export function minutesToLabel(minutes) {
  return `${Number(minutes) || DEFAULT_CALL_MINUTES}분`;
}

export function hourMinuteText(hour, minute) {
  if (hour === null || hour === undefined || !Number.isFinite(Number(hour))) return '시간 미선택';
  return `${pad2(Number(hour))}:${pad2(Number(minute) || 0)}`;
}

export function usagePercent(turns, limit = DAILY_FREE_LIMIT) {
  if (!limit) return 0;
  return Math.min(999, Math.round((Number(turns || 0) / limit) * 100));
}
