import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const svc = base44.asServiceRole;
    const games = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code');
    return jsonResponse({ success: true, data: { games } });
  } catch (error) {
    return jsonResponse(fail('GAMECATALOG-002', error.message), { status: 500 });
  }
}