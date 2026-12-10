import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  fail, getJsonBody,
  resolveStudentForLearning, validateSession, assertSessionMatch,
  getExistingGameResults, validateSessionResults,
} from '../../shared/learningHistory.ts';

/**
 * learning_finishGameSession
 * 학생이 게임을 종료할 때 서버에서 QuestionResult를 집계하여 GameResult를 생성한다.
 * 클라이언트가 보낸 score, correct_count, wrong_count, accuracy_percent를 신뢰하지 않는다.
 * score = correct_count (GAME-006 기존 UI 점수 정책과 일치).
 * 동일 session_id에 GameResult가 이미 있으면 LEARNING-005 오류.
 * 006-B: GameSessionQuestion + QuestionResult 무결성 검증 후 서버 집계만 사용.
 * 006-C: 부분 실패 복구 (STARTED + GameResult 1건) 및 멱등성 강화 (COMPLETED + GameResult 1건).
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, student_id, academy_id } = ctx;
    const body = await getJsonBody(req);

    if (!body.session_id) {
      return jsonResponse(fail('LEARNING-008', 'session_id는 필수입니다.'));
    }

    // 세션 검증 (academy 일치)
    const sessionCheck = await validateSession(svc, body.session_id, academy_id);
    if (sessionCheck.error) return jsonResponse(sessionCheck.error);
    const session = sessionCheck.session;

    // cross-student 검증
    const matchError = assertSessionMatch(session, { student_id, academy_id });
    if (matchError) return jsonResponse(matchError);

    // 006-C: 기존 GameResult 조회 (0건 / 1건 / 2건 이상)
    const existingResults = await getExistingGameResults(svc, body.session_id);
    const existingCount = existingResults.length;

    // 006-C: 세션 상태 + 기존 GameResult 기반 분기 처리
    const isCompleted = session.session_status === 'COMPLETED';
    const isAbandoned = session.session_status === 'ABANDONED' || session.session_status === 'ERROR';

    // ABANDONED / ERROR → 완료 불가
    if (isAbandoned) {
      return jsonResponse(fail('LEARNING-006', '완료할 수 없는 세션 상태입니다.'));
    }

    // COMPLETED 상태 처리
    if (isCompleted) {
      if (existingCount === 1) {
        // COMPLETED + GameResult 1건 → idempotent success
        const gr = existingResults[0];
        if (gr.academy_id !== academy_id || gr.student_id !== student_id || gr.game_code !== session.game_code) {
          return jsonResponse(fail('LEARNING-019', '완료된 게임 결과 정보가 일치하지 않습니다.'));
        }
        return jsonResponse({ success: true, data: { game_result: gr } });
      }
      if (existingCount === 0) {
        // COMPLETED + GameResult 0건 → integrity error
        return jsonResponse(fail('LEARNING-019', '완료된 세션이지만 게임 결과를 찾을 수 없습니다.'));
      }
      // COMPLETED + GameResult 2건 이상 → duplicate error
      return jsonResponse(fail('LEARNING-018', '세션에 중복된 게임 결과가 존재합니다.'));
    }

    // STARTED 상태 처리
    // STARTED + GameResult 2건 이상 → duplicate error
    if (existingCount >= 2) {
      return jsonResponse(fail('LEARNING-018', '세션에 중복된 게임 결과가 존재합니다.'));
    }

    // STARTED + GameResult 1건 → 부분 실패 복구 (GameResult 재생성 없이 세션만 COMPLETED)
    if (existingCount === 1) {
      const gr = existingResults[0];

      // 1. ownership 검증
      if (gr.session_id !== session.id || gr.academy_id !== academy_id ||
          gr.student_id !== student_id || gr.game_code !== session.game_code) {
        return jsonResponse(fail('LEARNING-019', '게임 결과 정보가 일치하지 않습니다.'));
      }

      // 2. 006-B 무결성 검증 (GameSessionQuestion + QuestionResult)
      const resultsCheck = await validateSessionResults(svc, session, student_id, academy_id);
      if (resultsCheck.error) return jsonResponse(resultsCheck.error);
      const results = resultsCheck.results;

      // 3. 서버 집계
      const total = results.length;
      const correct = results.filter((r) => r.is_correct).length;
      const wrong = total - correct;
      const accuracy = total > 0 ? Math.round((correct / total) * 10000) / 100 : 0;
      const score = correct;

      // 4. 기존 GameResult 집계값 검증 (QuestionResult 파생 값만)
      if (gr.total_questions !== total || gr.correct_count !== correct ||
          gr.wrong_count !== wrong || gr.accuracy_percent !== accuracy || gr.score !== score) {
        return jsonResponse(fail('LEARNING-020', '게임 결과 집계값이 서버 집계와 일치하지 않습니다.'));
      }

      // 5. 모든 검증 통과 → GameSession만 COMPLETED로 업데이트 (새 GameResult 생성 없음)
      const now = new Date().toISOString();
      let duration = 0;
      if (session.started_at) {
        const start = new Date(session.started_at).getTime();
        duration = Math.max(0, Math.round((Date.now() - start) / 1000));
      }
      await svc.entities.GameSession.update(body.session_id, {
        session_status: 'COMPLETED',
        finished_at: now,
        question_count: total,
        duration_seconds: duration,
      });

      return jsonResponse({ success: true, data: { game_result: gr } });
    }

    // STARTED + GameResult 0건 → 정상 finish 흐름 (006-B)
    const resultsCheck = await validateSessionResults(svc, session, student_id, academy_id);
    if (resultsCheck.error) return jsonResponse(resultsCheck.error);
    const results = resultsCheck.results;

    // 서버 집계 (클라이언트 값 무시)
    const total = results.length;
    const correct = results.filter((r) => r.is_correct).length;
    const wrong = total - correct;
    const accuracy = total > 0 ? Math.round((correct / total) * 10000) / 100 : 0;

    // duration: started_at ~ now
    let duration = 0;
    if (session.started_at) {
      const start = new Date(session.started_at).getTime();
      duration = Math.max(0, Math.round((Date.now() - start) / 1000));
    }

    // score = correct_count (GAME-006 기존 UI: 정답 1개당 1점)
    const score = correct;

    const now = new Date().toISOString();
    const gameResult = await svc.entities.GameResult.create({
      academy_id,
      session_id: body.session_id,
      student_id,
      game_code: session.game_code,
      total_questions: total,
      correct_count: correct,
      wrong_count: wrong,
      accuracy_percent: accuracy,
      score,
      duration_seconds: duration,
      completed_at: now,
    });

    // 세션을 COMPLETED로 변경
    await svc.entities.GameSession.update(body.session_id, {
      session_status: 'COMPLETED',
      finished_at: now,
      question_count: total,
      duration_seconds: duration,
    });

    return jsonResponse({
      success: true,
      data: { game_result: gameResult },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}