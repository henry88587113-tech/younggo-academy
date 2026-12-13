/**
 * questionBank.js — 플레이온 문제 은행 생성기.
 *
 * 6개 코스(초등·중등·고등·수능·초등 교재용·수능시험 교재용) × 8종 게임.
 * 2026-12-14 방탈출용 4개 코스(초등·중등·고등·수능)에 문법 +10 · 그림·단어 카드 +8 · 독해 +8 씩 보강.
 * 모든 정답·보기·해설은 코스 데이터 파일에서만 나온다.
 *
 *  - GAME-001 영어 단어 타이핑      24문항
 *  - GAME-002 단어 스펠링 챌린지    24문항
 *  - GAME-003 문법 빈칸 채우기      20문항
 *  - GAME-004 문장 어순 배열        16문항
 *  - GAME-005 영작 문장 완성        14문항
 *  - GAME-006 단어 뜻 객관식        12문항 + 독해 8문항 = 20문항
 *  - GAME-007 그림·단어 카드 고르기 16문항
 *  - GAME-009 듣고 정답 선택        16문항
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

/** 코스별 게임 문항 배분 (합계 150) */
export const COURSE_GAME_COUNTS = {
  'GAME-001': 24,
  'GAME-002': 24,
  'GAME-003': 30, // 문법 = 풀 전체(20 → 30)
  'GAME-004': 16,
  'GAME-005': 14,
  'GAME-006': 28, // 단어 뜻 12 + 독해 전체(최대 16)
  'GAME-007': 24, // 그림·단어 카드 = 풀 전체(16 → 24)
  'GAME-009': 16,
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
  'GAME-009': { type: 'LISTENING_CHOICE', category: 'LISTENING' },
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
 * 한 코스의 8종 게임 문제 150개를 만든다.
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
    rows.push(
      makeRow({
        pool,
        gameCode: 'GAME-007',
        index: i,
        payload: withUnit(
          {
            question_text: isEmojiCard ? '그림에 알맞은 영어 단어는?' : '그림이 나타내는 뜻과 가장 가까운 표현은?',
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
