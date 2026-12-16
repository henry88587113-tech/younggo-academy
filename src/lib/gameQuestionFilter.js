/**
 * gameQuestionFilter.js — 게임 이름에 맞는 문항만 고르기 (순수 함수)
 *
 * 문제은행의 GAME-006(단어 뜻 객관식)에는 단어 뜻 12문항 뒤에 독해 문항이 함께 들어 있다
 * (CSV·관리자 목록에서는 한 게임으로 보인다). 그런데 게임 화면에서 전체를 섞어 내면
 * Q1 에 독해 지문 문항이 나와 '단어 뜻 객관식'이라는 이름과 어긋난다.
 * (뮤즈 자동검수 FAIL: 중급 Q1 에 독해 문항·비슷한 부정문 보기)
 *
 * 그래서 게임 화면에서는 지문(extra_data.passage)이 붙은 독해 문항을 빼고 단어 뜻 문항만 낸다.
 * 단어 문항이 4개 미만이면(학원이 직접 올린 문항 등) 원래 목록을 그대로 쓴다.
 */

const WORD_MEANING = /의\s*뜻은\s*\?|뜻을\s*고르|mean(ing)?\s*\?/i;

export function isWordMeaningQuestion(row) {
  if (!row || typeof row !== 'object') return false;
  if (row?.extra_data?.passage) return false; // 독해 지문 문항
  return WORD_MEANING.test(String(row.question_text || row.question || ''));
}

/** 단어 뜻 객관식 게임에 낼 문항 — 단어 뜻 문항 우선, 부족하면 원본 그대로 */
export function pickWordMeaningQuestions(rows) {
  const all = Array.isArray(rows) ? rows.filter(Boolean) : [];
  const words = all.filter(isWordMeaningQuestion);
  return words.length >= 4 ? words : all;
}

/** 단어 뜻 문항을 앞에, 나머지(독해 등)는 뒤에 두는 정렬 — 한 목록을 섞을 때 사용 */
export function wordMeaningFirst(rows) {
  const all = Array.isArray(rows) ? rows.filter(Boolean) : [];
  return [...all.filter(isWordMeaningQuestion), ...all.filter((r) => !isWordMeaningQuestion(r))];
}
