import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const configs = await svc.entities.AcademyGameConfig.filter({ academy_id });
    return jsonResponse({ success: true, data: { configs } });
  } catch (error) {
    return jsonResponse(fail('GAMECONFIG-002', error.message), { status: 500 });
  }
}