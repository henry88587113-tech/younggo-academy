/**
 * callTelemetry.js — 「예약 전화」 설정·발신 기록을 플레이온 Firestore 에 남기는 계층.
 *
 *  · Firestore 규칙(firestore.rules)은 새 컬렉션도 `signedIn()` 이면 읽기·쓰기를 허용한다.
 *    앱은 부팅 때 익명 세션(initDataStore → signInAnonymously)을 만들므로 별도 배포 없이 동작한다.
 *      ai_call_schedules/{deviceId}   학생 기기의 예약 설정 1건 (원장님 현황판 원본)
 *      ai_call_logs/{시각-난수}        전화 이벤트 1건 (벨 울림·수락·완료·거절·부재중)
 *  · 쿼터·네트워크 오류가 나도 앱은 멈추지 않는다. 모든 기록은 먼저 localStorage 에 남기고,
 *    서버 저장이 실패해도 조용히 넘어간다(관리자 화면은 서버 + 이 브라우저 기록을 함께 보여 준다).
 */
import {
  collection, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc,
} from 'firebase/firestore';
import { getFbDb } from '@/api/firebase';
import { isFirestore } from '@/api/firestoreDb';

export const SCHEDULE_COLLECTION = 'ai_call_schedules';
export const LOG_COLLECTION = 'ai_call_logs';

const DEVICE_KEY = 'playon_call_device_id';
const LOCAL_LOG_KEY = 'playon_call_events_v1';
const LOCAL_LOG_LIMIT = 60;

/* ────────────────────────────── 기기 · 시간 ────────────────────────────── */

export function getDeviceId() {
  try {
    const saved = localStorage.getItem(DEVICE_KEY);
    if (saved) return saved;
    const id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch (e) {
    return 'd-anonymous';
  }
}

export function timezoneName() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch (e) {
    return '';
  }
}

export function safeKey(key) {
  return String(key || 'unknown').replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 180);
}

/* ────────────────────────────── 로컬 기록(항상) ────────────────────────────── */

export function readLocalEvents() {
  try {
    const raw = localStorage.getItem(LOCAL_LOG_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function appendLocalEvent(event) {
  try {
    const list = readLocalEvents();
    list.unshift(event);
    localStorage.setItem(LOCAL_LOG_KEY, JSON.stringify(list.slice(0, LOCAL_LOG_LIMIT)));
  } catch (e) {
    /* noop */
  }
}

/* ────────────────────────────── 이벤트 기록 ────────────────────────────── */

/**
 * 전화 이벤트 1건 기록.
 * @param {'scheduled'|'test_requested'|'ringing'|'answered'|'completed'|'declined'|'missed'} event
 * @param {object} p { identity, scenario, test, detail, durationMs, logId }
 */
export async function logCallEvent(event, p = {}) {
  const at = Date.now();
  const id = `${at}-${Math.random().toString(36).slice(2, 8)}`;
  const identity = p.identity || {};
  const row = {
    id,
    at,
    event: String(event || 'event'),
    scenario: String(p.scenario || 'intro'),
    test: !!p.test,
    detail: String(p.detail || '').slice(0, 400),
    duration_ms: Number(p.durationMs) || 0,
    device_id: identity.device_id || getDeviceId(),
    student_key: String(identity.student_key || ''),
    student_name: String(identity.student_name || '학생'),
    student_email: String(identity.student_email || ''),
    academy_id: String(identity.academy_id || ''),
    academy_code: String(identity.academy_code || ''),
    academy_name: String(identity.academy_name || ''),
    timezone: timezoneName(),
  };
  appendLocalEvent(row);
  if (!isFirestore()) return { ok: false, local: true, id };
  try {
    const db = getFbDb();
    if (!db) return { ok: false, local: true, id };
    await setDoc(doc(db, LOG_COLLECTION, safeKey(id)), row, { merge: true });
    return { ok: true, id };
  } catch (e) {
    return { ok: false, local: true, id, error: e?.code || e?.message || 'write_failed' };
  }
}

/** 이 기기의 예약 설정을 서버(관리자 현황판)에도 남긴다 */
export async function pushScheduleToCloud(schedule, identity = {}) {
  if (!schedule) return { ok: false };
  const device_id = identity.device_id || getDeviceId();
  const row = {
    device_id,
    student_key: String(identity.student_key || ''),
    student_name: String(identity.student_name || '학생'),
    student_email: String(identity.student_email || ''),
    academy_id: String(identity.academy_id || ''),
    academy_code: String(identity.academy_code || ''),
    academy_name: String(identity.academy_name || ''),
    enabled: !!schedule.enabled,
    hour: Number(schedule.hour) || 0,
    minute: Number(schedule.minute) || 0,
    repeat: String(schedule.repeat || 'daily'),
    days: Array.isArray(schedule.days) ? schedule.days : [],
    scenario: String(schedule.scenario || 'intro'),
    route: String(schedule.route || ''),
    updated_at: Date.now(),
    timezone: timezoneName(),
  };
  if (!isFirestore()) return { ok: false, local: true };
  try {
    const db = getFbDb();
    if (!db) return { ok: false, local: true };
    await setDoc(doc(db, SCHEDULE_COLLECTION, safeKey(device_id)), row, { merge: true });
    return { ok: true };
  } catch (e) {
    return { ok: false, local: true, error: e?.code || e?.message || 'write_failed' };
  }
}

/* ────────────────────────────── 관리자 현황 ────────────────────────────── */

export async function fetchCallOverview() {
  if (!isFirestore()) return { schedules: [], logs: readLocalEvents(), partial: true };
  const db = getFbDb();
  if (!db) return { schedules: [], logs: readLocalEvents(), partial: true };
  const [sSnap, lSnap] = await Promise.all([
    getDocs(query(collection(db, SCHEDULE_COLLECTION), limit(300))),
    getDocs(query(collection(db, LOG_COLLECTION), orderBy('at', 'desc'), limit(120))),
  ]);
  return {
    schedules: sSnap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })),
    logs: lSnap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })),
    partial: false,
  };
}

/**
 * 예약·이벤트 실시간 구독 — 두 컬렉션을 각각 onSnapshot 으로 받아 합쳐 준다.
 * 실패하면 onError 로 알리고, 화면은 20초 폴링/로컬 기록으로 넘어간다.
 */
export function subscribeCallOverview(onData, onError) {
  let closed = false;
  let unsubS = null;
  let unsubL = null;
  const state = { schedules: [], logs: [], gotS: false, gotL: false };
  const emit = (partial) => {
    if (closed) return;
    onData?.({
      schedules: state.schedules,
      logs: state.logs,
      partial: !!partial,
    });
  };
  (async () => {
    const db = isFirestore() ? getFbDb() : null;
    if (!db) {
      onData?.({ schedules: [], logs: readLocalEvents(), partial: true });
      return;
    }
    try {
      unsubS = onSnapshot(
        query(collection(db, SCHEDULE_COLLECTION), limit(300)),
        (snap) => {
          state.schedules = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
          state.gotS = true;
          emit(!state.gotL);
        },
        (err) => onError?.(err),
      );
      unsubL = onSnapshot(
        query(collection(db, LOG_COLLECTION), orderBy('at', 'desc'), limit(120)),
        (snap) => {
          state.logs = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
          state.gotL = true;
          emit(!state.gotS);
        },
        (err) => onError?.(err),
      );
    } catch (e) {
      onError?.(e);
    }
  })();
  return () => {
    closed = true;
    try { unsubS?.(); } catch (e) { /* noop */ }
    try { unsubL?.(); } catch (e) { /* noop */ }
  };
}

export const STATUS_META = {
  scheduled: { label: '예약 저장', color: 'blue' },
  test_requested: { label: '테스트 요청', color: 'amber' },
  ringing: { label: '벨 울림', color: 'green' },
  answered: { label: '통화 연결', color: 'green' },
  completed: { label: '통화 완료', color: 'blue' },
  declined: { label: '거절', color: 'red' },
  missed: { label: '부재중', color: 'red' },
};

/** 기기별로 예약 + 마지막 이벤트를 묶어 표 한 줄씩 만든다 */
export function buildOverviewRows(schedules = [], logs = []) {
  const byDevice = new Map();
  (schedules || []).forEach((s) => {
    if (!s?.device_id) return;
    byDevice.set(s.device_id, {
      device_id: s.device_id,
      schedule: s,
      last: null,
      student_name: s.student_name || '',
      academy_code: s.academy_code || '',
    });
  });
  (logs || []).forEach((l) => {
    if (!l?.device_id) return;
    const row = byDevice.get(l.device_id) || { device_id: l.device_id, schedule: null, last: null };
    if (!row.last || Number(l.at) > Number(row.last.at)) row.last = l;
    if (!row.student_name) row.student_name = l.student_name || '';
    if (!row.academy_code) row.academy_code = l.academy_code || '';
    byDevice.set(l.device_id, row);
  });
  return [...byDevice.values()].sort((a, b) => {
    const t = (r) => Number(r.last?.at) || Number(r.schedule?.updated_at) || 0;
    return t(b) - t(a);
  });
}
