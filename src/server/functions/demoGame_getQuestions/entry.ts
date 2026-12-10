import { createClientFromRequest, jsonResponse } from '../../rt.js';

/**
 * demoGame_getQuestions
 * Public /demo 게임체험용 안전 Question 조회 API.
 *
 * - owner_type=TEST + extra_data.sample_source=BATTLELINGO_ENGLISH_TYPING_SAMPLE 범위만 반환
 * - answer, correct_answer, owner_type, academy_id, 내부 metadata 절대 반환 금지
 * - GAME-001: pronunciation만 추가 노출 (answer 미노출)
 * - GAME-006: options 배열만 노출 (answer, correct_index 미노출)
 * - DB WRITE: 0
 * - 인증 불필요 (Public Demo)
 */

const SAMPLE_SOURCE = 'BATTLELINGO_ENGLISH_TYPING_SAMPLE';
const ALLOWED_GAMES = ['GAME-001', 'GAME-006'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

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

    const gameCode = body.game_code;
    if (!ALLOWED_GAMES.includes(gameCode)) {
      return fail('DEMO-GAME-INVALID-GAME-CODE', '지원하지 않는 game_code입니다.');
    }

    let limit = body.limit;
    if (limit === undefined || limit === null) {
      limit = DEFAULT_LIMIT;
    } else {
      limit = Number(limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
        return fail('DEMO-GAME-INVALID-LIMIT', 'limit은 1~20 사이여야 합니다.');
      }
    }

    // 서버에서 TEST Question 조회 (asServiceRole — Public Demo, RLS bypass)
    const questionType = gameCode === 'GAME-001' ? 'WORD_TYPING' : 'MULTIPLE_CHOICE';
    const questions = await base44.asServiceRole.entities.Question.filter({
      owner_type: 'TEST',
      game_code: gameCode,
      question_type: questionType,
    });

    // 메모리에서 BattleLingo sample_source 필터 (nested filter 미지원)
    const blQuestions = questions.filter(q => q.extra_data?.sample_source === SAMPLE_SOURCE);

    // 서버에서 limit만큼 선택 후 SAFE DTO 생성 (전체 Question 객체 반환 금지)
    const selected = blQuestions.slice(0, limit);

    const safeQuestions = selected.map(q => {
      const dto = {
        question_id: q.id,
        game_code: q.game_code,
        question_type: q.question_type,
        question_text: q.question_text,
      };
      if (gameCode === 'GAME-001') {
        // pronunciation만 추가 — answer 절대 미노출
        dto.pronunciation = q.extra_data?.pronunciation || '';
      } else {
        // options 배열만 추가 — answer, correct_index 절대 미노출
        dto.options = [q.option_1, q.option_2, q.option_3, q.option_4].filter(v => v);
      }
      return dto;
    });

    return jsonResponse({
      ok: true,
      game_code: gameCode,
      count: safeQuestions.length,
      questions: safeQuestions,
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      error: { code: 'DEMO-GAME-ERROR', message: '처리 중 오류가 발생했습니다.' },
    }, { status: 500 });
  }
}