import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertQuestionWritable } from '../../shared/academyQuestions.ts';

/**
 * question_delete (Hard Delete)
 * - 일반 학원 운영 UI에서는 노출하지 않는다 (운영은 보관/ARCHIVED 사용).
 * - 테스트 데이터 정리 전용으로 유지한다.
 * - 권한 검증은 assertQuestionWritable 과 동일하게 적용한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);
    if (!body.id) return jsonResponse(fail('QUESTION-001', 'id 는 필수입니다.'));
    const own = await assertQuestionWritable(svc, body.id, academy_id);
    if (own.error) return jsonResponse(own.error);
    await svc.entities.Question.delete(body.id);
    return jsonResponse({ success: true });
  } catch (error) {
    return jsonResponse(fail('QUESTION-002', error.message), { status: 500 });
  }
}