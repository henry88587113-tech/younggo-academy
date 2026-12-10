import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { findAcademyByCode } from '../../shared/academySiteAuth.ts';
import { sanitizeQuestionForPlay } from '../../shared/learningHistory.ts';
import { QUESTION_LEVELS } from '../../shared/questionLevels.ts';

/**
 * academySite_getTrialQuiz
 * 학원 공개 홈페이지 "2분 무료 레벨 체험" 문제 조회 (인증 불필요).
 *
 * - 코스(초등/중등/고등/수능/초등 교재용/수능시험 교재용) + 게임(8종)을 골라 실제 문제 3개를 받는다.
 * - answer 필드는 절대 반환하지 않는다 (채점은 academySite_checkTrialAnswer).
 * - 8종 게임 공통 플레이 UI(GameRunner)로 그대로 플레이된다.
 */

const GAMES = ['GAME-001', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005', 'GAME-006', 'GAME-007', 'GAME-009'];
const TRIAL_COUNT = 3;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const academy_code = body.academy_code;
    if (!academy_code) {
      return jsonResponse({ success: false, error_code: 'TRIAL-001', error_message: '학원 코드가 필요합니다.' });
    }
    const academy = await findAcademyByCode(svc, academy_code);
    if (!academy) {
      return jsonResponse({ success: false, error_code: 'TRIAL-002', error_message: '학원을 찾을 수 없습니다.' });
    }

    const level = QUESTION_LEVELS.includes(body.level) ? body.level : '중등';
    const gameCode = GAMES.includes(body.game_code) ? body.game_code : 'GAME-006';

    const questions = await svc.entities.Question.filter({
      owner_type: 'GLOBAL',
      status: 'ACTIVE',
      level_tag: level,
      game_code: gameCode,
    });

    const safe = (questions || [])
      .map((q) => sanitizeQuestionForPlay(q))
      .filter((q) => q && q.id && q.question_text);

    for (let i = safe.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [safe[i], safe[j]] = [safe[j], safe[i]];
    }
    const selected = safe.slice(0, TRIAL_COUNT);

    return jsonResponse({
      success: true,
      data: {
        level,
        game_code: gameCode,
        questions: selected,
      },
    });
  } catch (error) {
    return jsonResponse({ success: false, error_code: 'TRIAL-009', error_message: error.message }, { status: 500 });
  }
}
