/**
 * questionBank.js — 플레이온 문제 은행 생성기.
 *
 * 6개 코스(초등·중등·고등·수능·초등 교재용·수능시험 교재용) × 18종 게임.
 * 2026-12-14 방탈출용 4개 코스(초등·중등·고등·수능)에 문법 +10 · 그림·단어 카드 +8 · 독해 +8 씩 보강.
 * 2026-12-14 영고(speak-young-go)에만 있던 게임 10종을 옮기며 카드 뒤집기·시간 제한 퀴즈·
 *   동의어·문맥·문장 패턴·문장 늘리기·모의고사·따라 말하기·단어 빠르게를 추가했다.
 * 모든 정답·보기·해설은 코스 데이터 파일에서만 나온다.
 *
 *  - GAME-001 영어 단어 타이핑       24문항  (영고 타이핑 연습)
 *  - GAME-002 단어 스펠링 챌린지     24문항  (영고 스펠링 맞추기)
 *  - GAME-003 문법 빈칸 채우기       20~30문항 (영고 빈칸 채우기)
 *  - GAME-004 문장 어순 배열         16문항  (영고 문장 순서 맞추기)
 *  - GAME-005 영작 문장 완성         14문항
 *  - GAME-006 단어 뜻 객관식         12문항 + 독해 (영고 단어 빠르게 맞히기 계열)
 *  - GAME-007 그림·단어 카드 고르기   16~24문항 (영고 이미지 단어 맞추기)
 *  - GAME-008 카드 뒤집기            12문항  (영고 카드 뒤집기)
 *  - GAME-009 듣고 정답 선택         16문항
 *  - GAME-010 시간 제한 퀴즈         12문항  (영고 시간 제한 퀴즈)
 *  - GAME-011 동의어 찾기            10~12문항 (영고 동의어 찾기)
 *  - GAME-012 문맥에 맞는 단어 찾기   10문항  (영고 문맥에 맞는 단어 찾기)
 *  - GAME-013 문장 패턴 바꾸기        12문항  (영고 문장 패턴 바꾸기)
 *  - GAME-014 문장 패턴 훈련          10문항  (영고 문장 패턴 훈련)
 *  - GAME-015 문장 늘리기            10문항  (영고 문장 늘리기)
 *  - GAME-016 모의고사               10문항  (영고 모의고사)
 *  - GAME-017 따라 말하기            10문항  (영고 따라 말하기)
 *  - GAME-018 단어 빠르게 맞히기      12문항  (영고 단어 빠르게 맞히기)
 *
 * 데이터 파일은 src/data/questionBank/*.js 이며, 시드(seedData.js)·검증 스크립트·
 * 화면(학생/원장/본사/공개 홈페이지)이 모두 이 모듈을 통해서만 문항을 읽는다.
 */
import {
  LEVEL_TAGS,
  LEVEL_META,
  LEVEL_GROUPS,
  SCHOOL_LEVEL_TAGS,
  TEXTBOOK_TAGS,
  LEGACY_LEVEL,
} from './questionBank/levels.js';
import ELEMENTARY from './questionBank/elementary.js';
import MIDDLE from './questionBank/middle.js';
import { EXTRA, BASE_LEVEL_OF } from './questionBank/extraGames.js';
import HIGH from './questionBank/high.js';
import SUNEUNG from './questionBank/suneung.js';
import TEXTBOOK_ELEMENTARY from './questionBank/textbookElementary.js';
import TEXTBOOK_SUNEUNG from './questionBank/textbookSuneung.js';
import { QUESTION_BANK_VERSION } from './questionBank/version.js';
import { pictureFor } from './pictureCards.js';
import { naturalVariants } from '../lib/answerCheck.js';

export {
  LEVEL_TAGS,
  LEVEL_META,
  LEVEL_GROUPS,
  SCHOOL_LEVEL_TAGS,
  TEXTBOOK_TAGS,
  LEGACY_LEVEL,
  QUESTION_BANK_VERSION,
};

const POOLS = {
  초등: ELEMENTARY,
  중등: MIDDLE,
  고등: HIGH,
  수능: SUNEUNG,
  '초등 교재용': TEXTBOOK_ELEMENTARY,
  '수능시험 교재용': TEXTBOOK_SUNEUNG,
};

/** 코스별 게임 문항 배분 (학교 4개 코스 258문항 / 교재 2개 코스 222문항) */
export const COURSE_GAME_COUNTS = {
  'GAME-001': 24,
  'GAME-002': 24,
  'GAME-003': 30, // 문법 = 풀 전체(20 → 30)
  'GAME-004': 16,
  'GAME-005': 14,
  'GAME-006': 28, // 단어 뜻 12 + 독해 전체(최대 16)
  'GAME-007': 24, // 그림·단어 카드 = 풀 전체(16 → 24)
  'GAME-008': 12, // 카드 뒤집기 (단어 12개)
  'GAME-009': 16,
  'GAME-010': 12, // 시간 제한 퀴즈 (단어 12개)
  'GAME-011': 10, // 동의어 찾기 (코스 콘텐츠)
  'GAME-012': 10, // 문맥에 맞는 단어 (코스 콘텐츠)
  'GAME-013': 12, // 문장 패턴 바꾸기 (패턴 2종 × 단어 6개)
  'GAME-014': 10, // 문장 패턴 훈련 (늘리기 5단계 × 2세트)
  'GAME-015': 10, // 문장 늘리기 (늘리기 5단계 × 2세트)
  'GAME-016': 10, // 모의고사 (문법 4 + 독해 3 + 동의어 3)
  'GAME-017': 10, // 따라 말하기 (문장 10개)
  'GAME-018': 12, // 단어 빠르게 맞추기 (단어 12개)
};

/** GAME-006에서 뜻 객관식으로 쓰는 단어 수 (나머지는 독해) */
const WORD_MC_COUNT = 12;

export const QUESTIONS_PER_COURSE = Object.values(COURSE_GAME_COUNTS).reduce((a, b) => a + b, 0);

const GAME_META = {
  'GAME-001': { type: 'WORD_TYPING', category: 'VOCABULARY' },
  'GAME-002': { type: 'SPELLING', category: 'VOCABULARY' },
  'GAME-003': { type: 'GRAMMAR_FILL', category: 'GRAMMAR' },
  'GAME-004': { type: 'SENTENCE_ORDER', category: 'SENTENCE' },
  'GAME-005': { type: 'SENTENCE_BUILD', category: 'SENTENCE' },
  'GAME-006': { type: 'MULTIPLE_CHOICE', category: 'VOCABULARY' },
  'GAME-007': { type: 'VISUAL_CHOICE', category: 'VISUAL' },
  'GAME-008': { type: 'CARD_MATCH', category: 'VOCABULARY' },
  'GAME-009': { type: 'LISTENING_CHOICE', category: 'LISTENING' },
  'GAME-010': { type: 'TIMED_CHOICE', category: 'VOCABULARY' },
  'GAME-011': { type: 'SYNONYM_CHOICE', category: 'VOCABULARY' },
  'GAME-012': { type: 'CONTEXT_CHOICE', category: 'VOCABULARY' },
  'GAME-013': { type: 'SENTENCE_BUILD', category: 'SENTENCE' },
  'GAME-014': { type: 'SENTENCE_ORDER', category: 'SENTENCE' },
  'GAME-015': { type: 'SENTENCE_BUILD', category: 'SENTENCE' },
  'GAME-016': { type: 'MOCK_CHOICE', category: 'GRAMMAR' },
  'GAME-017': { type: 'SPEAK_REPEAT', category: 'SPEAKING' },
  'GAME-018': { type: 'SPEED_CHOICE', category: 'VOCABULARY' },
};

export const GAME_CODES = Object.keys(GAME_META);

function slice(list, start, count) {
  return list.slice(start, start + count);
}

/** 뜻이 겁치는 단어 — 오답 보기에 쓰면 정답이 둘처럼 보이므로 서로 제외한다. */
const MEANING_CONFLICTS = {
  '널리 퍼진': ['어디에나 있는'],
  '어디에나 있는': ['널리 퍼진'],
  '능가하다': ['앞서다'],
  '앞서다': ['능가하다'],
};

/** 단어 목록에서 정답 뜻과 겹치지 않는 오답 뜻 3개 (회전 시작점으로 보기 조합을 분산) */
function otherMeanings(words, answerKo, count, start = 0) {
  const out = [];
  const avoid = MEANING_CONFLICTS[answerKo] || [];
  for (let k = 0; out.length < count && k < words.length + avoid.length; k += 1) {
    const w = words[(start + k) % words.length];
    if (w.ko === answerKo) continue;
    if (avoid.includes(w.ko)) continue;
    if (out.includes(w.ko)) continue;
    out.push(w.ko);
  }
  return out;
}

/** 문장 목록에서 정답 우리말과 겹치지 않는 오답 3개 */
function otherSentences(sentences, answerKo, count, start = 0) {
  const out = [];
  for (let k = 0; out.length < count && k < sentences.length; k += 1) {
    const s = sentences[(start + k) % sentences.length];
    if (s.ko === answerKo) continue;
    if (out.includes(s.ko)) continue;
    out.push(s.ko);
  }
  return out;
}

/**
 * 카드 뒤집기 한 바둑판의 짝 — 정답 단어 하나 + 같은 코스 어휘에서 뜻이 겹치지 않는 단어들.
 *  · 같은 영어 단어·같은 우리말 뜻이 두 장씩 나오면 정답이 둘로 보이므로 서로 제외한다.
 *  · 정답의 우리말과 뜻이 겹치는 단어(MEANING_CONFLICTS)도 뺀다.
 * @param {Array<{en:string,ko:string}>} words 코스 어휘 뱅크
 * @param {number} targetIndex 정답 단어의 위치
 * @param {number} count 짝 수 (기본 4쌍 = 8장)
 */
function cardPairsFor(words, targetIndex, count = 4) {
  const target = words[targetIndex];
  if (!target?.en || !target?.ko) return [];
  const pairs = [{ en: target.en, ko: target.ko }];
  const usedEn = new Set([String(target.en).toLowerCase()]);
  const usedKo = new Set([target.ko]);
  const avoid = MEANING_CONFLICTS[target.ko] || [];
  const step = 7; // 어휘 뱅크를 건너뛰며 고른다 — 이웃 단어만 나오지 않게
  for (let k = 1; k <= words.length && pairs.length < count; k += 1) {
    const w = words[(targetIndex + k * step) % words.length];
    if (!w?.en || !w?.ko) continue;
    const en = String(w.en).toLowerCase();
    if (usedEn.has(en) || usedKo.has(w.ko) || avoid.includes(w.ko)) continue;
    usedEn.add(en);
    usedKo.add(w.ko);
    pairs.push({ en: w.en, ko: w.ko });
  }
  return pairs;
}

function spellingHint(word) {
  const letters = word.split('');
  return letters.map((ch, i) => (i === 0 || i === letters.length - 1 ? ch : '_')).join(' ');
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * 영작·어순 채점에서 함께 인정할 자연스러운 다른 표현.
 *  · 축약형 ↔ 풀어 쓴 형태(I'm ↔ I am, don't ↔ do not)를 자동으로 만들어 넣는다.
 *  · 문항 데이터에 alt 목록이 있으면 그것도 함께 인정한다.
 */
function acceptedAnswersFor(item) {
  const list = [...(Array.isArray(item?.alt) ? item.alt : []), ...naturalVariants(item?.en)];
  const uniq = [];
  for (const value of list) {
    const v = String(value || '').trim();
    if (!v) continue;
    if (v === String(item?.en || '').trim()) continue;
    if (uniq.some((x) => x.toLowerCase() === v.toLowerCase())) continue;
    uniq.push(v);
  }
  return uniq;
}

function makeRow({ pool, gameCode, index, payload }) {
  return {
    id: `qb_${pool.key}_${gameCode.replace('GAME-', '')}_${pad(index + 1)}`,
    game_code: gameCode,
    question_type: GAME_META[gameCode].type,
    category: GAME_META[gameCode].category,
    level: LEGACY_LEVEL[pool.tag],
    level_tag: pool.tag,
    owner_type: 'GLOBAL',
    academy_id: null,
    status: 'ACTIVE',
    source_type: 'MANUAL',
    image_url: '',
    audio_url: '',
    extra_data: null,
    ...payload,
  };
}

function withUnit(payload, item) {
  if (!item?.unit) return payload;
  return { ...payload, extra_data: { ...(payload.extra_data || {}), unit: item.unit } };
}

/**
 * 한 코스의 18종 게임 문제 150개를 만든다.
 * @param {string} levelTag 초등 | 중등 | 고등 | 수능 | 초등 교재용 | 수능시험 교재용
 */
export function buildLevelQuestions(levelTag) {
  const pool = POOLS[levelTag];
  if (!pool) return [];
  const { words, sentences, grammar, visual, reading } = pool;
  const rows = [];

  // GAME-001 단어 타이핑 — 우리말 보고 영어 입력 (24)
  slice(words, 0, COURSE_GAME_COUNTS['GAME-001']).forEach((w, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-001',
        index: i,
        payload: withUnit(
          {
            question_text: w.ko,
            answer: w.en,
            explanation: `${w.en} = ${w.ko} · ${w.en.length}글자`,
            extra_data: { word_length: w.en.length },
          },
          w
        ),
      })
    );
  });

  // GAME-002 스펠링 챌린지 (24)
  slice(words, 24, COURSE_GAME_COUNTS['GAME-002']).forEach((w, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-002',
        index: i,
        payload: withUnit(
          {
            question_text: w.ko,
            answer: w.en,
            explanation: `${w.en} = ${w.ko} · 첫 글자 ${w.en[0]}, ${w.en.length}글자`,
            extra_data: { hint: spellingHint(w.en), word_length: w.en.length },
          },
          w
        ),
      })
    );
  });

  // GAME-003 문법 빈칸 (20)
  grammar.forEach((g, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-003',
        index: i,
        payload: withUnit(
          {
            question_text: g.text,
            answer: g.answer,
            option_1: g.options[0],
            option_2: g.options[1],
            option_3: g.options[2],
            option_4: g.options[3],
            explanation: g.note,
          },
          g
        ),
      })
    );
  });

  // GAME-004 문장 어순 배열 (16)
  slice(sentences, 0, COURSE_GAME_COUNTS['GAME-004']).forEach((s, i) => {
    const accepted = acceptedAnswersFor(s);
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-004',
        index: i,
        payload: withUnit(
          {
            question_text: s.ko,
            answer: s.en,
            explanation: `정답: ${s.en}`,
            extra_data: {
              tokens: s.en.split(' '),
              ...(accepted.length ? { accepted_answers: accepted } : {}),
            },
          },
          s
        ),
      })
    );
  });

  // GAME-005 영작 문장 완성 (14)
  slice(sentences, 16, COURSE_GAME_COUNTS['GAME-005']).forEach((s, i) => {
    const accepted = acceptedAnswersFor(s);
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-005',
        index: i,
        payload: withUnit(
          {
            question_text: s.ko,
            answer: s.en,
            explanation: `정답: ${s.en}`,
            extra_data: {
              word_count: s.en.split(' ').length,
              ...(accepted.length ? { accepted_answers: accepted } : {}),
            },
          },
          s
        ),
      })
    );
  });

  // GAME-006 단어 뜻 객관식 (12) + 독해 (8)
  let g6 = 0;
  slice(words, 48, WORD_MC_COUNT).forEach((w, i) => {
    const options = [w.ko, ...otherMeanings(words, w.ko, 3, 48 + i * 5)];
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-006',
        index: g6,
        payload: withUnit(
          {
            question_text: `${w.en}의 뜻은?`,
            answer: w.ko,
            option_1: options[0],
            option_2: options[1],
            option_3: options[2],
            option_4: options[3],
            explanation: `${w.en} = ${w.ko}`,
          },
          w
        ),
      })
    );
    g6 += 1;
  });
  reading.forEach((r) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-006',
        index: g6,
        payload: withUnit(
          {
            question_text: r.prompt,
            answer: r.answer,
            option_1: r.options[0],
            option_2: r.options[1],
            option_3: r.options[2],
            option_4: r.options[3],
            explanation: r.note,
            extra_data: { passage: r.passage },
          },
          r
        ),
      })
    );
    g6 += 1;
  });

  // GAME-007 그림·단어 카드 보고 고르기 (16)
  visual.forEach((v, i) => {
    // 카드가 영어 단어여도(유의어 문항) 그림을 붙여 "그림 보고 고르기" 형태로 낸다.
    const picture = pictureFor(v.card);
    const isEmojiCard = picture.fromEmoji;
    // 그림(이모지)만으로는 뜻이 하나로 정해지지 않는 상위 코스 문항이 있다
    // (예: 🤔 → believable 도 confusing 도 그럴듯함 — 뮤즈 검수 FAIL).
    // 그럴 때는 카드의 우리말 뜻을 괄호 힌트로 함께 보여 줘 정답을 하나로 정한다.
    // 문항에 hint 가 따로 있으면 그것을 먼저 쓴다 — 해설의 괄호 뜻이 그림·정답과 어긋날 때
    // (예: 🛑 prevent → 정답 stop 인데 '예방하다'가 힌트로 나오면 정답을 고를 수 없다 — 뮤즈 검수 FAIL).
    const glossMatch = /[(（]([^()（）]+)[)）]\s*$/.exec(String(v.note || ''));
    const gloss = !isEmojiCard ? (String(v.hint || '').trim() || (glossMatch ? glossMatch[1].trim() : '')) : '';
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-007',
        index: i,
        payload: withUnit(
          {
            question_text: isEmojiCard
              ? '그림에 알맞은 영어 단어는?'
              : gloss
                ? `그림과 가장 잘 어울리는 표현은? (힌트: ${gloss})`
                : '그림이 나타내는 뜻과 가장 가까운 표현은?',
            answer: v.answer,
            option_1: v.options[0],
            option_2: v.options[1],
            option_3: v.options[2],
            option_4: v.options[3],
            explanation: v.note,
            extra_data: {
              card: picture.emoji,
              is_emoji: true,
              ...(isEmojiCard ? {} : { word_card: v.card }),
            },
          },
          v
        ),
      })
    );
  });

  // ── 영고에서 옮긴 게임 10종 ─────────────────────────────────
  const extra = EXTRA[BASE_LEVEL_OF[levelTag]] || EXTRA['초등'];

  // GAME-008 카드 뒤집기 (12) — 4쌍(8장) 바둑판을 뒤집어 '영어 ↔ 우리말' 짝을 모두 맞춘다.
  //  2026-12-17 성헌님 지적: 예전에는 2쌍(4장)만 깔고 상단에 정답 우리말('그리다')을 띄워
  //  영어 학원인데 한국어 답이 먼저 보였고, 카드 뒤집기(짝 맞추기)가 아니라 1쌍만 찾으면 끝났다.
  //  → 같은 코스 어휘에서 뜻이 겹치지 않는 단어를 채워 항상 4쌍=8장, 제한 시간도 8장에 맞게 45초.
  slice(words, 48, COURSE_GAME_COUNTS['GAME-008']).forEach((w, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-008',
        index: i,
        payload: withUnit(
          {
            question_text: w.ko,
            answer: w.en,
            explanation: `${w.ko} = ${w.en}`,
            extra_data: {
              seconds: 45,
              pairs: cardPairsFor(words, 48 + i, 4),
            },
          },
          w
        ),
      })
    );
  });

  // GAME-010 시간 제한 퀴즈 (12) — 10초 안에 뜻 고르기
  slice(words, 12, COURSE_GAME_COUNTS['GAME-010']).forEach((w, i) => {
    const options = [w.ko, ...otherMeanings(words, w.ko, 3, 12 + i * 3)];
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-010',
        index: i,
        payload: withUnit(
          {
            question_text: `${w.en}의 뜻은?`,
            answer: w.ko,
            option_1: options[0],
            option_2: options[1],
            option_3: options[2],
            option_4: options[3],
            explanation: `${w.en} = ${w.ko}`,
            extra_data: { seconds: 10 },
          },
          w
        ),
      })
    );
  });

  // GAME-011 동의어 찾기 — 문맥 문장 속 빈칸에, 제시어와 뜻이 가장 가까운 단어를 넣는다.
  //  (뮤즈 검수 FAIL: 문맥 없이 유의어와 반의어가 나란히 있어 어떤 보기도 자연스러웠다 → 문맥 문장 필수)
  extra.synonyms.slice(0, COURSE_GAME_COUNTS['GAME-011']).forEach((s, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-011',
        index: i,
        payload: {
          question_text: s.sentence
            ? `${s.sentence} — 빈칸에 ${s.word}(${s.ko})와 뜻이 가장 가까운 단어를 넣으세요.`
            : `${s.word} (${s.ko})와 뜻이 가장 가까운 단어는?`,
          answer: s.answer,
          option_1: s.answer,
          option_2: s.distractors[0],
          option_3: s.distractors[1],
          option_4: s.distractors[2],
          explanation: `${s.word} = ${s.ko} · ${s.answer}와 뜻이 비슷합니다.`,
          extra_data: { word: s.word, word_ko: s.ko, ...(s.sentence ? { sentence: s.sentence } : {}) },
        },
      })
    );
  });

  // GAME-012 문맥에 맞는 단어 찾기 — 우리말 뜻이 주어지므로 정답은 하나만 성립한다
  extra.context.slice(0, COURSE_GAME_COUNTS['GAME-012']).forEach((c, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-012',
        index: i,
        payload: {
          question_text: c.sentence,
          answer: c.answer,
          option_1: c.answer,
          option_2: c.distractors[0],
          option_3: c.distractors[1],
          option_4: c.distractors[2],
          explanation: `${c.ko} → ${c.answer}`,
          extra_data: { translation: c.ko },
        },
      })
    );
  });

  // GAME-013 문장 패턴 바꾸기 — 패턴에 단어를 넣어 문장을 직접 쓴다
  let p13 = 0;
  extra.patterns.forEach((p) => {
    p.words.forEach((w) => {
      if (p13 >= COURSE_GAME_COUNTS['GAME-013']) return;
      const answer = p.pattern.replace('___', w.en);
      rows.push(
        makeRow({
          pool,
          gameCode: 'GAME-013',
          index: p13,
          payload: {
            question_text: `패턴 「${p.pattern}」에 '${w.ko}'를 넣어 문장을 완성하세요.`,
            answer,
            explanation: `${p.pattern} → ${answer} · ${w.ko}`,
            extra_data: {
              pattern: p.pattern,
              word: w.en,
              word_ko: w.ko,
              word_count: answer.replace(/[.,]$/, '').split(' ').length,
            },
          },
        })
      );
      p13 += 1;
    });
  });

  // GAME-014 문장 패턴 훈련 — 단계별 문장을 단어 카드로 조합한다
  const expandSteps = extra.expansions.flatMap((e) => e.steps);
  expandSteps.slice(0, COURSE_GAME_COUNTS['GAME-014']).forEach((s, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-014',
        index: i,
        payload: {
          question_text: s.ko,
          answer: s.en,
          explanation: `정답: ${s.en}`,
          extra_data: { tokens: s.en.replace(/[.,]$/, '').split(' ') },
        },
      })
    );
  });

  // GAME-015 문장 늘리기 — 앞 문장을 보고 한 단계 더 긴 문장을 직접 쓴다
  expandSteps.slice(1, COURSE_GAME_COUNTS['GAME-015'] + 1).forEach((s, i) => {
    const prev = expandSteps[i];
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-015',
        index: i,
        payload: {
          question_text: s.ko,
          answer: s.en,
          explanation: `앞 문장 ${prev.en} → ${s.en}`,
          extra_data: { prev_en: prev.en, prev_ko: prev.ko, word_count: s.en.replace(/[.,]$/, '').split(' ').length },
        },
      })
    );
  });

  // GAME-016 모의고사 — 문법·독해·동의어를 한 판에 섞는다
  {
    let g16 = 0;
    grammar.slice(0, 4).forEach((g) => {
      rows.push(
        makeRow({
          pool,
          gameCode: 'GAME-016',
          index: g16,
          payload: withUnit(
            {
              question_text: g.text,
              answer: g.answer,
              option_1: g.options[0],
              option_2: g.options[1],
              option_3: g.options[2],
              option_4: g.options[3],
              explanation: g.note,
              extra_data: { section: '문법', seconds: 600 },
            },
            g
          ),
        })
      );
      g16 += 1;
    });
    reading.slice(0, 3).forEach((r) => {
      rows.push(
        makeRow({
          pool,
          gameCode: 'GAME-016',
          index: g16,
          payload: withUnit(
            {
              question_text: r.prompt,
              answer: r.answer,
              option_1: r.options[0],
              option_2: r.options[1],
              option_3: r.options[2],
              option_4: r.options[3],
              explanation: r.note,
              extra_data: { section: '독해', passage: r.passage, seconds: 600 },
            },
            r
          ),
        })
      );
      g16 += 1;
    });
    extra.synonyms.slice(0, 3).forEach((s) => {
      rows.push(
        makeRow({
          pool,
          gameCode: 'GAME-016',
          index: g16,
          payload: {
            question_text: `${s.word} (${s.ko})와 뜻이 가장 가까운 단어는?`,
            answer: s.answer,
            option_1: s.answer,
            option_2: s.distractors[0],
            option_3: s.distractors[1],
            option_4: s.distractors[2],
            explanation: `${s.word} = ${s.ko} · ${s.answer}와 뜻이 비슷합니다.`,
            extra_data: { section: '어휘', seconds: 600 },
          },
        })
      );
      g16 += 1;
    });
  }

  // GAME-017 따라 말하기 — 짧은 문장부터 고른다 (따라 말하기에 알맞은 길이)
  const speakPool = [
    ...sentences.filter((s) => s.en.replace(/[.,!?]$/, '').split(' ').length <= 12),
    ...sentences.filter((s) => s.en.replace(/[.,!?]$/, '').split(' ').length > 12),
  ];
  speakPool.slice(0, COURSE_GAME_COUNTS['GAME-017']).forEach((s, i) => {
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-017',
        index: i,
        payload: withUnit(
          {
            question_text: s.en,
            answer: s.en,
            explanation: `${s.en} = ${s.ko}`,
            extra_data: { speak_text: s.en, speak_lang: 'en-US', ko: s.ko },
          },
          s
        ),
      })
    );
  });

  // GAME-018 단어 빠르게 맞히기 (12) — 7초 안에 뜻 고르기
  slice(words, 36, COURSE_GAME_COUNTS['GAME-018']).forEach((w, i) => {
    const options = [w.ko, ...otherMeanings(words, w.ko, 3, 36 + i * 4)];
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-018',
        index: i,
        payload: withUnit(
          {
            question_text: `${w.en}의 뜻은?`,
            answer: w.ko,
            option_1: options[0],
            option_2: options[1],
            option_3: options[2],
            option_4: options[3],
            explanation: `${w.en} = ${w.ko}`,
            extra_data: { seconds: 7 },
          },
          w
        ),
      })
    );
  });

  // GAME-009 듣고 정답 선택 (16)
  slice(sentences, 30, COURSE_GAME_COUNTS['GAME-009']).forEach((s, i) => {
    const options = [s.ko, ...otherSentences(sentences, s.ko, 3, 30 + i * 5)];
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-009',
        index: i,
        payload: withUnit(
          {
            question_text: '음성을 듣고 문장의 뜻으로 가장 알맞은 것을 고르세요.',
            answer: s.ko,
            option_1: options[0],
            option_2: options[1],
            option_3: options[2],
            option_4: options[3],
            explanation: `재생된 문장: ${s.en}`,
            extra_data: { speak_text: s.en, speak_lang: 'en-US' },
          },
          s
        ),
      })
    );
  });

  return rows;
}

/**
 * 카드 뒤집기(GAME-008) 보충용 어휘 짝.
 *  · 화면(GameRunner)이 옛 2쌍짜리 문항이나 서버에 저장된 옛 문제를 열어도
 *    항상 4쌍=8장 바둑판이 되도록 같은 코스 어휘에서 중복 없는 짝을 채워 준다.
 * @param {string} levelTag 초등 | 중등 | 고등 | 수능 | 초등 교재용 | 수능시험 교재용
 * @param {Array<{en:string,ko:string}>} exclude 이미 깔린 짝
 * @param {number} count 채울 짝 수
 * @param {string} seed 시작 위치를 돌리는 값(문항 id 등) — 문항마다 다른 단어가 나오게
 */
export function vocabPairsFor(levelTag, exclude = [], count = 4, seed = '') {
  const pool = POOLS[levelTag] || POOLS['중등'] || POOLS['초등'];
  if (!pool || !Array.isArray(pool.words) || count <= 0) return [];
  const usedEn = new Set();
  const usedKo = new Set();
  (Array.isArray(exclude) ? exclude : []).forEach((p) => {
    if (p?.en) usedEn.add(String(p.en).toLowerCase());
    if (p?.ko) usedKo.add(String(p.ko));
  });
  const seedText = String(seed || '');
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) hash = (hash * 31 + seedText.charCodeAt(i)) % 9973;
  const start = hash % pool.words.length;
  const out = [];
  for (let k = 0; k < pool.words.length && out.length < count; k += 1) {
    const w = pool.words[(start + k) % pool.words.length];
    if (!w?.en || !w?.ko) continue;
    const en = String(w.en).toLowerCase();
    if (usedEn.has(en) || usedKo.has(w.ko)) continue;
    usedEn.add(en);
    usedKo.add(w.ko);
    out.push({ en: w.en, ko: w.ko });
  }
  return out;
}

/** 6개 코스 전체 문제(실제 생성 수) */
export function buildLevelQuestionsAll() {
  return LEVEL_TAGS.flatMap((tag) => buildLevelQuestions(tag));
}

/** 하위 호환 이름 */
export const buildAllQuestions = buildLevelQuestionsAll;

let countCache = null;

/** 코스 × 게임별 문항 수 */
export function levelGameCounts() {
  if (countCache) return countCache;
  const out = {};
  LEVEL_TAGS.forEach((tag) => {
    out[tag] = {};
    buildLevelQuestions(tag).forEach((row) => {
      out[tag][row.game_code] = (out[tag][row.game_code] || 0) + 1;
    });
  });
  countCache = out;
  return out;
}

/** 코스별 문항 수 */
export function levelCounts() {
  const out = {};
  LEVEL_TAGS.forEach((tag) => {
    out[tag] = buildLevelQuestions(tag).length;
  });
  return out;
}

/** 원장·본사 문제 관리용 게임별 코스별 통계 */
export function courseGameMatrix() {
  const counts = levelGameCounts();
  const games = {};
  GAME_CODES.forEach((code) => {
    games[code] = {};
    LEVEL_TAGS.forEach((tag) => {
      games[code][tag] = counts[tag]?.[code] || 0;
    });
  });
  return games;
}
