/**
 * classBattle.js — 수업 대결방(방 코드) 저장소 + 학원별 격리
 *
 * 성헌님 확정(2026-12-17)
 *  · 원장·강사가 원장 화면에서 오늘 배운 단원을 고르고 버튼 한 번 → 방이 열리고,
 *    학생 입장 링크·QR 과 Zoom 공유용 16:9 중계화면 링크가 함께 나온다.
 *  · 방·학생·문제는 **학원별로 격리**한다. 방 문서에 academy_id 를 적고, 원장 화면의 방 목록은
 *    내 학원 것만 조회한다. 다른 학원 방 코드를 몰래 넣어도 그 학원 소속이 아니면 열리지 않는다.
 *  · 학생은 로그인 없이 이름만 넣고 들어온다(카훗 방식) — 점수는 방 문서에 쌓이고,
 *    끝나면 학생 기기가 자기 학습 이력(KoreanStudyLog)에 'battle' 기록을 남긴다.
 *
 * 🔥 Firebase 요금 폭탄 방지
 *  · 방 하나 = 문서 1개(ClassBattleRoom/{방코드}). 문제 10개·학생 30명이 모두 이 안에 들어간다.
 *  · 실시간 소켓 대신 1.2초 폴링(1회 = 읽기 1건). 매초 쓰지 않는다.
 *  · 쓰기는 **입장·문제 제출·완주·시작/종료** 때만. 30명 한 판(6분) ≈ 읽기 9,000건 · 쓰기 350건.
 *  · 끝난 방은 원장이 [방 닫기]로 지우고, 3시간 지난 방은 새 방을 만들 때 5건씩 자동 정리한다.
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
import { normalizeFlag, flagCode } from './battleFlags.js';
import { reportUserBlock } from '@/lib/errorReporter';

export const CLASS_BATTLE_COLLECTION = 'ClassBattleRoom';
export const CLASS_BATTLE_CODE_LENGTH = 6;
export const CLASS_BATTLE_MAX_PLAYERS = 40;
export const CLASS_BATTLE_POLL_MS = 1200;
export const CLASS_BATTLE_SCORE_PER_ANSWER = 100;

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PID_KEY = 'playon_battle_pid';
const LOCAL_KEY = 'playon_class_battle_rooms_v1';

function canUseRemote() {
  return FIREBASE_ENABLED && isFirestore() && !!getFbDb();
}

function makePid() {
  return `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** 이 브라우저(기기)의 참가자 id — 학생 이름은 매번 다시 넣을 수 있다 */
export function getBattlePid() {
  try {
    const saved = localStorage.getItem(PID_KEY);
    if (saved) return saved;
    const pid = makePid();
    localStorage.setItem(PID_KEY, pid);
    return pid;
  } catch (e) {
    return makePid();
  }
}

export function makeBattleCode() {
  let out = '';
  for (let i = 0; i < CLASS_BATTLE_CODE_LENGTH; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export function normalizeBattleCode(input) {
  return String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CLASS_BATTLE_CODE_LENGTH);
}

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
  return {
    ...raw,
    id: raw.id || raw.code,
    code: raw.code || raw.id,
    players: Array.isArray(raw.players) ? raw.players.map((p) => ({ ...p })) : [],
    questions: Array.isArray(raw.questions) ? raw.questions : [],
    created_ms: raw.created_ms ?? toMs(raw.created_at) ?? null,
    started_ms: raw.started_ms ?? toMs(raw.started_at) ?? null,
    ended_ms: raw.ended_ms ?? toMs(raw.ended_at) ?? null,
  };
}

/** 학생 입장 링크 — 이 사이트의 공개 주소 기준 */
export function battleJoinUrl(code) {
  let base = '';
  try {
    base = `${window.location.origin}${window.location.pathname}`;
  } catch (e) {
    base = '';
  }
  return `${base}#/battle/j/${normalizeBattleCode(code)}`;
}

/** 16:9 중계화면 링크 */
export function battleStageUrl(code) {
  let base = '';
  try {
    base = `${window.location.origin}${window.location.pathname}`;
  } catch (e) {
    base = '';
  }
  return `${base}#/battle/s/${normalizeBattleCode(code)}`;
}

/* ─────────────────────────── Firestore ─────────────────────────── */

async function fsRead(code) {
  const snap = await getDoc(doc(getFbDb(), CLASS_BATTLE_COLLECTION, code));
  if (!snap.exists()) return null;
  return normalizeRoom({ ...snap.data(), id: snap.id });
}

/**
 * 방 만들기. 원장·강사 화면(로그인 세션)에서 부른다.
 * @param {object} opts
 * @param {string} opts.academyId  학원 id (격리의 기준)
 * @param {string} opts.academyCode 학원 코드
 * @param {string} opts.academyName 학원 이름
 * @param {string} opts.accent   학원 대표색
 * @param {'korean'|'english'} opts.track
 * @param {string} opts.unitId   한국어 단원 id
 * @param {string} opts.unitTitle 방 제목에 보일 단원/레벨 이름
 * @param {string} opts.level    반/레벨
 * @param {Array} opts.questions 문제 배열(정답 포함 — 방 문서 1건에 담는다)
 * @param {string} opts.hostName 방장 이름
 */
export async function createClassBattleRoom(opts) {
  const questions = Array.isArray(opts.questions) ? opts.questions : [];
  if (!opts.academyId) throw new Error('학원 정보를 찾지 못했습니다.');
  if (questions.length < 3) throw new Error('문제가 3개 이상 있어야 방을 열 수 있습니다.');
  const pid = getBattlePid();
  const now = Date.now();
  const payload = {
    code: '',
    track: opts.track === 'english' ? 'english' : 'korean',
    academy_id: String(opts.academyId),
    academy_code: String(opts.academyCode || ''),
    academy_name: String(opts.academyName || '학원'),
    accent: String(opts.accent || '#4F46E5'),
    unit_id: String(opts.unitId || ''),
    unit_title: String(opts.unitTitle || '오늘 수업'),
    level: String(opts.level || ''),
    question_count: questions.length,
    questions,
    status: 'waiting',
    host_pid: pid,
    host_name: String(opts.hostName || '선생님'),
    score_per_answer: CLASS_BATTLE_SCORE_PER_ANSWER,
    created_ms: now,
    started_ms: null,
    ended_ms: null,
    players: [],
  };

  if (!canUseRemote()) return localCreate(payload);

  const db = getFbDb();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeBattleCode();
    const ref = doc(db, CLASS_BATTLE_COLLECTION, code);
    const exists = await getDoc(ref);
    if (exists.exists()) continue;
    await setDoc(ref, { ...payload, code, created_at: serverTimestamp() });
    return normalizeRoom({ ...payload, code, id: code, created_at: now });
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function getClassBattleRoom(code) {
  const clean = normalizeBattleCode(code);
  if (!clean) return null;
  if (!canUseRemote()) return localRead(clean);
  return fsRead(clean);
}

/**
 * 내 학원 방 목록 — 다른 학원 방은 조회 자체를 하지 않는다(격리).
 *  orderBy 를 쓰지 않고 최근 것 10개만 골라 정렬한다(색인 요구 없음).
 */
export async function listMyAcademyBattleRooms(academyId, max = 10) {
  const id = String(academyId || '');
  if (!id) return [];
  if (!canUseRemote()) {
    return Object.values(localAll())
      .filter((r) => String(r.academy_id) === id)
      .sort((a, b) => (b.created_ms || 0) - (a.created_ms || 0))
      .slice(0, max)
      .map((r) => normalizeRoom(r));
  }
  try {
    const q = query(collection(getFbDb(), CLASS_BATTLE_COLLECTION), where('academy_id', '==', id), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeRoom({ ...d.data(), id: d.id }))
      .sort((a, b) => (b.created_ms || 0) - (a.created_ms || 0))
      .slice(0, max);
  } catch (e) {
    return [];
  }
}

/**
 * 학생 입장. 같은 기기(pid)로 다시 들어오면 중복 추가하지 않고 진행도를 이어 간다.
 * 이미 시작한 방에는 새 참가자를 받지 않는다(수업 중 낯선 입장 방지).
 */
export async function joinClassBattleRoom(code, { name, learnerId = '', flag = '' } = {}) {
  const clean = normalizeBattleCode(code);
  const pid = getBattlePid();
  const playerName = String(name || '').trim().slice(0, 16) || '학생';
  // 국적 국기 — 고르지 않으면 빈 값(이름만 표시). 옛 방·옛 데이터와 섞여도 안전하다.
  const flagValue = normalizeFlag(flag);
  const flagCodeValue = flagCode(flagValue);
  if (!canUseRemote()) return localJoin(clean, playerName, pid, learnerId, flagValue);

  const db = getFbDb();
  const ref = doc(db, CLASS_BATTLE_COLLECTION, clean);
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
    if (mine) {
      const next = players.map((p) => (p.pid === pid ? { ...p, name: playerName, left: false, learner_id: learnerId || p.learner_id || '', flag: flagValue || p.flag || '', flag_code: flagCodeValue || p.flag_code || '' } : p));
      tx.update(ref, { players: next });
      result = { room: { ...room, players: next }, rejoined: true };
      return;
    }
    if (room.status !== 'waiting') {
      result = { error: 'already_started' };
      return;
    }
    if (players.filter((p) => !p.left).length >= CLASS_BATTLE_MAX_PLAYERS) {
      result = { error: 'full' };
      return;
    }
    const entry = {
      pid,
      name: playerName,
      flag: flagValue,
      flag_code: flagCodeValue,
      learner_id: String(learnerId || ''),
      score: 0,
      correct: 0,
      wrong: 0,
      index: 0,
      q_index: -1,
      last_choice: '',
      last_correct: null,
      finished_ms: null,
      left: false,
      joined_ms: Date.now(),
    };
    const next = [...players, entry];
    tx.update(ref, { players: next });
    result = { room: { ...room, players: next }, rejoined: false };
  });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'room_join', code: e?.code || 'battle-join-failed', message: e?.message || '수업 대결방 입장 실패' });
    throw e;
  }
  if (result?.error) {
    // 🚨 수업 대결방 입장 실패도 관제탑 「사용자 실시간 막힘」에 남긴다(없는 방·만원·이미 시작 — 노란 참고)
    reportUserBlock({
      site: 'playon', action: 'room_join',
      code: result.error === 'not_found' ? 'not-found' : result.error === 'full' ? 'room-full' : result.error === 'already_started' ? 'already-started' : String(result.error),
      message: '수업 대결방 입장 실패 (' + result.error + ')',
    });
  }
  return result;
}

export async function startClassBattle(code) {
  const clean = normalizeBattleCode(code);
  if (!canUseRemote()) {
    localWrite(clean, { status: 'playing', started_ms: Date.now() });
    return true;
  }
  try {
    await updateDoc(doc(getFbDb(), CLASS_BATTLE_COLLECTION, clean), {
      status: 'playing',
      started_at: serverTimestamp(),
      started_ms: Date.now(),
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'game_start', code: e?.code || 'battle-start-failed', message: e?.message || '수업 대결방 시작 저장 실패' });
    throw e;
  }
  return true;
}

/**
 * 문제 하나 제출 — 맞았는지·지금 몇 번째인지·점수를 한 번의 쓰기로 남긴다.
 *  index 는 "다음에 풀 문제 번호"다(진행도 바 = index / question_count).
 *
 * 2026-12-17 성헌님 요청([#37828]) — 중계화면 미니 핸드폰이 **학생이 지금 푸는 문제·터치한 보기·정답 여부**를
 * 그대로 보여 줄 수 있게 q_index · last_choice · last_correct 를 같은 쓰기에 함께 남긴다.
 *  · 필드가 없는 예전 방·예전 학생 앱도 그대로 동작한다(중계화면이 없으면 '풀이 중…'으로 표시).
 *  · choice/lastCorrect 를 안 보내는 옛 호출은 빈 값으로 남겨 '아직 안 풀었음'으로 읽힌다.
 */
export async function submitClassBattleAnswer(code, pid, {
  qIndex, correct, score, choice = '', lastCorrect = null,
}) {
  const clean = normalizeBattleCode(code);
  const picked = String(choice || '').slice(0, 160);
  const patch = {
    index: Math.max(0, Number(qIndex) + 1),
    correct: Math.max(0, Number(correct) || 0),
    score: Math.max(0, Number(score) || 0),
    q_index: Math.max(0, Number(qIndex) || 0),
    last_choice: picked,
    last_correct: picked ? lastCorrect === true : null,
    last_ms: Date.now(),
  };
  if (!canUseRemote()) return localPatchPlayer(clean, pid, patch);
  const db = getFbDb();
  const ref = doc(db, CLASS_BATTLE_COLLECTION, clean);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch } : p));
      tx.update(ref, { players });
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'score_save', code: e?.code || 'battle-answer-failed', message: e?.message || '수업 대결방 답안 저장 실패' });
    throw e;
  }
  return true;
}

/** 완주 — 끝낸 시각을 남긴다(동점이면 먼저 끝낸 사람이 위) */
export async function finishClassBattlePlayer(code, pid) {
  const clean = normalizeBattleCode(code);
  const patch = { finished_ms: Date.now() };
  if (!canUseRemote()) return localPatchPlayer(clean, pid, patch);
  const db = getFbDb();
  const ref = doc(db, CLASS_BATTLE_COLLECTION, clean);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = normalizeRoom({ ...snap.data(), id: snap.id });
      const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch } : p));
      tx.update(ref, { players });
    });
  } catch (e) {
    reportUserBlock({ site: 'playon', action: 'score_save', code: e?.code || 'battle-finish-failed', message: e?.message || '수업 대결방 완주 저장 실패' });
    throw e;
  }
  return true;
}

/** 방장이 [게임 끝내기] — 우승 화면으로 넘긴다 */
export async function endClassBattle(code) {
  const clean = normalizeBattleCode(code);
  const now = Date.now();
  if (!canUseRemote()) {
    localWrite(clean, { status: 'finished', ended_ms: now });
    return true;
  }
  await updateDoc(doc(getFbDb(), CLASS_BATTLE_COLLECTION, clean), {
    status: 'finished',
    ended_at: serverTimestamp(),
    ended_ms: now,
  });
  return true;
}

export async function closeClassBattle(code) {
  const clean = normalizeBattleCode(code);
  if (!canUseRemote()) return localClose(clean);
  try {
    await deleteDoc(doc(getFbDb(), CLASS_BATTLE_COLLECTION, clean));
  } catch (e) {
    /* 이미 지워졌으면 무시 */
  }
  return true;
}

/** 3시간 지난 방 정리 — **내 학원 방만** 지운다. 새 방을 만들 때 최대 5건만 확인 (읽기 5건) */
export async function purgeStaleBattleRooms(academyId = '') {
  if (!canUseRemote()) return 0;
  const mine = String(academyId || '');
  if (!mine) return 0; // 학원을 모르면 다른 학원 방을 건드리지 않는다
  try {
    const db = getFbDb();
    const q = query(
      collection(db, CLASS_BATTLE_COLLECTION),
      where('created_ms', '<', Date.now() - 3 * 60 * 60 * 1000),
      limit(5),
    );
    const snap = await getDocs(q);
    let removed = 0;
    for (const d of snap.docs) {
      // 목록에 다른 학원 방이 섞여 있으면 그냥 둔다(학원별 격리).
      if (String((d.data() || {}).academy_id || '') !== mine) continue;
      await deleteDoc(d.ref);
      removed += 1;
    }
    return removed;
  } catch (e) {
    return 0;
  }
}

/* ─────────────────────────── 순위 계산 (순수 함수) ─────────────────────────── */

/** 점수 높은 순 → 먼저 끝낸 순 → 먼저 들어온 순 */
export function rankBattlePlayers(players) {
  return [...(players || [])]
    .filter((p) => !p.left)
    .sort(
      (a, b) =>
        (Number(b.score) || 0) - (Number(a.score) || 0)
        || (Number(a.finished_ms) || Number.MAX_SAFE_INTEGER) - (Number(b.finished_ms) || Number.MAX_SAFE_INTEGER)
        || (Number(a.joined_ms) || 0) - (Number(b.joined_ms) || 0),
    )
    .map((p, i) => ({ ...p, rank: i + 1 }));
}

/** 지금 흐르는 문제 번호(가장 멀리 간 학생 기준) — 0-based. 모두 완주했으면 마지막 문제. */
export function battleCurrentIndex(room) {
  const players = (room?.players || []).filter((p) => !p.left);
  const active = players.filter((p) => !p.finished_ms);
  const pool = active.length ? active : players;
  const maxIndex = pool.reduce((m, p) => Math.max(m, Number(p.index) || 0), 0);
  return Math.min(Math.max(0, maxIndex), Math.max(0, (room?.questions || []).length - 1));
}

/** 모두 완주했는가 — 방장 화면이 자동으로 [게임 끝내기]를 부를 수 있게 */
export function allBattlePlayersFinished(room) {
  const players = (room?.players || []).filter((p) => !p.left);
  if (!players.length) return false;
  return players.every((p) => !!p.finished_ms);
}

/* ─────────────────────────── 로컬(데모·오프라인) ─────────────────────────── */

function localAll() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}

function localSave(rooms) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rooms));
  } catch (e) {
    /* 저장 실패는 무시 */
  }
}

function localCreate(payload) {
  const rooms = localAll();
  let code = makeBattleCode();
  while (rooms[code]) code = makeBattleCode();
  const room = { ...payload, code, id: code };
  rooms[code] = room;
  localSave(rooms);
  return normalizeRoom(room);
}

function localRead(code) {
  const room = localAll()[code];
  return room ? normalizeRoom(room) : null;
}

function localWrite(code, patch) {
  const rooms = localAll();
  if (!rooms[code]) return null;
  rooms[code] = { ...rooms[code], ...patch };
  localSave(rooms);
  return normalizeRoom(rooms[code]);
}

function localJoin(code, name, pid, learnerId, flag = '') {
  const room = localRead(code);
  if (!room) return { error: 'not_found' };
  const players = room.players || [];
  const mine = players.find((p) => p.pid === pid);
  if (mine) {
    const next = players.map((p) => (p.pid === pid ? { ...p, name, left: false, learner_id: learnerId || p.learner_id || '', flag: flag || p.flag || '', flag_code: flagCode(flag) || p.flag_code || '' } : p));
    return { room: localWrite(code, { players: next }), rejoined: true };
  }
  if (room.status !== 'waiting') return { error: 'already_started' };
  if (players.filter((p) => !p.left).length >= CLASS_BATTLE_MAX_PLAYERS) return { error: 'full' };
  const next = [
    ...players,
    { pid, name, flag: flag || '', flag_code: flagCode(flag) || '', learner_id: String(learnerId || ''), score: 0, correct: 0, wrong: 0, index: 0, q_index: -1, last_choice: '', last_correct: null, finished_ms: null, left: false, joined_ms: Date.now() },
  ];
  return { room: localWrite(code, { players: next }), rejoined: false };
}

function localPatchPlayer(code, pid, patch) {
  const room = localRead(code);
  if (!room) return false;
  const players = (room.players || []).map((p) => (p.pid === pid ? { ...p, ...patch } : p));
  localWrite(code, { players });
  return true;
}

function localClose(code) {
  const rooms = localAll();
  delete rooms[code];
  localSave(rooms);
  return true;
}
