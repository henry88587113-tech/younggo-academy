import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveStudentForLearning, getJsonBody, fail, assertSessionMatch,
} from '../../shared/learningHistory.ts';

/**
 * learning_getMySessionDetail
 * 학생 본인의 세션 상세 조회.
 * session_id의 student_id / academy_id가 본인과 일치해야 한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { student_id, academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    if (!body.session_id) {
      return jsonResponse(fail('LEARNING-008', 'session_id는 필수입니다.'));
    }

    // 세션 조회
    let session;
    try {
      session = await svc.entities.GameSession.get(body.session_id);
    } catch (e) {
      return jsonResponse(fail('LEARNING-003', '세션을 찾을 수 없습니다.'));
    }
    if (!session) {
      return jsonResponse(fail('LEARNING-003', '세션을 찾을 수 없습니다.'));
    }

    // 본인 세션인지 검증 (student_id + academy_id)
    const mismatch = assertSessionMatch(session, { student_id, academy_id });
    if (mismatch) return jsonResponse(mismatch);

    // 문제 결과 + 게임 결과 조회
    const [results, gameResults] = await Promise.all([
      svc.entities.QuestionResult.filter({ session_id: body.session_id }, 'answered_at', 500),
      svc.entities.GameResult.filter({ session_id: body.session_id }),
    ]);

    return jsonResponse({
      success: true,
      data: {
        session,
        question_results: results,
        game_result: gameResults[0] || null,
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}