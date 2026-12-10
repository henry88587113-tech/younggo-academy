import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertQuestionWritable } from '../../shared/academyQuestions.ts';

const ALLOWED_FIELDS = [
  'question_type', 'game_code', 'category', 'level',
  'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4',
  'explanation', 'image_url', 'audio_url', 'extra_data', 'status',
];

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
    const update = {};
    for (const f of ALLOWED_FIELDS) {
      if (body[f] !== undefined) update[f] = body[f];
    }
    const question = await svc.entities.Question.update(body.id, update);
    return jsonResponse({ success: true, data: { question } });
  } catch (error) {
    return jsonResponse(fail('QUESTION-002', error.message), { status: 500 });
  }
}