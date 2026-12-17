/**
 * koreanGameBank.js — 한국어 트랙 게임 출제기 (순수 함수)
 *
 * 학생 화면(StudentKoreanGames)이 이 함수로 한 판을 만들고, qa-gate·2중 검수 스크립트가 같은 함수로 검사한다.
 *  · 출제는 브라우저에서만 계산한다 → 서버 세션·Firestore 읽기·쓰기 0회 (비용 0원)
 *  · 같은 seed → 같은 문제(검수·재현 가능), seed 가 없으면 매번 섞는다
 *  · 여기서 나오는 문항은 **전부 track: 'ko'** 다. 영어 문항은 하나도 섞이지 않는다(불변식).
 */
import { KOREAN_QUESTIONS, KOREAN_GAME_CODES, koreanQuestionsFor } from '../data/koreanBank/index.js';
import { filterQuestionsByTrack, TRACK } from './trackGuard.js';

/** 32bit 시드 난수 (mulberry32) */
export function makeRng(seed = 20261217) {
  let a = Number(seed) >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export { KOREAN_GAME_CODES };

/** 이 게임에 낼 수 있는 문항 수 (레벨별) */
export function koreanGameCounts(levelTag) {
  const out = {};
  for (const code of KOREAN_GAME_CODES) out[code] = koreanQuestionsFor(code, levelTag).length;
  return out;
}

/**
 * 한 판 출제.
 * @param {string} gameCode KG-001 | KG-002 | KG-003
 * @param {{ level?: string, count?: number, seed?: number }} opts
 * @returns {Array} GameRunner 가 그대로 그리는 문항 배열 (전부 track:'ko')
 */
export function buildKoreanGameQuestions(gameCode, opts = {}) {
  const { level = '', count = 10, seed } = opts;
  const pool = koreanQuestionsFor(gameCode, level);
  // 이중 안전장치 — 혹시라도 한국어 트랙이 아닌 문항이 섞이면 여기서 걸러진다.
  const { questions } = filterQuestionsByTrack(pool, TRACK.KO);
  const rng = makeRng(seed ?? (Date.now() % 2147483647));
  const picked = shuffled(questions, rng).slice(0, Math.max(1, Math.min(20, count)));
  return picked.map((q) => ({ ...q, track: TRACK.KO }));
}

/**
 * 보기 순서 섞기 — 정답이 늘 첫 번째로 보이지 않게 한다.
 * (원본 데이터는 보기 순서가 고정이라 그대로 내면 정답 위치가 외워진다)
 */
export function shuffleOptions(question, seed) {
  const options = [question.option_1, question.option_2, question.option_3, question.option_4].filter(Boolean);
  if (options.length < 2) return question;
  const rng = makeRng(seed ?? 7);
  const mixed = shuffled(options, rng);
  const next = { ...question };
  for (let i = 1; i <= 4; i += 1) delete next[`option_${i}`];
  mixed.slice(0, 4).forEach((opt, i) => { next[`option_${i + 1}`] = opt; });
  return next;
}

/** 트랙 불변식 — 한국어 게임 문항은 전부 track:'ko' 이고 영어 문항은 0건이어야 한다 */
export function koreanBankInvariant() {
  const notKo = KOREAN_QUESTIONS.filter((q) => q.track !== TRACK.KO);
  const noHangulAnswer = KOREAN_QUESTIONS.filter((q) => !/[\uAC00-\uD7A3]/.test(String(q.answer || '')));
  const enLeak = filterQuestionsByTrack(KOREAN_QUESTIONS, TRACK.EN).questions.length;
  return {
    total: KOREAN_QUESTIONS.length,
    notKo: notKo.map((q) => q.id),
    noHangulAnswer: noHangulAnswer.map((q) => q.id),
    enLeak,
    ok: notKo.length === 0 && noHangulAnswer.length === 0 && enLeak === 0,
  };
}
