import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/academyQuestions.ts';
import { mergeCatalog } from '../../shared/gameCatalog.ts';

/**
 * gameCatalog_list
 * 게임 카탈로그 목록. Firestore 에 아직 없는 새 게임은 기본 카탈로그(gameMeta.js)로 채워
 * 원장님·본사 화면에서도 18종이 모두 보이게 한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const svc = base44.asServiceRole;
    const games = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code');
    const merged = mergeCatalog(games || []).filter((g) => g.status === 'ACTIVE');
    return jsonResponse({ success: true, data: { games: merged } });
  } catch (error) {
    return jsonResponse(fail('GAMECATALOG-002', error.message), { status: 500 });
  }
}
