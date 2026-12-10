import { createClientFromRequest, jsonResponse } from '../../rt.js';

/**
 * demoGame_submitAnswer
 * Public /demo 게임체험용 안전 정답 판정 API.
 *
 * - question_id로 Question을 서버에서 로드 후 scope 검증 (owner_type=TEST, sample_source)
 * - ACADEMY/GLOBAL Question 판정 차단 (403)
 * - 정답 비교는 서버에서만 수행 — answer를 응답에 절대 포함하지 않음
 * - GAME-001: trim + toLowerCase 비교 (English)
 * - GAME-006: trim 비교 (Korean)
 * - DB WRITE: 0 (GameSession/GameResult/QuestionResult 생성 없음)
 * - 인증 불필요 (Public Demo)
 */

const SAMPLE_SOURCE = 'BATTLELINGO_ENGLISH_TYPING_SAMPLE';
const ALLOWED_GAMES = ['GAME-001', 'GAME-006'];

function fail(code, message, status = 400) {
  return jsonResponse({
    ok: false,
    error: { code, message },
  }, { status });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    let body;
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const questionId = body.question_id;
    if (!questionId || typeof questionId !== 'string') {
      return fail('DEMO-GAME-MISSING-QUESTION-ID', 'question_id는 필수입니다.');
    }

    const gameCode = body.game_code;
    if (!ALLOWED_GAMES.includes(gameCode)) {
      return fail('DEMO-GAME-INVALID-GAME-CODE', '지원하지 않는 game_code입니다.');
    }

    const submittedAnswer = body.submitted_answer;
    if (submittedAnswer === undefined || submittedAnswer === null || typeof submittedAnswer !== 'string') {
      return fail('DEMO-GAME-MISSING-ANSWER', 'submitted_answer는 필수입니다.');
    }

    // 서버에서 Question 로드 (asServiceRole — Public Demo)
    let question;
    try {
      question = await base44.asServiceRole.entities.Question.get(questionId);
    } catch (e) {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 404);
    }
    if (!question) {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 404);
    }

    // Scope 검증 — 하나라도 다르면 판정 거부
    if (question.owner_type !== 'TEST') {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 403);
    }
    if (question.game_code !== gameCode) {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 403);
    }
    if (question.extra_data?.sample_source !== SAMPLE_SOURCE) {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 403);
    }

    const expectedType = gameCode === 'GAME-001' ? 'WORD_TYPING' : 'MULTIPLE_CHOICE';
    if (question.question_type !== expectedType) {
      return fail('DEMO-GAME-QUESTION-NOT-AVAILABLE', 'Demo question is not available.', 403);
    }

    // 서버에서 정답 비교 (응답에 answer 절대 미포함)
    const correctAnswer = String(question.answer ?? '').trim();
    const submitted = String(submittedAnswer ?? '').trim();

    let correct = false;
    if (gameCode === 'GAME-001') {
      // English: trim + toLowerCase
      correct = correctAnswer.toLowerCase() === submitted.toLowerCase();
    } else {
      // Korean: trim only
      correct = correctAnswer === submitted;
    }

    return jsonResponse({ ok: true, correct: correct });
  } catch (error) {
    return jsonResponse({
      ok: false,
      error: { code: 'DEMO-GAME-ERROR', message: '처리 중 오류가 발생했습니다.' },
    }, { status: 500 });
  }
}