import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, listQuestionsForAcademy } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);
    const filters = {};
    if (body.game_code) filters.game_code = body.game_code;
    if (body.status) filters.status = body.status;
    if (body.category) filters.category = body.category;
    if (body.level) filters.level = body.level;
    if (body.level_tag) filters.level_tag = body.level_tag;
    const page = body.page || 1;
    const page_size = body.page_size || 100;
    const result = await listQuestionsForAcademy(svc, academy_id, filters, page, page_size);
    return jsonResponse({ success: true, data: result });
  } catch (error) {
    return jsonResponse(fail('QUESTION-002', error.message), { status: 500 });
  }
}