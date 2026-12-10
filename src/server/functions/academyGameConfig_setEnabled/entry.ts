import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);
    if (!body.game_code) return jsonResponse(fail('GAMECONFIG-001', 'game_code 는 필수입니다.'));
    const enabled = body.enabled !== false;
    const existing = await svc.entities.AcademyGameConfig.filter({ academy_id, game_code: body.game_code });
    let config;
    if (existing && existing.length > 0) {
      config = await svc.entities.AcademyGameConfig.update(existing[0].id, { enabled });
    } else {
      config = await svc.entities.AcademyGameConfig.create({ academy_id, game_code: body.game_code, enabled });
    }
    return jsonResponse({ success: true, data: { config } });
  } catch (error) {
    return jsonResponse(fail('GAMECONFIG-002', error.message), { status: 500 });
  }
}