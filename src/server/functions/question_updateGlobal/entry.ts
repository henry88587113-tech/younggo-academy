import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

const ALLOWED_FIELDS = [
  'question_type', 'game_code', 'category', 'level',
  'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4',
  'explanation', 'image_url', 'audio_url', 'extra_data', 'status',
];

/**
 * question_updateGlobal (HQ only)
 * GLOBAL 문제만 수정 가능. ACADEMY/TEST 문제는 거부한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    if (!body.id) return jsonResponse(fail('QUESTION-001', 'id 는 필수입니다.'));
    let record;
    try {
      record = await svc.entities.Question.get(body.id);
    } catch (e) {
      record = null;
    }
    if (!record) return jsonResponse(fail('QUESTION-001', '문제를 찾을 수 없습니다.'));
    if (record.owner_type !== 'GLOBAL') {
      return jsonResponse(fail('QUESTION-005', 'GLOBAL 문제만 수정할 수 있습니다. (NOT-GLOBAL-QUESTION)'));
    }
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