import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail, validateSession,
} from '../../shared/learningHistory.ts';

/**
 * learning_getSessionDetail (Academy Admin)
 * academy_id는 membership에서 도출. session.academy_id 일치 검증 (validateSession).
 * Question이 ARCHIVED되어도 QuestionResult 기록은 유지되므로
 * question_text 조회 실패 시 null로 처리한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    if (!body.session_id) {
      return jsonResponse(fail('LEARNING-008', 'session_id는 필수입니다.'));
    }

    // Validate session (LEARNING-003 / LEARNING-002)
    const sessionCheck = await validateSession(svc, body.session_id, academy_id);
    if (sessionCheck.error) return jsonResponse(sessionCheck.error);

    // Fetch question results and game result
    const [results, gameResults] = await Promise.all([
      svc.entities.QuestionResult.filter({ session_id: body.session_id }, 'answered_at', 500),
      svc.entities.GameResult.filter({ session_id: body.session_id }),
    ]);

    // Resolve question texts (archived/deleted → null)
    const questionIds = [...new Set(results.map((r) => r.question_id).filter(Boolean))];
    const questionMap = {};
    for (const qid of questionIds) {
      try {
        const q = await svc.entities.Question.get(qid);
        if (q) questionMap[qid] = q.question_text;
      } catch (e) { /* archived/deleted → null */ }
    }

    return jsonResponse({
      success: true,
      data: {
        session: sessionCheck.session,
        question_results: results.map((r) => ({
          ...r,
          question_text: questionMap[r.question_id] || null,
        })),
        game_result: gameResults[0] || null,
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}