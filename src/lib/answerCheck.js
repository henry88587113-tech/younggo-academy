/**
 * answerCheck.js — 타자·영작 채점 규칙 (한 곳에서만 관리한다)
 *
 * 왜 필요한가
 *  · 학생이 정답과 뜻이 같은 문장을 써도 "I'm happy" / "I am happy", "I go to school." / "I go to school",
 *    "Don't run" / "Do not run" 처럼 표기가 다르면 오답이 났다.
 *  · 대소문자·문장부호·중복 공백·축약형(‘ ↔ ’) 차이를 없애고,
 *    자연스러운 다른 표현(acceptedAnswers)도 정답으로 인정한다.
 *
 * 규칙
 *  1) 모든 비교는 normalizeForCompare() 를 거친 값끼리 한다.
 *  2) 객관식(보기 클릭)은 보기 원문과 정확히 같아야 한다(보기끼리 섞이면 안 되므로).
 *  3) 타자·영작·어순은 아래 정규화를 적용하고, 추가 허용 정답(acceptedAnswers)도 함께 본다.
 *
 * 이 파일은 브라우저(demoTrial·GamePlay)와 서버 함수(src/server/shared/learningHistory.ts)가 같이 쓴다.
 */

/** 축약형 → 풀어 쓴 형태 (양쪽을 같은 형태로 맞춰 비교한다) */
const CONTRACTIONS = [
  [/\bi['’`]m\b/g, 'i am'],
  [/\byou['’`]re\b/g, 'you are'],
  [/\bwe['’`]re\b/g, 'we are'],
  [/\bthey['’`]re\b/g, 'they are'],
  [/\bhe['’`]s\b/g, 'he is'],
  [/\bshe['’`]s\b/g, 'she is'],
  [/\bit['’`]s\b/g, 'it is'],
  [/\bthat['’`]s\b/g, 'that is'],
  [/\bthere['’`]s\b/g, 'there is'],
  [/\bhere['’`]s\b/g, 'here is'],
  [/\bwhat['’`]s\b/g, 'what is'],
  [/\bwho['’`]s\b/g, 'who is'],
  [/\bwhere['’`]s\b/g, 'where is'],
  [/\bhow['’`]s\b/g, 'how is'],
  [/\blet['’`]s\b/g, 'let us'],
  [/\bi['’`]ve\b/g, 'i have'],
  [/\byou['’`]ve\b/g, 'you have'],
  [/\bwe['’`]ve\b/g, 'we have'],
  [/\bthey['’`]ve\b/g, 'they have'],
  [/\bi['’`]ll\b/g, 'i will'],
  [/\byou['’`]ll\b/g, 'you will'],
  [/\bwe['’`]ll\b/g, 'we will'],
  [/\bthey['’`]ll\b/g, 'they will'],
  [/\bhe['’`]ll\b/g, 'he will'],
  [/\bshe['’`]ll\b/g, 'she will'],
  [/\bit['’`]ll\b/g, 'it will'],
  [/\bi['’`]d\b/g, 'i would'],
  [/\byou['’`]d\b/g, 'you would'],
  [/\bwe['’`]d\b/g, 'we would'],
  [/\bthey['’`]d\b/g, 'they would'],
  [/\bhe['’`]d\b/g, 'he would'],
  [/\bshe['’`]d\b/g, 'she would'],
  [/\bdon['’`]t\b/g, 'do not'],
  [/\bdoesn['’`]t\b/g, 'does not'],
  [/\bdidn['’`]t\b/g, 'did not'],
  [/\bisn['’`]t\b/g, 'is not'],
  [/\baren['’`]t\b/g, 'are not'],
  [/\bwasn['’`]t\b/g, 'was not'],
  [/\bweren['’`]t\b/g, 'were not'],
  [/\bcan['’`]t\b/g, 'cannot'],
  [/\bcouldn['’`]t\b/g, 'could not'],
  [/\bwon['’`]t\b/g, 'will not'],
  [/\bwouldn['’`]t\b/g, 'would not'],
  [/\bshouldn['’`]t\b/g, 'should not'],
  [/\bhaven['’`]t\b/g, 'have not'],
  [/\bhasn['’`]t\b/g, 'has not'],
  [/\bhadn['’`]t\b/g, 'had not'],
  [/\bmustn['’`]t\b/g, 'must not'],
  [/\bneedn['’`]t\b/g, 'need not'],
];

/** 축약형을 풀어 쓴 형태로 (대소문자 무시) */
function expandAll(text) {
  const original = String(text || '');
  let s = original;
  for (const [re, to] of CONTRACTIONS) s = s.replace(new RegExp(re.source, 'gi'), to);
  s = s.replace(/\bcan not\b/gi, 'cannot');
  // 문장 첫 글자·1인칭 대문자 표기는 원문을 따른다
  if (/^[A-Z]/.test(original)) s = s.charAt(0).toUpperCase() + s.slice(1);
  s = s.replace(/\bi\b/g, 'I');
  return s;
}

/** 영국·미국 철자 차이 → 한 형태로 (학생이 어느 쪽으로 써도 정답) */
const SPELLING_EQUIVALENTS = [
  [/colour/g, 'color'],
  [/\bfavour(ite|able)?\b/g, 'favor$1'],
  [/\bcentre\b/g, 'center'],
  [/\btheatre\b/g, 'theater'],
  [/\bmetre\b/g, 'meter'],
  [/\blitre\b/g, 'liter'],
  [/\borganis(e|ed|ing|ation)\b/g, 'organiz$1'],
  [/\brealis(e|ed|ing)\b/g, 'realiz$1'],
  [/\banalys(e|ed|ing)\b/g, 'analyz$1'],
  [/\bapologis(e|ed|ing)\b/g, 'apologiz$1'],
  [/\brecognis(e|ed|ing)\b/g, 'recogniz$1'],
  [/\bprogramme\b/g, 'program'],
  [/\btravell(ing|ed|er)\b/g, 'travel$1'],
  [/\bcancell(ed|ing)\b/g, 'cancel$1'],
  [/\bdefence\b/g, 'defense'],
  [/\bpractis(e|ed|ing)\b/g, 'practic$1'],
  [/\bgrey\b/g, 'gray'],
];

/** 비교용 기본 문자열 */
function base(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[‘’‚‛`´]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[‐‑‒–—―]/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 문장·단어 공통 정규화: 소문자 + 축약형 통일 + 철자 통일 + 문장부호 제거 */
function loose(value) {
  let s = base(value).toLowerCase();
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
  s = s.replace(/\bcan not\b/g, 'cannot');
  for (const [re, to] of SPELLING_EQUIVALENTS) s = s.replace(re, to);
  // 문장 끝·중간의 문장부호는 뜻에 영향이 없다 (마침표·쉼표·물음표·따옴표 등)
  s = s.replace(/[.,!?;:"“”()\[\]{}]/g, ' ');
  // 소유격·축약형 잔여 아포스트로피는 무시 (company's ↔ companys)
  s = s.replace(/'/g, '');
  // 숫자 사이가 아닌 하이픈은 공백과 같게 (well-known ↔ well known)
  s = s.replace(/(\D) ?- ?(?=\D)/g, '$1 ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * 채점용 정규화 문자열.
 * @param {string} value 학생 답 / 정답
 * @param {string} [questionType] WORD_TYPING | SPELLING | SENTENCE_ORDER | SENTENCE_BUILD | GRAMMAR_FILL | ...
 */
/**
 * 객관식(보기 클릭) 유형 — 보기 원문 그대로 비교한다.
 * 2026-12-14 영고 게임 이식으로 늘어난 보기형(동의어·문맥·시간 제한·단어 빠르게·모의고사·카드 뒤집기)도 함께 넣었다.
 */
const EXACT_MATCH_TYPES = [
  'MULTIPLE_CHOICE', 'VISUAL_CHOICE', 'LISTENING_CHOICE',
  'SYNONYM_CHOICE', 'CONTEXT_CHOICE', 'TIMED_CHOICE', 'SPEED_CHOICE', 'MOCK_CHOICE', 'CARD_MATCH',
];

export function normalizeForCompare(value, questionType) {
  const type = String(questionType || '');
  if (EXACT_MATCH_TYPES.includes(type)) {
    return base(value); // 보기 원문 그대로 비교
  }
  return loose(value);
}

/** 정답 1개 + 허용 정답 목록을 모두 정규화해 돌려준다 (중복 제거) */
export function acceptedSet({ answer, acceptedAnswers, questionType }) {
  const list = [answer, ...(Array.isArray(acceptedAnswers) ? acceptedAnswers : [])];
  const out = new Set();
  for (const item of list) {
    const key = normalizeForCompare(item, questionType);
    if (key) out.add(key);
  }
  return out;
}

/**
 * 채점 — 학생 답이 정답(또는 허용 정답) 중 하나와 같은가.
 * @param {string} submitted 학생이 제출한 답
 * @param {{answer:string, acceptedAnswers?:string[], questionType?:string}} key 정답 정보
 */
export function isAnswerAccepted(submitted, { answer, acceptedAnswers, questionType } = {}) {
  const given = normalizeForCompare(submitted, questionType);
  if (!given) return false;
  return acceptedSet({ answer, acceptedAnswers, questionType }).has(given);
}

/**
 * 자연스러운 허용 정답을 자동으로 만들어 준다.
 *  · 정답에 축약형이 있으면 풀어 쓴 형태를, 풀어 쓴 형태면 축약형을 함께 허용한다.
 *  · 영국·미국 철자가 갈리는 단어도 양쪽을 허용한다.
 *  (normalizeForCompare 가 이미 같은 형태로 맞추지만, 화면에 "허용 정답"을 보여 줄 때도 쓴다)
 */
export function naturalVariants(answer) {
  const value = base(answer);
  if (!value) return [];
  const out = new Set();

  const expanded = expandAll(value);
  if (expanded !== value) out.add(expanded);

  const contracted = value
    .replace(/\bI am\b/g, "I'm")
    .replace(/\bIt is\b/g, "It's")
    .replace(/\bThat is\b/g, "That's")
    .replace(/\bThere is\b/g, "There's")
    .replace(/\bHere is\b/g, "Here's")
    .replace(/\bHe is\b/g, "He's")
    .replace(/\bShe is\b/g, "She's")
    .replace(/\bWhat is\b/g, "What's")
    .replace(/\bWho is\b/g, "Who's")
    .replace(/\bYou are\b/g, "You're")
    .replace(/\bWe are\b/g, "We're")
    .replace(/\bThey are\b/g, "They're")
    .replace(/\bdo not\b/gi, "don't")
    .replace(/\bdoes not\b/gi, "doesn't")
    .replace(/\bdid not\b/gi, "didn't")
    .replace(/\bis not\b/gi, "isn't")
    .replace(/\bare not\b/gi, "aren't")
    .replace(/\bwas not\b/gi, "wasn't")
    .replace(/\bwere not\b/gi, "weren't")
    .replace(/\bcannot\b/gi, "can't")
    .replace(/\bwill not\b/gi, "won't")
    .replace(/\bwould not\b/gi, "wouldn't")
    .replace(/\bshould not\b/gi, "shouldn't")
    .replace(/\bhave not\b/gi, "haven't")
    .replace(/\bhas not\b/gi, "hasn't")
    .replace(/\bhad not\b/gi, "hadn't");
  if (contracted !== value) out.add(contracted);

  out.delete(value);
  return [...out];
}
