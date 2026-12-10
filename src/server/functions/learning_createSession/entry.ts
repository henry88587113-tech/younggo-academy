import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail, validateStudent,
} from '../../shared/learningHistory.ts';

export default async function (req) {
  try {
    // 006-D2: Disabled — Legacy learning API. Use learning_startGameSession instead.
    // 006-D-AUDIT: HIGH — GameSessionQuestion Assignment 없이 GameSession 생성 가능, 006-A 우회
    // 모든 호출에 대해 즉시 disabled response 반환 (resolveAcademy/asServiceRole/GameSession.create 미실행)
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

    if (!body.student_id || !body.game_code) {
      return jsonResponse(fail('LEARNING-008', 'student_id, game_code는 필수입니다.'));
    }

    // Validate student belongs to academy
    const studentCheck = await validateStudent(svc, body.student_id, academy_id);
    if (studentCheck.error) return jsonResponse(studentCheck.error);

    // Create session — server sets academy_id, started_at
    const now = new Date().toISOString();
    const session = await svc.entities.GameSession.create({
      academy_id,
      student_id: body.student_id,
      game_code: body.game_code,
      session_status: 'STARTED',
      started_at: now,
      question_count: 0,
      duration_seconds: 0,
      source_type: body.source_type || 'TEST',
    });

    return jsonResponse({ success: true, data: { session } });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}