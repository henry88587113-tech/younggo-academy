import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  validateSession, assertSessionMatch, validateQuestion,
} from '../../shared/learningHistory.ts';

export default async function (req) {
  try {
    // 006-D1: Disabled — Legacy learning API. Use learning_submitAnswer instead.
    // 006-D-AUDIT: CRITICAL — 클라이언트 is_correct 신뢰, Assignment 검증 없음, 서버 정답 판정 없음
    // 모든 호출에 대해 즉시 disabled response 반환 (resolveAcademy/asServiceRole/QuestionResult.create 미실행)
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

    if (!body.session_id || !body.question_id || body.is_correct === undefined) {
      return jsonResponse(fail('LEARNING-008', 'session_id, question_id, is_correct는 필수입니다.'));
    }

    // Validate session
    const sessionCheck = await validateSession(svc, body.session_id, academy_id);
    if (sessionCheck.error) return jsonResponse(sessionCheck.error);
    const session = sessionCheck.session;

    // Check session is still active
    if (session.session_status === 'COMPLETED' || session.session_status === 'ABANDONED' || session.session_status === 'ERROR') {
      return jsonResponse(fail('LEARNING-006', '완료된 세션에는 결과를 추가할 수 없습니다.'));
    }

    // Validate question exists
    const questionCheck = await validateQuestion(svc, body.question_id);
    if (questionCheck.error) return jsonResponse(questionCheck.error);
    const question = questionCheck.question;

    // Cross-student check: if body.student_id provided and mismatches session, deny
    const matchError = assertSessionMatch(session, {
      student_id: body.student_id,
      academy_id,
      game_code: body.game_code,
    });
    if (matchError) return jsonResponse(matchError);

    // Create question result — server sets academy_id, student_id, game_code from session
    const now = new Date().toISOString();
    const result = await svc.entities.QuestionResult.create({
      academy_id,
      session_id: body.session_id,
      student_id: session.student_id,
      game_code: session.game_code,
      question_id: body.question_id,
      question_type: question.question_type,
      selected_answer: body.selected_answer || '',
      correct_answer_snapshot: question.answer || '',
      is_correct: body.is_correct,
      response_time_ms: body.response_time_ms || 0,
      attempt_number: body.attempt_number || 1,
      answered_at: now,
    });

    return jsonResponse({ success: true, data: { result } });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}