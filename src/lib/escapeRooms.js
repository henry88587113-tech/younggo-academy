/**
 * escapeRooms.js — 미로 방탈출 방(방 코드) 저장소
 *
 * 🔥 Firebase 요금 폭탄 방지 설계 (성헌님 확정 사항)
 *  - 방 하나 = Firestore 문서 **1개**(EscapeRoom/{방코드}). 참가자 명단·진행도·탈출 기록을
 *    이 문서 안의 players 배열에 담는다. 30명이 들어와도 "읽기 1건"으로 전체 순위표가 나온다.
 *  - 실시간 소켓 대신 0.8~4초 폴링(1회 = 1 read). 매초 쓰지 않는다.
 *  - 쓰기는 **입장할 때 · 문이 열렸을 때 · 탈출했을 때 · 방장이 시작/닫을 때**만 발생한다.
 *  - 30명 한 판(약 6분) 기준: 읽기 약 5,000건 · 쓰기 약 350건 → 무료 한도(5만/2만) 안,
 *    넘겨도 Blaze에서 1판당 1원 미만이다.
 *  - 게임이 끝나면 방장이 방 문서를 지우고, 3시간 지난 방은 새 방을 만들 때 자동 정리한다.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '../api/firebase.js';
import { isFirestore } from '../api/firestoreDb.js';
import { reportUserBlock } from '@/lib/errorReporter';

export const ESCAPE_ROOM_COLLECTION = 'EscapeRoom';
export const ESCAPE_CODE_LENGTH = 6;
export const ESCAPE_MAX_PLAYERS = 30;
export const ESCAPE_START_DELAY_MS = 3000; // 3·2·1 — 3초 뒤 출발(예전 15초·4.5초 방도 3초로 맞춘다)
// 60초 넘게 신호(seen_ms)가 없는 참가자는 나간 것으로 본다.
//  · 탭을 그냥 닫으면 leaveEscapeRoom 이 안 불려 players 에 left:false 로 남는다(유령 참가자).
//  · 그 유령이 정원을 차지해 살아 있는 사람이 '방이 가득 찼어요'로 막히던 문제(2026-12-25 /escape 08:06 실측)를 막는다.
//  · 대기실 하트비트 20초 · 게임 중 위치 저장 15초 이내라 살아 있는 참가자는 절대 만료되지 않는다.
export const ESCAPE_PRESENCE_STALE_MS = 60 * 1000;

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // O/0, I/1 같은 헷갈리는 글자 제외
const PID_KEY = 'playon_escape_pid';
const TAB_PID_KEY = 'playon_escape_tab_pid';
const LOCAL_KEY = 'playon_escape_rooms_v1';

function canUseRemote() {
  return FIREBASE_ENABLED && isFirestore() && !!getFbDb();
}

function makePid() {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 초대 링크에 &newPlayer=1 을 붙였는가 — 같은 기기에서 두 번째 참가자로 시험할 때만 쓴다 */
function wantsNewPlayer() {
  try {
    return /[?&]newPlayer=1(&|$)/.test(`${window.location.search || ''}&${window.location.hash || ''}`);
  } catch (e) {
    return false;
  }
}

export function getEscapePid() {
  // 참가자 id 는 이 브라우저(기기)의 사람이다 → localStorage.
  // 같은 기기에서 1:1 을 시험하려면 링크에 &newPlayer=1 을 붙인다(그 탭만 새 참가자).
  try {
    if (wantsNewPlayer()) {
      const tabPid = sessionStorage.getItem(TAB_PID_KEY);
      if (tabPid) return tabPid;
      const pid = makePid();
      sessionStorage.setItem(TAB_PID_KEY, pid);
      return pid;
    }
    const saved = localStorage.getItem(PID_KEY)
      || sessionStorage.getItem(PID_KEY); // 예전 버전이 남긴 id 는 이어받는다
    if (saved) {
      localStorage.setItem(PID_KEY, saved);
      return saved;
    }
    const pid = makePid();
    localStorage.setItem(PID_KEY, pid);
    return pid;
  } catch (e) {
    return makePid();
  }
}

/* ── 내 진행도 로컬 백업 — 새로고침해도 내 자리·문·점수로 돌아온다.
 *  🔑 키 = 방코드 + 참가자 id. (예전에는 방코드만 써서 같은 기기에서 참가자를 바꾸면 앞사람 진행도가 섞였다) */
const PROGRESS_PREFIX = 'playon_escape_progress_v2:';

function progressKey(code, pid) {
  const clean = normalizeEscapeCode(code);
  if (!clean || !pid) return '';
  return `${PROGRESS_PREFIX}${clean}:${String(pid)}`;
}

export function saveEscapeProgress(code, pid, data) {
  const key = progressKey(code, pid);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify({
      pid: String(pid),
      name: String(data?.name || '').slice(0, 16),
      px: Number(data.px) || 0,
      py: Number(data.py) || 0,
      open: Array.isArray(data.open) ? data.open : [],
      doors: Number(data.doors) || 0,
      correct: Number(data.correct) || 0,
      wrong: Number(data.wrong) || 0,
      escaped_ms: Number(data.escaped_ms) > 0 ? Number(data.escaped_ms) : null,
      at: Date.now(),
    }));
  } catch (e) { /* 저장소를 못 써도 게임은 그대로 된다 */ }
}

export function loadEscapeProgress(code, pid) {
  const key = progressKey(code, pid);
  if (!key) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && saved.pid && String(saved.pid) !== String(pid)) return null;
    return saved;
  } catch (e) {
    return null;
  }
}

export function clearEscapeProgress(code, pid) {
  const key = progressKey(code, pid);
  if (!key) return;
  try { localStorage.removeItem(key); } catch (e) { /* noop */ }
}

/* ── 혼자 연습(방 없이) 한 판 저장 — 새로고침(F5)해도 코스·자리·열린 문·점수가 그대로 돌아온다.
 *  🔑 방 코드가 없으니 '혼자 판' 하나만 남긴다. (뮤즈 검수 FAIL: 혼자 연습 중 F5 하면 로비로 팅기고
 *     난이도가 초기화됨 — 방 모드처럼 이어하기) */
const SOLO_KEY = 'playon_escape_solo_v1';
const SOLO_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function saveSoloEscape(data) {
  try {
    localStorage.setItem(SOLO_KEY, JSON.stringify({
      course: String(data?.course || ''),
      seed: Number(data?.seed) || 0,
      start_ms: Number(data?.start_ms) || Date.now(),
      // 실제로 미로를 뛴 시간(누적) — 자리 비운 시간은 빼고 저장한다.
      elapsed_ms: Math.max(0, Math.round(Number(data?.elapsed_ms) || 0)),
      px: Number(data?.px) || 0,
      py: Number(data?.py) || 0,
      open: Array.isArray(data?.open) ? data.open : [],
      doors: Number(data?.doors) || 0,
      correct: Number(data?.correct) || 0,
      wrong: Number(data?.wrong) || 0,
      escaped_ms: Number(data?.escaped_ms) > 0 ? Number(data.escaped_ms) : null,
      // 이번 판 응답 기록(오답지) — F5 로 이어하기 해도 결과 화면 오답지가 비지 않게
      answers: Array.isArray(data?.answers) ? data.answers.slice(-160) : [],
      at: Date.now(),
    }));
  } catch (e) { /* 저장소를 못 써도 게임은 그대로 된다 */ }
}

export function loadSoloEscape() {
  try {
    const saved = JSON.parse(localStorage.getItem(SOLO_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return null;
    if (!saved.course || !Number(saved.seed)) return null;
    if (Number(saved.at) && Date.now() - Number(saved.at) > SOLO_MAX_AGE_MS) {
      localStorage.removeItem(SOLO_KEY);
      return null;
    }
    return saved;
  } catch (e) {
    return null;
  }
}

export function clearSoloEscape() {
  try { localStorage.removeItem(SOLO_KEY); } catch (e) { /* noop */ }
}

export function makeEscapeCode() {
  let out = '';
  for (let i = 0; i < ESCAPE_CODE_LENGTH; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export function normalizeEscapeCode(input) {
  return String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ESCAPE_CODE_LENGTH);
}

/** 진행도·하트비트가 끊긴 참가자인가 — 탭을 닫고 나간 사람(유령)으로 본다. */
export function isEscapePlayerStale(p, now = Date.now()) {
  if (!p || p.left) return true;
  // 데모(로컬) 모드에는 하트비트가 없으니 만료시키지 않는다 — 60초 뒤 방이 스스로 비면 안 된다
  if (!canUseRemote()) return false;
  const seen = Number(p.seen_ms) || Number(p.joined_ms) || 0;
  if (!seen) return false;
  return now - seen > ESCAPE_PRESENCE_STALE_MS;
}

/** 지금 방 안에 실제로 있는 참가자만 */
export function activeEscapePlayers(players, now = Date.now()) {
  return (players || []).filter((p) => !isEscapePlayerStale(p, now));
}

/* ---------------- 공통 형식 ---------------- */

function toMs(value) {
  if (!value) return null;
  if (typeof value === 'number') return value;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeRoom(raw) {
  if (!raw) return null;
  const players = Array.isArray(raw.players) ? raw.players.map((p) => ({ ...p })) : [];
  return {
    ...raw,
    id: raw.id || raw.code,
    players,
    start_ms: toMs(raw.start_at) ?? raw.start_ms ?? raw.start_ms_pending ?? null,
    // 예전 방(15초·4.5초)도 지금 규칙(3초)으로 — 긴 카운트다운 동안 이동이 막히지 않게 한다.
    start_delay_ms: Math.min(ESCAPE_START_DELAY_MS, Number(raw.start_delay_ms) || ESCAPE_START_DELAY_MS),
    created_ms: raw.created_ms ?? toMs(raw.created_at) ?? null,
    total: raw.total ?? raw.door_total ?? 0,
  };
}

function newRoomPayload({ code, course, capacity, mode, hostName, pid, doorTotal, seed, nickname, hostPlays = true, setId = '' }) {
  const now = Date.now();
  return {
    code,
    course,
    mode,
    capacity,
    seed,
    total: doorTotal,
    status: 'waiting',
    host_pid: pid,
    host_name: hostName || nickname,
    host_plays: !!hostPlays,
    // 학원이 올린 문제 세트로 방을 열었으면 그 id 를 함께 적는다 — 들어오는 사람도 같은 문제로 달린다.
    set_id: setId || '',
    watch_pid: '',
    start_at: null,
    start_ms: null,
    start_ms_pending: null,
    start_delay_ms: ESCAPE_START_DELAY_MS,
    created_ms: now,
    closed_ms: null,
    players: hostPlays
      ? [
          {
            pid,
            name: nickname || hostName || '방장',
            doors: 0,
            wrong: 0,
            correct: 0,
            score: 0,
            escaped_ms: null,
            joined_ms: now,
            seen_ms: now,
            left: false,
            px: 0,
            py: 0,
            open: [],
          },
        ]
      : [],
  };
}

/* ---------------- Firestore 구현 ---------------- */

async function fsRead(code) {
  const snap = await getDoc(doc(getFbDb(), ESCAPE_ROOM_COLLECTION, code));
  if (!snap.exists()) return null;
  return normalizeRoom({ ...snap.data(), id: snap.id });
}

/**
 * 서버 시각 - 이 기기 시계 차이(ms) 측정.
 *
 * 모두 같은 출발 시각에 서야 하므로(3·2·1 동시 출발) 서버 Timestamp 와 내 시계를 한 번 맞춰 둔다.
 * 쓰기 한 번 + 읽기 한 번(왕복 지연의 절반을 보정) → 참가자당 1회만 측정한다.
 */
export async function probeEscapeClock(code) {
  if (!canUseRemote()) return 0;
  const ref = doc(getFbDb(), ESCAPE_ROOM_COLLECTION, normalizeEscapeCode(code));
  let best = null; // 가장 왕복이 짧았던 표본 = 가장 정확한 시계 차이
  for (let i = 0; i < 3; i += 1) {
    try {
      const t0 = Date.now();
      await updateDoc(ref, { probe_c: Date.now(), probe_s: serverTimestamp() });
      const t1 = Date.now();
      const snap = await getDoc(ref);
      const data = snap.data() || {};
      const serverMs = toMs(data.probe_s);
      if (!serverMs) continue;
      const rtt = t1 - t0;
      const skew = serverMs - (t0 + rtt / 2);
      if (!best || rtt < best.rtt) best = { rtt, skew };
    } catch (e) { /* 표본 실패는 건너뛴다 */ }
  }
  if (!best) return 0;
  return Math.max(-3000, Math.min(3000, best.skew));
}

export async function createEscapeRoom({ course, capacity, mode = 'class', nickname, doorTotal, seed, hostPlays = true, setId = '' }) {
  const pid = getEscapePid();
  const cap = Math.max(2, Math.min(ESCAPE_MAX_PLAYERS, Number(capacity) || 2));
  if (!canUseRemote()) return localCreate({ course, capacity: cap, mode, nickname, doorTotal, seed, pid, hostPlays, setId });

  const db = getFbDb();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeEscapeCode();
    const ref = doc(db, ESCAPE_ROOM_COLLECTION, code);
    const exists = await getDoc(ref);
    if (exists.exists()) continue;
    const payload = newRoomPayload({
      code, course, capacity: cap, mode, hostName: nickname, pid, doorTotal, seed, nickname, hostPlays, setId,
    });
    try {
      await setDoc(ref, { ...payload, created_at: serverTimestamp() });
    } catch (e) {
      reportUserBlock({ site: 'playon', action: 'room_create', code: e?.code || 'room-create-failed', message: e?.message || '방탈출 방을 만들지 못했어요.' });
      throw e;
    }
    const skewMs = await probeEscapeClock(code);
    return { ...normalizeRoom({ ...payload, id: code, created_at: Date.now() }), skewMs };
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function getEscapeRoom(code) {
  const clean = normalizeEscapeCode(code);
  if (!clean) return null;
  if (!canUseRemote()) return localRead(clean);
  return fsRead(clean);
}

/**
 * 대기실 입장. 같은 브라우저(pid)로 다시 들어오면 중복 추가하지 않는다.
 * 시계 오차(skew)를 함께 재서 3·2·1 카운트다운이 모두 같은 순간에 시작되게 한다.
 */
export async function joinEscapeRoom(code, nickname) {
  const clean = normalizeEscapeCode(code);
  const pid = getEscapePid();
  const name = String(nickname || '').trim().slice(0, 12) || '학생';
  if (!canUseRemote()) return localJoin(clean, name, pid);

  const db = getFbDb();
  const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
  let result = null;
  try {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      result = { error: 'not_found' };
      return;
    }
    const room = normalizeRoom({ ...snap.data(), id: snap.id });
    const players = room.players || [];
    const mine = players.find((p) => p.pid === pid);
    if (room.status !== 'waiting') {
      // 게임 중 새로고침 — 내가 이미 참가자이거나 방장이면 재입장을 허용하고 진행도를 이어 간다.
      if (!mine && room.host_pid !== pid) {
        result = { error: 'already_started' };
        return;
      }
      let nextPlayers = players;
      if (mine && mine.left) {
        nextPlayers = players.map((p) => (p.pid === pid ? { ...p, left: false } : p));
        tx.update(ref, { players: nextPlayers });
      }
      result = { room: { ...room, players: nextPlayers }, skewMs: 0, rejoined: true };
      return;
    }
    // 탭을 닫고 나간 사람(신호 끊김)은 나간 것으로 치고, 정원은 '살아 있는 참가자'로만 센다.
    const now = Date.now();
    const cleaned = players.map((p) => ((!p.left && isEscapePlayerStale(p, now)) ? { ...p, left: true } : p));
    const active = cleaned.filter((p) => !p.left);
    const existing = active.find((p) => p.pid === pid);
    if (existing) {
      // 같은 브라우저로 다시 들어옴 — 내 자리 신호만 새로 찍는다
      const touched = cleaned.map((p) => (p.pid === pid ? { ...p, seen_ms: now } : p));
      tx.update(ref, { players: touched });
      result = { room: { ...room, players: touched }, skewMs: 0 };
      return;
    }
    const cap = room.capacity || 2;
    if (active.length >= cap) {
      result = { error: 'full', capacity: cap, active: active.length };
      return;
    }
    // 앱 전환·새로고침 뒤 같은 사람(pid)이 돌아오면 예전 내 자리를 되살린다 — 자리 두 개를 차지하지 않게
    const revive = cleaned.some((p) => p.pid === pid && p.left);
    const nextPlayers = revive
      ? cleaned.map((p) => (p.pid === pid ? { ...p, left: false, seen_ms: now } : p))
      : [
          ...cleaned,
          {
            pid, name, doors: 0, wrong: 0, correct: 0, score: 0, escaped_ms: null,
            joined_ms: now, seen_ms: now, left: false, px: 0, py: 0, open: [],
          },
        ];
    tx.update(ref, { players: nextPlayers });
    result = { room: { ...room, players: nextPlayers }, skewMs: 0 };
  });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'room_join', code: e?.code || 'join-failed', message: e?.message || '방탈출 방 입장 실패' });
    throw e;
  }
  if (result?.error) {
    reportUserBlock({
      site: 'playon', action: 'room_join',
      code: result.error === 'not_found' ? 'not-found' : result.error === 'full' ? 'room-full' : result.error === 'already_started' ? 'already-started' : String(result.error),
      message: '방탈출 입장 실패 (' + result.error + ')',
    });
    return result;
  }

  const skewMs = await probeEscapeClock(clean);
  // rejoined 를 여기서 잃으면 게임 중 새로고침이 로비로 튕긴다 — 반드시 함께 돌려준다.
  return { room: result.room, skewMs, rejoined: !!result.rejoined };
}

/**
 * 대기실 하트비트 — 아직 방에 있다는 신호(seen_ms)만 갱신한다.
 *  · 20초마다 1회 쓰기. 끊기면(탭 닫힘) 60초 뒤 유령 참가자로 정리된다.
 */
export async function touchEscapePresence(code, pid) {
  const clean = normalizeEscapeCode(code);
  if (!clean || !pid) return false;
  if (!canUseRemote()) return true;
  try {
    const db = getFbDb();
    const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      if (room.status !== 'waiting') return;
      const now = Date.now();
      let changed = false;
      const players = (room.players || []).map((p) => {
        if (p.pid === pid && !p.left) { changed = true; return { ...p, seen_ms: now }; }
        return p;
      });
      if (changed) tx.update(ref, { players });
    });
  } catch (e) { /* 신호 갱신 실패는 무시 — 다음 주기에 다시 시도한다 */ }
  return true;
}

export async function startEscapeRoom(code) {
  const clean = normalizeEscapeCode(code);
  // 혼자서는 시작하지 않는다 — 최소 2명이 모여야 한다(뮤즈 검수 FAIL: 1/2인 방에서 '시작하기 (1명)'으로 혼자 시작).
  const snapshot = canUseRemote() ? await getEscapeRoom(clean).catch(() => null) : localRead(clean);
  const activeCount = activeEscapePlayers(snapshot?.players || []).length;
  if (activeCount < 2) return false;
  if (!canUseRemote()) return localStart(clean);
  const db = getFbDb();
  const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
  try {
    await updateDoc(ref, {
      status: 'playing',
      start_at: serverTimestamp(),
      // 서버 시각이 아직 안 내려온 화면이 읽어도 카운트다운이 바로 뜨도록 보조값을 함께 남긴다.
      start_ms_pending: Date.now(),
      start_delay_ms: ESCAPE_START_DELAY_MS,
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'game_start', code: e?.code || 'start-failed', message: e?.message || '방탈출 시작 저장 실패' });
    throw e;
  }
  return true;
}

/** 문이 열렸을 때·탈출했을 때·위치 스냅샷 — 한 번의 쓰기로 진행도/점수/위치를 함께 저장 */
export async function updateEscapeProgress(code, pid, patch) {
  const clean = normalizeEscapeCode(code);
  if (!canUseRemote()) return localPatchPlayer(clean, pid, patch);
  const db = getFbDb();
  const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
  const now = Date.now();
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch, seen_ms: now } : p));
      tx.update(ref, { players });
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'score_save', code: e?.code || 'progress-save-failed', message: e?.message || '방탈출 진행·점수 저장 실패' });
    throw e;
  }
  return true;
}

/** 탈출 완료 — 탈출 시간(ms)과 점수를 남긴다 */
export async function finishEscapePlayer(code, pid, patch) {
  const clean = normalizeEscapeCode(code);
  if (!canUseRemote()) return localPatchPlayer(clean, pid, { ...patch, finished: true });
  const db = getFbDb();
  const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
  const now = Date.now();
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch, seen_ms: now } : p));
      tx.update(ref, { players });
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'score_save', code: e?.code || 'finish-save-failed', message: e?.message || '방탈출 탈출 결과 저장 실패' });
    throw e;
  }
  return true;
}

/** 관전 대상 지정 (선생님 중계화면) — 1회 쓰기로 그 학생만 1초 간격 위치 동기화 */
export async function setEscapeWatch(code, pid) {
  const clean = normalizeEscapeCode(code);
  if (!canUseRemote()) {
    localWrite(clean, { watch_pid: pid || '' });
    return true;
  }
  try {
    await updateDoc(doc(getFbDb(), ESCAPE_ROOM_COLLECTION, clean), { watch_pid: pid || '' });
  } catch (e) { /* 관전 대상 저장 실패는 무시 (3초 스냅샷으로 계속 보임) */ }
  return true;
}

export async function leaveEscapeRoom(code, pid) {
  const clean = normalizeEscapeCode(code);
  if (!canUseRemote()) return localPatchPlayer(clean, pid, { left: true });
  const db = getFbDb();
  const ref = doc(db, ESCAPE_ROOM_COLLECTION, clean);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      const rest = (room.players || []).filter((p) => p.pid !== pid && !p.left);
      // 나까지 포함해 남는 사람이 없으면 방 문서를 지운다 (빈 방 정리)
      if (!rest.length) {
        tx.delete(ref);
        return;
      }
      if (room.status === 'waiting') {
        tx.update(ref, { players: (room.players || []).filter((p) => p.pid !== pid) });
      } else {
        const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, left: true } : p));
        // 방장이 나가면 가장 먼저 들어온 남은 사람에게 방장 자리를 넘긴다
        const patch = room.host_pid === pid
          ? { players, host_pid: rest.sort((a, b) => (a.joined_ms || 0) - (b.joined_ms || 0))[0]?.pid || '' }
          : { players };
        tx.update(ref, patch);
      }
    });
  } catch (e) { /* 나가기 실패는 무시 */ }
  return true;
}

export async function closeEscapeRoom(code) {
  const clean = normalizeEscapeCode(code);
  if (!canUseRemote()) return localClose(clean);
  try {
    await deleteDoc(doc(getFbDb(), ESCAPE_ROOM_COLLECTION, clean));
  } catch (e) { /* 이미 지워졌으면 무시 */ }
  return true;
}

/** 3시간 지난 방 정리 — 새 방을 만들 때 최대 5건만 확인 (읽기 5건) */
export async function purgeStaleEscapeRooms() {
  if (!canUseRemote()) return 0;
  try {
    const db = getFbDb();
    const q = query(
      collection(db, ESCAPE_ROOM_COLLECTION),
      where('created_ms', '<', Date.now() - 3 * 60 * 60 * 1000),
      limit(5)
    );
    const snap = await getDocs(q);
    let removed = 0;
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
      removed += 1;
    }
    return removed;
  } catch (e) {
    return 0;
  }
}

/* ---------------- 로컬(데모/오프라인) 구현 ---------------- */
/*  Firebase 연결이 없을 때도 같은 브라우저 탭에서는 방을 열어 흐름을 볼 수 있게 한다. */

function readLocalRooms() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}

function writeLocalRooms(rooms) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rooms));
  } catch (e) { /* 저장 실패 무시 */ }
}

function localCreate({ course, capacity, mode, nickname, doorTotal, seed, pid, hostPlays, setId }) {
  const rooms = readLocalRooms();
  let code = makeEscapeCode();
  while (rooms[code]) code = makeEscapeCode();
  const payload = newRoomPayload({
    code, course, capacity, mode, hostName: nickname, pid, doorTotal, seed, nickname, hostPlays, setId,
  });
  rooms[code] = { ...payload, created_at: Date.now() };
  writeLocalRooms(rooms);
  return normalizeRoom({ ...rooms[code], id: code });
}

function localRead(code) {
  const rooms = readLocalRooms();
  return rooms[code] ? normalizeRoom({ ...rooms[code], id: code }) : null;
}

function localWrite(code, patch) {
  const rooms = readLocalRooms();
  if (!rooms[code]) return null;
  rooms[code] = { ...rooms[code], ...patch };
  writeLocalRooms(rooms);
  return normalizeRoom({ ...rooms[code], id: code });
}

function localJoin(code, name, pid) {
  const room = localRead(code);
  if (!room) return { error: 'not_found' };
  const players = room.players || [];
  if (room.status !== 'waiting') {
    // 게임 중 새로고침 — 내가 이미 참가자이거나 방장이면 그대로 이어 간다.
    const mine = players.find((p) => p.pid === pid);
    if (!mine && room.host_pid !== pid) return { error: 'already_started' };
    return { room, skewMs: 0, rejoined: true };
  }
  if (players.some((p) => p.pid === pid && !p.left)) return { room, skewMs: 0 };
  if (players.filter((p) => !p.left).length >= (room.capacity || 2)) return { error: 'full' };
  const next = [...players, { pid, name, doors: 0, wrong: 0, escaped_ms: null, joined_ms: Date.now(), left: false }];
  const updated = localWrite(code, { players: next });
  return { room: updated, skewMs: 0 };
}

function localStart(code) {
  const room = localRead(code);
  if (!room) return false;
  localWrite(code, { status: 'playing', start_ms: Date.now(), start_ms_pending: Date.now(), start_delay_ms: ESCAPE_START_DELAY_MS });
  return true;
}

function localPatchPlayer(code, pid, patch) {
  const room = localRead(code);
  if (!room) return false;
  const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch } : p));
  localWrite(code, { players });
  return true;
}

function localClose(code) {
  const rooms = readLocalRooms();
  delete rooms[code];
  writeLocalRooms(rooms);
  return true;
}
