/**
 * aiQuota.js — Gemini 실시간 AI 호출 횟수 관리 (무료 체험 5회 · 로그인 하루 30회).
 *
 * 정책 (성헌님 지시: "유저들 사용제한을 테스트만")
 *  · 공개 체험·테스트 방문자(비로그인): 이 브라우저에서 Gemini 호출 5회까지.
 *      → 화면 배지: `남은 무료 AI 체험 N/5`
 *      → 5회를 다 쓰면 입력·통화 버튼을 잠그고 유료 플랜(가맹) 안내 카드를 보여 준다.
 *  · 로그인 사용자(학생·원장님·본사): 사람당 하루 30회 (한국 날짜 기준 자정에 다시 채워짐).
 *      → 과도한 호출·무료 한도(하루 500회) 소진 방지용 합리적 한도. 한도를 채우면 안내만 하고 내장 엔진으로 계속 대화한다(잠금 없음).
 *  · Gemini 응답이 정상으로 온 턴만 1회로 센다. (402·429·오류 → 폴백은 사용자 횟수를 깎지 않는다)
 *
 * 저장: 이 브라우저 localStorage 한 곳. (1인 = 1브라우저 기준, 서버 저장 없음)
 */
export const GUEST_AI_LIMIT = 5;
export const MEMBER_DAILY_LIMIT = 30;

/** 5회를 다 쓴 방문자에게 보여 주는 안내 (유료 전환) */
export const AI_FREE_DONE_KO = '무료 테스트 5회를 모두 사용했습니다. 계속 실시간 AI 아바타와 대화하시려면 유료 플랜(또는 학원 가맹) 신청이 필요합니다.';

/** 로그인 사용자가 하루 한도를 다 썼을 때 */
export const AI_DAILY_DONE_KO = `오늘 AI 대화 ${MEMBER_DAILY_LIMIT}회를 모두 사용했어요. 내장 대화 엔진으로 계속 연습할 수 있어요! 내일 다시 채워집니다.`;

const STORE_KEY = 'playon_ai_call_quota_v1';
const STORE_EVENT = 'playon-ai-quota-change';

/** 한국 시간 기준 YYYY-MM-DD */
function kstDay(date = new Date()) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function emptyStore() {
  return { v: 1, guest: { used: 0 }, members: {} };
}

function readStore() {
  if (typeof window === 'undefined') return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return emptyStore();
    const used = Number(parsed?.guest?.used);
    return {
      v: 1,
      guest: { used: Number.isFinite(used) && used > 0 ? Math.floor(used) : 0 },
      members: parsed.members && typeof parsed.members === 'object' ? parsed.members : {},
    };
  } catch (e) {
    return emptyStore();
  }
}

function writeStore(next) {
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch (e) {
    /* 저장 실패 시에도 화면은 동작 */
  }
  try {
    window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: next }));
  } catch (e) {
    /* noop */
  }
  return next;
}

/** 같은 사람(이메일·uid)은 같은 키를 쓴다. 없으면 'member' 하나로 묶는다. */
export function quotaUserId(user) {
  const id = user?.email || user?.id || user?.uid || '';
  return String(id || 'member').slice(0, 120);
}

/**
 * 지금 남은 AI 호출 횟수.
 * @param {{isMember?: boolean, userId?: string}} opts
 * @returns {{kind:'guest'|'member', used:number, limit:number, remaining:number, day:string, doneText:string}}
 */
export function getAiQuota(opts = {}) {
  const store = readStore();
  const day = kstDay();
  if (opts.isMember) {
    const id = String(opts.userId || 'member');
    const row = store.members?.[id];
    const used = row && row.day === day ? Math.min(MEMBER_DAILY_LIMIT, Number(row.used) || 0) : 0;
    return {
      kind: 'member',
      used,
      limit: MEMBER_DAILY_LIMIT,
      remaining: Math.max(0, MEMBER_DAILY_LIMIT - used),
      day,
      doneText: AI_DAILY_DONE_KO,
    };
  }
  const used = Math.min(GUEST_AI_LIMIT, store.guest.used || 0);
  return {
    kind: 'guest',
    used,
    limit: GUEST_AI_LIMIT,
    remaining: Math.max(0, GUEST_AI_LIMIT - used),
    day,
    doneText: AI_FREE_DONE_KO,
  };
}

/** Gemini 호출이 정상으로 끝난 턴 1회 기록 → 갱신된 상태를 돌려준다. */
export function recordAiCall(opts = {}) {
  const store = readStore();
  const day = kstDay();
  if (opts.isMember) {
    const id = String(opts.userId || 'member');
    const row = store.members?.[id];
    const used = row && row.day === day ? Number(row.used) || 0 : 0;
    store.members[id] = { day, used: Math.min(MEMBER_DAILY_LIMIT, used + 1) };
  } else {
    store.guest.used = Math.min(GUEST_AI_LIMIT, (store.guest.used || 0) + 1);
  }
  writeStore(store);
  return getAiQuota(opts);
}

/** 이 브라우저 무료 체험 횟수 초기화 (검증·시연용) */
export function resetGuestAiQuota() {
  const store = readStore();
  store.guest.used = 0;
  writeStore(store);
  return getAiQuota({ isMember: false });
}

/** 다른 탭·화면에서 바뀐 횟수를 즉시 따라가기 위한 구독 */
export function onAiQuotaChange(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = () => handler();
  window.addEventListener(STORE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(STORE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
