import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveStudentForLearning, getJsonBody, fail,
} from '../../shared/learningHistory.ts';

/**
 * learning_getMyHistory
 * 학생 본인의 학습이력 조회.
 * student_id, academy_id 모두 서버에서 도출하며 body 값을 신뢰하지 않는다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { student_id, academy_id, svc, profile } = ctx;

    // 본인 GameResult만 조회
    const gameResults = await svc.entities.GameResult.filter(
      { student_id, academy_id },
      '-created_date',
      100
    );

    return jsonResponse({
      success: true,
      data: {
        student: {
          id: profile.id,
          student_name: profile.student_name,
          student_number: profile.student_number,
        },
        history: gameResults.map((r) => ({
          id: r.id,
          session_id: r.session_id,
          game_code: r.game_code,
          total_questions: r.total_questions,
          correct_count: r.correct_count,
          wrong_count: r.wrong_count,
          accuracy_percent: r.accuracy_percent,
          score: r.score,
          duration_seconds: r.duration_seconds,
          completed_at: r.completed_at,
          created_date: r.created_date,
        })),
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}