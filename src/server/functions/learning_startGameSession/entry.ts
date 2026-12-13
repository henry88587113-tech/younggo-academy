import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  fail, getJsonBody,
  resolveStudentForLearning, validateGameAvailable, sanitizeQuestionForPlay,
} from '../../shared/learningHistory.ts';
import { listQuestionsForAcademy } from '../../shared/academyQuestions.ts';
import { QUESTION_LEVELS } from '../../shared/questionLevels.ts';

/**
 * learning_startGameSession
 * 학생이 게임을 시작할 때 세션을 생성한다.
 * student_id, academy_id는 서버에서 결정하며 body 값을 신뢰하지 않는다.
 * 게임 사용 가능 검증(GameCatalog + AcademyGameConfig) 후 세션을 생성하고
 * 해당 학원에 허용된 ACTIVE 문제를 함께 반환한다.
 * 006-A: 각 문제를 GameSessionQuestion에 배정하여 세션 정답 snapshot을 고정한다.
 * correct_answer_snapshot은 서버 내부용이며 Frontend에 반환되지 않는다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, student_id, academy_id } = ctx;
    const body = await getJsonBody(req);

    if (!body.game_code) {
      return jsonResponse(fail('LEARNING-008', 'game_code는 필수입니다.'));
    }

    // 게임 사용 가능 검증
    const gameCheck = await validateGameAvailable(svc, academy_id, body.game_code);
    if (gameCheck.error) return jsonResponse(gameCheck.error);

    // 코스 선택(초등/중등/고등/수능 + 초등 교재용/수능시험 교재용) — 없으면 전체
    const levelTag = QUESTION_LEVELS.includes(body.level) ? body.level : null;
    // 한 판에 풀 문제 수 (기본 10, 최대 20)
    let questionCount = Number(body.question_count);
    if (!Number.isInteger(questionCount) || questionCount < 1) questionCount = 10;
    questionCount = Math.min(20, questionCount);

    // 세션 생성 — 서버가 academy_id, student_id, started_at 설정
    const now = new Date().toISOString();
    const session = await svc.entities.GameSession.create({
      academy_id,
      student_id,
      game_code: body.game_code,
      level_tag: levelTag || '전체',
      session_status: 'STARTED',
      started_at: now,
      question_count: 0,
      duration_seconds: 0,
      source_type: 'ACADEMY_GAME',
    });

    // 문제 로딩: GLOBAL + 자기 학원 ACADEMY, ACTIVE만 (+ 레벨 태그)
    const questionResult = await listQuestionsForAcademy(
      svc,
      academy_id,
      { game_code: body.game_code, status: 'ACTIVE', ...(levelTag ? { level_tag: levelTag } : {}) },
      1,
      300
    );

    // 정답 사전 노출 방지: answer 필드 제거, GAME-004 tokens 검증/셔플
    // 유효하지 않은 문제(null)는 제외
    // 원본 answer를 snapshot으로 보존 (006-A: 세션 정답 기준 고정)
    const rawQuestions = questionResult.questions || [];
    const safeWithSnapshots = rawQuestions
      .map((q) => {
        const safe = sanitizeQuestionForPlay(q);
        if (safe === null) return null;
        return {
          safe,
          originalAnswer: q.answer || '',
          originalQuestionType: q.question_type,
          // 영작·어순에서 뜻이 같은 다른 표현도 정답으로 인정한다 (I'm ↔ I am)
          acceptedAnswers: Array.isArray(q.extra_data?.accepted_answers) ? q.extra_data.accepted_answers : [],
        };
      })
      .filter((x) => x !== null);

    // 중복 question_id 제거 (session_id + question_id 조합 1개만)
    const seenIds = new Set();
    const deduped = [];
    for (const item of safeWithSnapshots) {
      if (seenIds.has(item.safe.id)) continue;
      seenIds.add(item.safe.id);
      deduped.push(item);
    }

    // 한 판 분량만 뽑는다 (레벨별 문제가 많으므로 매번 다른 조합)
    for (let i = deduped.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deduped[i], deduped[j]] = [deduped[j], deduped[i]];
    }
    const selectedQuestions = deduped.slice(0, questionCount);

    // 플레이 가능한 문제가 0개 → 세션 ERROR 처리
    if (selectedQuestions.length === 0) {
      await svc.entities.GameSession.update(session.id, { session_status: 'ERROR' });
      return jsonResponse(fail('LEARNING-014', '현재 플레이할 수 있는 문제가 없습니다.'));
    }

    // GameSessionQuestion 생성 — 서버 내부 정답 snapshot 고정 (006-A)
    // correct_answer_snapshot은 Frontend에 반환되지 않음
    const assignmentIds = [];
    try {
      for (let i = 0; i < selectedQuestions.length; i++) {
        const item = selectedQuestions[i];
        const assignment = await svc.entities.GameSessionQuestion.create({
          academy_id,
          session_id: session.id,
          student_id,
          game_code: body.game_code,
          question_id: item.safe.id,
          question_type: item.originalQuestionType,
          correct_answer_snapshot: item.originalAnswer,
          accepted_answers_snapshot: item.acceptedAnswers,
          sequence_no: i,
          assigned_at: now,
        });
        assignmentIds.push(assignment.id);
      }
    } catch (assignmentError) {
      // 부분 실패 시 임시 Assignment 정리 + 세션 ERROR 처리
      for (const id of assignmentIds) {
        try { await svc.entities.GameSessionQuestion.delete(id); } catch (e) { /* ignore cleanup error */ }
      }
      await svc.entities.GameSession.update(session.id, { session_status: 'ERROR' });
      return jsonResponse(fail('LEARNING-009', '게임 세션 문제 배정 중 오류가 발생했습니다.'));
    }

    // Frontend에 반환되는 questions (정답 제거됨) = GameSessionQuestion에 기록된 문제
    const safeQuestions = selectedQuestions.map((item) => item.safe);

    return jsonResponse({
      success: true,
      data: {
        session,
        questions: safeQuestions,
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}