/**
 * demoSession.js — 본사 홈(#/)의 "로그인 없는 5문항 체험" 이어하기 저장소.
 *
 * 체험 창(DemoTrialDialog)에서 F5 하면 홈으로 떨어져 진행이 사라지던 문제를 고친다
 * (뮤즈 자동검수 FAIL: 단어 뜻 객관식 Q2/5·20점에서 새로고침하면 홈으로 돌아감).
 *
 *  · 창 상태(세션): 고른 난이도·게임·문제 id 목록 — 다시 열면 같은 문제로 이어 간다.
 *  · 진행 상태(러너): 지금 문항 번호·채점 결과 — GameRunner 가 읽고 쓴다.
 *  · 저장은 이 브라우저에만 남고 Firestore 쓰기는 없다(비용 0원 유지).
 */

const SESSION_KEY = "playon_demo_session_v1";
const RUNNER_PREFIX = "playon_demo_runner_v1:";
const TTL_MS = 6 * 60 * 60 * 1000;

const fresh = (value) => Boolean(value && value.at && Date.now() - Number(value.at) <= TTL_MS);

function readJson(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ ...value, at: Date.now() }));
  } catch {
    /* 저장소를 못 써도 이번 체험은 그대로 진행된다 */
  }
}

function removeKey(key) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

/* ── 체험 창 세션 ─────────────────────────────── */

export function readDemoSession() {
  const value = readJson(SESSION_KEY);
  if (!value) return null;
  if (!fresh(value) || !Array.isArray(value.ids) || !value.ids.length) {
    removeKey(SESSION_KEY);
    return null;
  }
  return value;
}

export function writeDemoSession({ level, gameCode, ids }) {
  if (!Array.isArray(ids) || !ids.length) return;
  writeJson(SESSION_KEY, { level, gameCode, ids });
}

export function clearDemoSession() {
  removeKey(SESSION_KEY);
}

/* ── 러너(문항 번호·채점 결과) ─────────────────── */

const runnerKeyOf = (resumeKey) => `${RUNNER_PREFIX}${resumeKey}`;

export function readRunnerState(resumeKey) {
  if (!resumeKey) return null;
  const value = readJson(runnerKeyOf(resumeKey));
  if (!value) return null;
  if (!fresh(value)) {
    removeKey(runnerKeyOf(resumeKey));
    return null;
  }
  return value;
}

export function writeRunnerState(resumeKey, state) {
  if (!resumeKey) return;
  writeJson(runnerKeyOf(resumeKey), state);
}

export function clearRunnerState(resumeKey) {
  if (!resumeKey) return;
  removeKey(runnerKeyOf(resumeKey));
}

/* ── 마지막으로 시작한 게임 ──────────────────────────
 * 🃏 2026-12-26 gostop1: '▶ 바로 한 판' 버튼이 "마지막 플레이 게임이 있으면 그것"을
 *   즉시 시작할 수 있게 마지막으로 시작한 배움 값을 30일 기억한다(이 브라우저에만). */
const LAST_KEY = "playon_demo_last_v1";
const LAST_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function readDemoLast() {
  const value = readJson(LAST_KEY);
  if (!value) return null;
  if (!value.at || Date.now() - Number(value.at) > LAST_TTL_MS) {
    removeKey(LAST_KEY);
    return null;
  }
  if (!value.level || !value.gameCode) return null;
  return { level: value.level, gameCode: value.gameCode };
}

export function writeDemoLast({ level, gameCode }) {
  if (!level || !gameCode) return;
  writeJson(LAST_KEY, { level, gameCode });
}
