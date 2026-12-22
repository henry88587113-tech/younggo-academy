/**
 * demoTrial.js — 공개 홈페이지(본사 · 가맹점)의 "로그인 없는 18종 게임 체험" 로컬 엔진.
 *
 * 원칙
 *  1) 체험은 100% 브라우저 안에서 돈다. Firestore 읽기/쓰기 0회 → 비용 0원,
 *     GameSession · QuestionResult · 랭킹 컬렉션에 아무 것도 남기지 않는다.
 *  2) 문제는 이미 번들에 들어 있는 문제 은행(src/data/questionBank)에서만 고른다.
 *     → 실서버가 느리거나 꺼져 있어도 학부모·학생이 바로 1판을 끝낼 수 있다.
 *  3) 채점은 이 파일만 한다. 플레이 화면(GameRunner)에는 정답을 넘기지 않는다
 *     (정답은 이 모듈의 클로저 안에만 있다).
 *  4) 서버 채점(academySite_checkTrialAnswer)과 같은 기준: 대소문자·문장부호·중복 공백 무시.
 */
// 상대 경로로 불러온다 — 이 모듈은 노드 검수 스크립트(전수 점검·게이트)에서도 직접 import 한다.
import { buildLevelQuestions, LEVEL_TAGS } from '../data/questionBank.js';
import { GAME_CODES, GAME_META } from './gameMeta.js';
import { isAnswerAccepted, normalizeForCompare } from './answerCheck.js';
import { pickWordMeaningQuestions } from './gameQuestionFilter.js';

/** 한 판 체험 문항 수 (기본 5문항) */
export const DEMO_QUESTIONS_PER_ROUND = 5;

/** 코스 하나의 150문항을 한 번만 만든다 (문제 은행 생성은 순수 함수) */
const COURSE_CACHE = new Map();
function courseQuestions(level) {
  if (!COURSE_CACHE.has(level)) {
    COURSE_CACHE.set(level, buildLevelQuestions(level));
  }
  return COURSE_CACHE.get(level);
}

export function isDemoLevel(level) {
  return LEVEL_TAGS.includes(level);
}

export function isDemoGameCode(code) {
  return GAME_CODES.includes(code);
}

/**
 * 채점용 정규화 — lib/answerCheck.js 한 곳의 규칙을 그대로 쓴다.
 * (대소문자·문장부호·축약형 I'm ↔ I am · 영/미 철자 차이를 모두 흡수)
 */
export function normalizeAnswer(value, questionType = 'SENTENCE_BUILD') {
  return normalizeForCompare(value, questionType);
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 플레이 화면에 넘겨도 되는 필드만 (answer 는 절대 포함하지 않는다) */
function toPlayableQuestion(q) {
  return {
    id: q.id,
    game_code: q.game_code,
    question_type: q.question_type,
    category: q.category,
    level: q.level,
    level_tag: q.level_tag,
    question_text: q.question_text,
    option_1: q.option_1,
    option_2: q.option_2,
    option_3: q.option_3,
    option_4: q.option_4,
    explanation: q.explanation,
    extra_data: q.extra_data || null,
  };
}

/**
 * 체험 1판을 만든다.
 * @param {{level?:string, gameCode?:string, count?:number}} p
 * @returns {{level:string, gameCode:string, gameName:string, questions:Array, grade:Function}}
 */
export function buildDemoRound({ level = '중등', gameCode = 'GAME-001', count = DEMO_QUESTIONS_PER_ROUND, questionIds = null } = {}) {
  const safeLevel = isDemoLevel(level) ? level : '중등';
  const safeGame = isDemoGameCode(gameCode) ? gameCode : 'GAME-001';

  const bankAll = courseQuestions(safeLevel).filter((q) => q.game_code === safeGame);
  // '단어 뜻 객관식'(GAME-006)은 단어 뜻 문항만 낸다 — 독해 지문 문항이 섞이면 게임 이름과 어긋난다.
  // (뮤즈 자동검수 FAIL: 체험 게임 '단어 뜻 객관식' 중급 Q1 에 독해 문항·비슷한 부정문 보기)
  const bank = safeGame === 'GAME-006' ? pickWordMeaningQuestions(bankAll) : bankAll;
  // 새로고침 이어하기 — 저장된 문제 id 순서가 있으면 같은 문제를 같은 순서로 다시 세운다.
  const restored = Array.isArray(questionIds) && questionIds.length
    ? questionIds.map((id) => bank.find((q) => q.id === id)).filter(Boolean)
    : null;
  const picked = restored && restored.length ? restored : shuffle(bank).slice(0, Math.min(count, bank.length));

  const questions = picked.map(toPlayableQuestion);

  // 정답은 이 클로저 안에만 산다. (허용 정답 포함)
  //  · 채점표를 문항 id 가 아니라 '화면에 넘긴 문제 객체 그 자체'에 묶는다(WeakMap).
  //    id 가 비어 있거나 같은 id 가 두 문항에 붙는 순간 <Map> 은 뒤 문항의 정답으로 덮여
  //    "'물' 문제에 다른 단어 정답이 표시"되는 밀림이 생긴다(뮤즈 FAIL #9 재발 방지).
  //    id 맵은 GameRunner 가 객체를 복제해 넘겨주는 경우를 위한 폴백으로만 둔다.
  const answerByQuestion = new WeakMap();
  const answers = new Map();
  picked.forEach((q, i) => {
    const key = {
      answer: q.answer,
      acceptedAnswers: q.extra_data?.accepted_answers || [],
      questionType: q.question_type,
    };
    answerByQuestion.set(questions[i], key);
    if (q.id != null) answers.set(q.id, key);
  });

  /**
   * GameRunner 의 onAnswer(question, submitted) 계약을 그대로 따른다.
   * @returns {{is_correct:boolean, correct_answer:string, explanation:string}}
   */
  const grade = (question, submitted) => {
    const key = (question && answerByQuestion.get(question)) || answers.get(question?.id) || {};
    return {
      is_correct: isAnswerAccepted(submitted, key),
      correct_answer: key.answer || '',
      explanation: question?.explanation || '',
    };
  };

  return {
    level: safeLevel,
    gameCode: safeGame,
    gameName: GAME_META[safeGame]?.game_name || safeGame,
    questions,
    grade,
  };
}

/** 18종 게임 카드용 메타 목록 (GAME-001 → GAME-009 순서) */
export function demoGameList() {
  return GAME_CODES.map((code) => ({ code, ...GAME_META[code] }));
}
