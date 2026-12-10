import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail, listAllQuestionsForHQ } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    const filters = {};
    if (body.owner_type) filters.owner_type = body.owner_type;
    if (body.academy_id) filters.academy_id = body.academy_id;
    if (body.game_code) filters.game_code = body.game_code;
    if (body.question_type) filters.question_type = body.question_type;
    if (body.status) filters.status = body.status;
    if (body.level_tag) filters.level_tag = body.level_tag;
    if (body.category) filters.category = body.category;
    if (body.search) filters.search = body.search;
    const page = body.page || 1;
    const page_size = body.page_size || 50;
    const result = await listAllQuestionsForHQ(svc, filters, page, page_size);
    return jsonResponse({ success: true, data: result });
  } catch (error) {
    return jsonResponse(fail('QUESTION-002', error.message), { status: 500 });
  }
}