import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  validateSession, assertCompletable, checkDuplicateResult,
} from '../../shared/learningHistory.ts';

export default async function (req) {
  try {
    // 006-D3: Disabled — Legacy learning API. Use learning_finishGameSession instead.
    // 006-D-AUDIT: HIGH — GameSessionQuestion 무결성 검증 없이 GameResult 생성 및 GameSession COMPLETED 가능, 006-B/C 우회
    // 모든 호출에 대해 즉시 disabled response 반환 (resolveAcademy/asServiceRole/QuestionResult.filter/GameResult.create/GameSession.update 미실행)
    return jsonResponse({
      success: false,
      error_code: 'LEARNING-LEGACY-DISABLED',
      error_message: '더 이상 지원되지 않는 학습 API입니다.',
    });

    // --- 기존 Legacy 코드 (도달 불가능, 참조용 유지) ---
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    if (!body.session_id) {
      return jsonResponse(fail('LEARNING-008', 'session_id는 필수입니다.'));
    }

    // Validate session
    const sessionCheck = await validateSession(svc, body.session_id, academy_id);
    if (sessionCheck.error) return jsonResponse(sessionCheck.error);
    const session = sessionCheck.session;

    // Check duplicate result first (LEARNING-005 takes priority over LEARNING-006)
    const dupCheck = await checkDuplicateResult(svc, body.session_id);
    if (dupCheck.error) return jsonResponse(dupCheck.error);

    // Check session status
    const statusError = assertCompletable(session);
    if (statusError) return jsonResponse(statusError);

    // Aggregate QuestionResults
    const results = await svc.entities.QuestionResult.filter({ session_id: body.session_id });
    const total = results.length;
    const correct = results.filter((r) => r.is_correct).length;
    const wrong = total - correct;
    const accuracy = total > 0 ? Math.round((correct / total) * 10000) / 100 : 0;

    // Compute duration from started_at to now
    let duration = 0;
    if (session.started_at) {
      const start = new Date(session.started_at).getTime();
      const end = Date.now();
      duration = Math.max(0, Math.round((end - start) / 1000));
    }

    // Create GameResult — score is 0 until ScoreService is implemented
    const now = new Date().toISOString();
    const gameResult = await svc.entities.GameResult.create({
      academy_id,
      session_id: body.session_id,
      student_id: session.student_id,
      game_code: session.game_code,
      total_questions: total,
      correct_count: correct,
      wrong_count: wrong,
      accuracy_percent: accuracy,
      score: 0,
      duration_seconds: duration,
      completed_at: now,
    });

    // Update session to COMPLETED
    await svc.entities.GameSession.update(body.session_id, {
      session_status: 'COMPLETED',
      finished_at: now,
      question_count: total,
      duration_seconds: duration,
    });

    return jsonResponse({ success: true, data: { game_result: gameResult } });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}