/**
 * tutorUsageLog.js — 👩‍🏫 AI 튜터 이용 이력(`tutor_usage_logs`) 기록·조회.
 *
 *  · 튜터에서 사용자 발화 1턴이 오갈 때마다 새 줄을 쌓지 않고,
 *    같은 사람(이메일+학원+구분)의 문서에 turns_count 를 누적(upsert)한다.
 *    → "누가 몇 번 했는지"를 한눈에 본다.
 *  · 문서 ID 는 사람+학원+구분으로 정해지므로(t_docs 참고) 매 턴 같은 문서를 갱신한다.
 *  · 저장: Firestore `tutor_usage_logs`(실서버) → 실패 시 이 브라우저(localStorage) 폴백.
 *  · 조회: 두 곳을 합쳐 최신순으로 돌려준다(중복 제거).
 *
 *  필드
 *    user_name      로그인 시 학생/원장 이름, 비로그인 시 '체험 방문자'
 *    user_email     로그인 시 이메일, 비로그인 시 '-'
 *    academy_code   본사 공개 체험이면 'HQ-OPEN'
 *    academy_name   본사 공개 체험이면 '본사 공개체험'
 *    source_type    'student' | 'academy_guest' | 'hq_guest'
 *    turns_count    누적 대화 횟수
 *    day_turns      오늘 대화 횟수 (last_day 기준)
 *    last_topic     마지막 시나리오 이름
 *    last_used_at   ISO 타임스탬프
 *    visitor_id     비로그인 방문자 구분용 브라우저 ID
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { getFbDb } from '@/api/firebase';
import { isFirestore } from '@/api/firestoreDb';

export const TUTOR_USAGE_COLLECTION = 'tutor_usage_logs';
export const HQ_OPEN_CODE = 'HQ-OPEN';
export const HQ_OPEN_NAME = '본사 공개체험';
export const GEMINI_DAILY_QUOTA_REF = 500; // Gemini 무료 등급 하루 500회(참고치)

const LOCAL_KEY = 'playon_ai_tutor_usage_local_v1';
const VISITOR_KEY = 'playon_visitor_id_v1';

const SOURCE_LABEL = {
  student: '학생',
  academy_guest: '가맹점 체험',
  hq_guest: '본사 체험',
};

export function sourceLabel(source) {
  return SOURCE_LABEL[source] || source || '-';
}

/** 한국 시간 기준 YYYY-MM-DD */
export function kstDay(date = new Date()) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function todayKst() {
  return kstDay(new Date());
}

/** 비로그인 방문자 식별자 (브라우저별 1개) */
export function getVisitorId() {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch (e) {
    return 'v-unknown';
  }
}

function readLocal() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function writeLocal(list) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(-500)));
  } catch (e) {
    /* 저장 실패 시에도 화면은 동작 */
  }
}

/** 같은 사람·학원·구분이면 항상 같은 문서 ID — 매 턴 이 문서를 갱신한다. */
export function usageDocId(row) {
  const who = row.user_email && row.user_email !== '-' ? `e_${row.user_email}` : `v_${row.visitor_id || 'unknown'}`;
  const raw = `${row.source_type}__${row.academy_code || HQ_OPEN_CODE}__${who}`;
  return raw.replace(/[^a-zA-Z0-9@._-]/g, '_').slice(0, 240);
}

/** 방문자(비로그인)는 이메일이 '-' 이므로 visitor_id 까지 붙여 구분한다. */
function identityKey(row) {
  return usageDocId(row);
}

/**
 * 튜터 1턴 기록.
 * @param {object} p
 * @param {object|null} p.user  useAuth().user
 * @param {string} p.academyName
 * @param {string} p.academyCode
 * @param {'student'|'academy_guest'|'hq_guest'} p.sourceType
 * @param {string} [p.topic]    시나리오 이름
 */
export async function logTutorTurn({ user, academyName, academyCode, sourceType = 'hq_guest', topic = '' }) {
  const real = !!user?.is_real_session;
  const isGuestSource = sourceType !== 'student';
  const email = real && user?.email ? String(user.email) : '-';
  const name = real
    ? (user?.full_name || user?.email || '로그인 사용자')
    : (isGuestSource ? '체험 방문자' : '학생');

  const now = new Date();
  const row = {
    user_name: name,
    user_email: email,
    academy_code: sourceType === 'hq_guest' ? HQ_OPEN_CODE : (academyCode || ''),
    academy_name: sourceType === 'hq_guest' ? HQ_OPEN_NAME : (academyName || ''),
    source_type: sourceType,
    last_topic: topic || '',
    visitor_id: isGuestSource && !real ? getVisitorId() : '',
    last_used_at: now.toISOString(),
    last_day: todayKst(),
  };

  const id = usageDocId(row);

  if (isFirestore()) {
    try {
      const ref = doc(getFbDb(), TUTOR_USAGE_COLLECTION, id);
      const snap = await getDoc(ref);
      const prev = snap.exists() ? snap.data() : null;
      const sameDay = prev?.last_day === row.last_day;
      const next = {
        ...row,
        turns_count: Number(prev?.turns_count || 0) + 1,
        day_turns: sameDay ? Number(prev?.day_turns || 0) + 1 : 1,
        created_date: prev?.created_date || now.toISOString(),
        updated_date: now.toISOString(),
      };
      await setDoc(ref, next, { merge: true });
      clearLocalRow(id);
      return { ...next, id };
    } catch (error) {
      // 실서버 저장 실패 — 이 브라우저에 쌓아 두고 화면에서 그대로 보여 준다.
    }
  }

  const local = readLocal();
  const idx = local.findIndex((r) => identityKey(r) === id);
  if (idx >= 0) {
    const prev = local[idx];
    local[idx] = {
      ...prev,
      ...row,
      turns_count: Number(prev.turns_count || 0) + 1,
      day_turns: prev.last_day === row.last_day ? Number(prev.day_turns || 0) + 1 : 1,
    };
  } else {
    local.push({ ...row, id, turns_count: 1, day_turns: 1, created_date: now.toISOString(), updated_date: now.toISOString() });
  }
  writeLocal(local);
  return null;
}

function clearLocalRow(id) {
  const local = readLocal();
  const next = local.filter((r) => identityKey(r) !== id);
  if (next.length !== local.length) writeLocal(next);
}

/**
 * 이용 이력 조회 — Firestore + 이 브라우저 폴백을 합쳐 최신순으로.
 * @param {{academyCode?: string, sourceType?: string}} [opts]
 */
export async function listTutorUsageLogs(opts = {}) {
  let remote = [];
  let remoteOk = true;

  if (isFirestore()) {
    try {
      const q = query(
        collection(getFbDb(), TUTOR_USAGE_COLLECTION),
        orderBy('last_used_at', 'desc'),
        limit(1000)
      );
      const snap = await getDocs(q);
      remote = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    } catch (e) {
      remoteOk = false;
    }
  }

  const merged = new Map();
  remote.forEach((row) => merged.set(identityKey(row), { ...row, __local: false }));
  readLocal().forEach((row) => {
    const k = identityKey(row);
    if (!merged.has(k)) merged.set(k, { ...row, __local: true });
  });

  let rows = [...merged.values()];
  if (opts.academyCode) rows = rows.filter((r) => String(r.academy_code) === String(opts.academyCode));
  if (opts.sourceType) rows = rows.filter((r) => r.source_type === opts.sourceType);
  rows.sort((a, b) => String(b.last_used_at || '').localeCompare(String(a.last_used_at || '')));
  return { rows, remote_ok: remoteOk };
}

/** 요약 수치 — 총 대화 수 · 오늘 이용자 · 오늘 대화 턴수 */
export function summarizeUsage(rows = []) {
  const today = todayKst();
  let totalTurns = 0;
  let todayUsers = 0;
  let todayTurns = 0;
  rows.forEach((r) => {
    totalTurns += Number(r.turns_count || 0);
    if (r.last_day === today || (r.last_used_at || '').slice(0, 10) === today) {
      todayUsers += 1;
      todayTurns += Number(r.day_turns || 0);
    }
  });
  return { totalTurns, todayUsers, todayTurns, users: rows.length };
}

/** YYYY-MM-DD HH:mm (한국 시간) */
export function formatUsedAt(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${kst.getUTCFullYear()}-${p(kst.getUTCMonth() + 1)}-${p(kst.getUTCDate())} ${p(kst.getUTCHours())}:${p(kst.getUTCMinutes())}`;
}
