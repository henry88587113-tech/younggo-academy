/**
 * escapeQuiz.js — 미로 방탈출의 잠긴 문 문제 (플레이온 900문항 재사용)
 *
 * · 이미 학원에서 쓰는 문제은행(src/data/questionBank.js)에서 4지선다 문항만 골라 쓴다.
 *   (GAME-003 문법 빈칸 · GAME-006 뜻/독해 객관식 · GAME-007 그림·단어 카드 = 코스당 56문항)
 * · 같은 코스 안에서도 매번 다른 문제가 나오도록 섞고, 한 판에서 같은 문제는 다시 나오지 않는다.
 * · 문제·정답·해설은 전부 브라우저에서만 계산한다 → 추가 서버 비용 0원.
 */
import { buildLevelQuestions } from '../data/questionBank.js';

/** 4지선다로 바로 낼 수 있는 게임 코드 (듣기 GAME-009는 소리 없이 낼 수 없어 제외) */
const QUIZ_GAME_CODES = ['GAME-003', 'GAME-006', 'GAME-007'];

function shuffle(list, rand = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function toQuiz(row) {
  // 보기가 겹치면 같은 답이 두 번 보여 헷갈리므로 중복을 없앤다 (원문 데이터는 그대로 둔다)
  const options = [...new Set(
    [row.option_1, row.option_2, row.option_3, row.option_4]
      .filter((o) => o !== undefined && o !== null && o !== '')
      .map(String)
  )];
  return {
    id: row.id,
    gameCode: row.game_code,
    prompt: row.question_text,
    passage: row.extra_data?.passage || '',
    card: row.extra_data?.card || '',
    unit: row.extra_data?.unit || '',
    answer: row.answer,
    options: shuffle(options),
    explanation: row.explanation || '',
  };
}

const poolCache = new Map();

/** 코스(초등·중등·고등·수능)별 4지선다 문제 묶음 — 섞인 상태로 돌려준다 */
export function buildEscapeQuizPool(course) {
  const key = String(course || '중등');
  if (poolCache.has(key)) return poolCache.get(key).map((q) => ({ ...q, options: [...q.options] }));
  const rows = buildLevelQuestions(key).filter(
    (r) => QUIZ_GAME_CODES.includes(r.game_code) && r.answer && r.option_1 && r.option_2 && r.option_3 && r.option_4
      && [r.option_1, r.option_2, r.option_3, r.option_4].includes(r.answer)
      && new Set([r.option_1, r.option_2, r.option_3, r.option_4]).size === 4
  );
  const pool = shuffle(rows.map(toQuiz));
  poolCache.set(key, pool);
  return pool.map((q) => ({ ...q, options: [...q.options] }));
}

/**
 * 문제 뽑기 — 같은 판에서 이미 쓴 문제는 건너뛴다.
 * @param {object[]} deck buildEscapeQuizPool 결과
 * @param {Set<string>} usedIds 이미 낸 문제 id
 */
export function drawEscapeQuiz(deck, usedIds) {
  const fresh = deck.filter((q) => !usedIds.has(q.id));
  const pickFrom = fresh.length ? fresh : deck;
  if (!pickFrom.length) return null;
  const quiz = pickFrom[Math.floor(Math.random() * pickFrom.length)];
  usedIds.add(quiz.id);
  return { ...quiz, options: shuffle(quiz.options) };
}

export function isEscapeQuizCorrect(quiz, choice) {
  return !!quiz && String(choice) === String(quiz.answer);
}

export { QUIZ_GAME_CODES };
