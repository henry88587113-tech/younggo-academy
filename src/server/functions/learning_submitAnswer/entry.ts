import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  fail, getJsonBody,
  resolveStudentForLearning, validateSession, assertSessionMatch,
  validateSessionQuestionAssignment, checkDuplicateAnswer, isAnswerAccepted,
} from '../../shared/learningHistory.ts';

/**
 * learning_submitAnswer
 * 학생이 문제에 답을 제출할 때 서버에서 정답을 판정하고 QuestionResult를 저장한다.
 * 클라이언트가 보낸 is_correct, score, student_id, academy_id를 신뢰하지 않는다.
 * 006-A: 세션에 배정된 문제(GameSessionQuestion)인지 검증 후, 시작 시점의 정답 snapshot으로 판정한다.
 * 중복 제출(session_id + question_id)은 기존 결과를 반환한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, student_id, academy_id } = ctx;
    const body = await getJsonBody(req);

    if (!body.session_id || !body.question_id || body.selected_answer === undefined) {
      return jsonResponse(fail('LEARNING-008', 'session_id, question_id, selected_answer는 필수입니다.'));
    }

    // 세션 검증 (academy 일치)
    const sessionCheck = await validateSession(svc, body.session_id, academy_id);
    if (sessionCheck.error) return jsonResponse(sessionCheck.error);
    const session = sessionCheck.session;

    // cross-student 검증: 세션의 student_id와 서버 결정 student_id 일치
    const matchError = assertSessionMatch(session, { student_id, academy_id });
    if (matchError) return jsonResponse(matchError);

    // 세션 상태 확인 (STARTED/PLAYING만 허용)
    if (session.session_status === 'COMPLETED' || session.session_status === 'ABANDONED' || session.session_status === 'ERROR') {
      return jsonResponse(fail('LEARNING-006', '완료된 세션에는 결과를 추가할 수 없습니다.'));
    }

    // 세션에 배정된 문제인지 검증 (006-A: 세션 외 문제 제출 차단)
    // 원본 Question.status 대신 GameSessionQuestion snapshot을 정답 기준으로 사용
    const assignmentCheck = await validateSessionQuestionAssignment(svc, session, body.question_id, student_id, academy_id);
    if (assignmentCheck.error) return jsonResponse(assignmentCheck.error);
    const assignment = assignmentCheck.assignment;

    // 중복 답변 확인 — 기존 결과 반환 (idempotent)
    const dupCheck = await checkDuplicateAnswer(svc, body.session_id, body.question_id);
    if (dupCheck.existing) {
      return jsonResponse({
        success: true,
        data: {
          result: dupCheck.existing,
          is_correct: dupCheck.existing.is_correct,
          correct_answer: dupCheck.existing.correct_answer_snapshot,
          duplicate: true,
        },
      });
    }

    // 서버측 정답 판정 — GameSessionQuestion.correct_answer_snapshot 사용 (006-A)
    // 게임 시작 시점의 정답 기준 고정, 원본 Question 변경에 영향받지 않음
    const correctAnswer = assignment.correct_answer_snapshot || '';
    const acceptedAnswers = Array.isArray(assignment.accepted_answers_snapshot)
      ? assignment.accepted_answers_snapshot
      : [];
    const isCorrect = isAnswerAccepted(body.selected_answer, {
      answer: correctAnswer,
      acceptedAnswers,
      questionType: assignment.question_type,
    });

    // response_time_ms 검증 (음수/과도한 값 제거)
    let responseTime = Number(body.response_time_ms) || 0;
    if (responseTime < 0) responseTime = 0;
    if (responseTime > 3600000) responseTime = 0;

    const now = new Date().toISOString();
    const result = await svc.entities.QuestionResult.create({
      academy_id,
      session_id: body.session_id,
      student_id,
      game_code: session.game_code,
      question_id: body.question_id,
      question_type: assignment.question_type,
      selected_answer: String(body.selected_answer),
      correct_answer_snapshot: correctAnswer,
      is_correct: isCorrect,
      response_time_ms: responseTime,
      attempt_number: 1,
      answered_at: now,
    });

    return jsonResponse({
      success: true,
      data: {
        result,
        is_correct: isCorrect,
        correct_answer: correctAnswer,
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}