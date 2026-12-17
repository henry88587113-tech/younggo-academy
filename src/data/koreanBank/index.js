/**
 * koreanBank/index.js — 플레이온 한국어 트랙 문제은행 (말문클릭 이식분)
 *
 * · 원본 데이터: ./imported.js (scripts/import-korean-bank.mjs 가 말문클릭에서 옮겨 온 파일)
 * · 여기서 플레이온 문제 모양(question_text / option_1~4 / answer / extra_data)으로 바꾸고
 *   모든 문항에 **track: 'ko'** 를 붙인다. 영어 가맹점에는 이 트랙 문항이 절대 내려가지 않는다.
 * · 게임 코드(한국어 트랙 전용 — 영어 18종과 코드가 겹치지 않는다)
 *     KG-001  한국어 4지선다 (방탈출 4지선다 466 + TOPIK 읽기 71)
 *     KG-002  한국어 단어 타이핑 (미션 타이핑 30)
 *     KG-003  한국어 문장 어순 (미션 어순 30)
 * · 이 파일은 화면 없이 순수 데이터·함수만 둔다 — 학생 화면·2중 검수 스크립트·qa-gate 가 함께 쓴다.
 */
import {
  KOREAN_BANK_SOURCE,
  KOREAN_ESCAPE_QUESTIONS,
  KOREAN_ESCAPE_MISSIONS,
  KOREAN_TOPIK_QUESTIONS,
} from './imported.js';

export const KOREAN_BANK_VERSION = 'ko-2026-12-17.1';
export const KOREAN_BANK_SOURCE_META = KOREAN_BANK_SOURCE;
export const KOREAN_TRACK = 'ko';

/** 한국어 트랙 레벨 — 말문클릭 원본의 난이도(초급·중급·고급)와 TOPIK 급수를 그대로 쓴다 */
export const KOREAN_LEVELS = [
  { id: '초급', label: '한국어 초급', hint: '왕초보 · 생활 단어와 짧은 문장', emoji: '🌱' },
  { id: '중급', label: '한국어 중급', hint: '문법·조사·생활 표현', emoji: '🌿' },
  { id: '고급', label: '한국어 고급', hint: '맞춤법·관용 표현', emoji: '🌳' },
  { id: 'TOPIK I', label: 'TOPIK I (1~2급)', hint: 'TOPIK 읽기 초급 유형', emoji: '📘' },
  { id: 'TOPIK II', label: 'TOPIK II (3~6급)', hint: 'TOPIK 읽기 중·고급 유형', emoji: '📕' },
];

export const KOREAN_LEVEL_IDS = KOREAN_LEVELS.map((l) => l.id);

/** 한국어 트랙 게임 3종 */
export const KOREAN_GAMES = [
  {
    code: 'KG-001',
    name: '한국어 4지선다',
    emoji: '🎯',
    description: '어휘·문법·조사·맞춤법·생활 한국어·TOPIK 읽기를 4지선다로 풉니다.',
  },
  {
    code: 'KG-002',
    name: '한국어 단어 타이핑',
    emoji: '⌨️',
    description: '뜻(또는 영어 단어)을 보고 알맞은 한국어 단어를 직접 씁니다.',
  },
  {
    code: 'KG-003',
    name: '한국어 문장 어순',
    emoji: '🧱',
    description: '흐트러진 단어 칩을 눌러 바른 한국어 문장을 만듭니다.',
  },
];

export const KOREAN_GAME_CODES = KOREAN_GAMES.map((g) => g.code);

const TOPIK_LEVEL_LABEL = { topik1: 'TOPIK I', topik2: 'TOPIK II' };
const TOPIK_TYPE_LABEL = {
  vocab: 'TOPIK 어휘·문법',
  blank: 'TOPIK 빈칸',
  order: 'TOPIK 어순',
  main: 'TOPIK 중심 생각',
  match: 'TOPIK 내용 일치',
};

function optionsOf(list) {
  const out = {};
  list.slice(0, 4).forEach((opt, i) => { out[`option_${i + 1}`] = String(opt); });
  return out;
}

function row(part) {
  return {
    track: KOREAN_TRACK,
    owner_type: 'GLOBAL',
    status: 'ACTIVE',
    source_type: 'KOREAN_BANK',
    level: part.level,
    level_tag: part.level_tag,
    ...optionsOf(part.options || []),
    ...part.fields,
  };
}

/* ── ① 방탈출 4지선다 466 → KG-001 ───────────────────────────── */
const escapeRows = KOREAN_ESCAPE_QUESTIONS.map((q) => row({
  level: q.level,
  level_tag: q.level,
  options: q.options,
  fields: {
    id: `ko-e-${q.id}`,
    game_code: 'KG-001',
    question_type: 'MULTIPLE_CHOICE',
    category: q.category || '생활 한국어',
    question_text: q.question,
    answer: q.answer,
    explanation: q.why,
    extra_data: { source: 'korean-click-flow/escape', source_id: q.id, category: q.category || '' },
  },
}));

/* ── ② 미션 타이핑 30 → KG-002 · 미션 어순 30 → KG-003 ───────── */
const missionRows = KOREAN_ESCAPE_MISSIONS.map((q) => {
  if (q.type === 'order') {
    return row({
      level: q.level,
      level_tag: q.level,
      fields: {
        id: `ko-m-${q.id}`,
        game_code: 'KG-003',
        question_type: 'SENTENCE_ORDER',
        category: '문장 어순',
        question_text: q.prompt,
        answer: q.answer,
        explanation: q.why,
        extra_data: {
          source: 'korean-click-flow/mission',
          source_id: q.id,
          tokens: q.tokens,
          display_answer: q.display_answer || q.answer,
        },
      },
    });
  }
  return row({
    level: q.level,
    level_tag: q.level,
    fields: {
      id: `ko-m-${q.id}`,
      game_code: 'KG-002',
      question_type: 'WORD_TYPING',
      category: '단어 타이핑',
      question_text: q.prompt,
      answer: q.answer,
      explanation: q.why,
      extra_data: {
        source: 'korean-click-flow/mission',
        source_id: q.id,
        hint: q.hint || '',
        accepted_answers: q.accept || [],
      },
    },
  });
});

/* ── ③ TOPIK 71 → KG-001(선택형) · KG-003(어순) ───────────────── */
const topikRows = KOREAN_TOPIK_QUESTIONS.map((q) => {
  const levelTag = TOPIK_LEVEL_LABEL[q.level] || 'TOPIK I';
  if (q.type === 'order') {
    return row({
      level: levelTag,
      level_tag: levelTag,
      fields: {
        id: `ko-t-${q.id}`,
        game_code: 'KG-003',
        question_type: 'SENTENCE_ORDER',
        category: TOPIK_TYPE_LABEL.order,
        question_text: q.question,
        answer: q.answer,
        explanation: q.why,
        extra_data: {
          source: 'korean-click-flow/topik',
          source_id: q.id,
          tokens: q.tokens,
          display_answer: q.answer,
        },
      },
    });
  }
  return row({
    level: levelTag,
    level_tag: levelTag,
    options: q.options,
    fields: {
      id: `ko-t-${q.id}`,
      game_code: 'KG-001',
      question_type: 'MULTIPLE_CHOICE',
      category: TOPIK_TYPE_LABEL[q.type] || 'TOPIK',
      question_text: q.question,
      answer: q.answer,
      explanation: q.why,
      extra_data: {
        source: 'korean-click-flow/topik',
        source_id: q.id,
        ...(q.passage ? { passage: q.passage } : {}),
      },
    },
  });
});

/** 한국어 트랙 전체 문항 — 모두 track: 'ko' */
export const KOREAN_QUESTIONS = [...escapeRows, ...missionRows, ...topikRows];

/** 통계 — 화면·검수·게이트가 같은 숫자를 본다 */
export function koreanBankStats() {
  const byLevel = {};
  const byGame = {};
  for (const q of KOREAN_QUESTIONS) {
    byLevel[q.level_tag] = (byLevel[q.level_tag] || 0) + 1;
    byGame[q.game_code] = (byGame[q.game_code] || 0) + 1;
  }
  return { total: KOREAN_QUESTIONS.length, byLevel, byGame, source: KOREAN_BANK_SOURCE_META.counts };
}

/** 특정 게임·레벨의 문항 (없으면 레벨 무시) */
export function koreanQuestionsFor(gameCode, levelTag) {
  const byGame = KOREAN_QUESTIONS.filter((q) => q.game_code === gameCode);
  if (!levelTag) return byGame;
  const byLevel = byGame.filter((q) => q.level_tag === levelTag);
  return byLevel.length ? byLevel : byGame;
}
