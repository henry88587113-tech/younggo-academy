import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

const ALLOWED_FIELDS = [
  'question_type', 'game_code', 'category', 'level',
  'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4',
  'explanation', 'image_url', 'audio_url', 'extra_data', 'status',
];

/**
 * question_createGlobal (HQ only)
 * GLOBAL 문제 생성. owner_type=GLOBAL, academy_id=null 로 강제한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    if (!body.question_text || !body.answer || !body.game_code) {
      return jsonResponse(fail('QUESTION-001', 'question_text, answer, game_code 는 필수입니다.'));
    }
    const record = {
      owner_type: 'GLOBAL',
      academy_id: null,
      source_type: 'MANUAL',
      status: 'ACTIVE',
    };
    for (const f of ALLOWED_FIELDS) {
      if (body[f] !== undefined) record[f] = body[f];
    }
    const question = await svc.entities.Question.create(record);
    return jsonResponse({ success: true, data: { question } });
  } catch (error) {
    return jsonResponse(fail('QUESTION-002', error.message), { status: 500 });
  }
}