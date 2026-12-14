import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/academyQuestions.ts';
import { mergeCatalog, isGameEnabled } from '../../shared/gameCatalog.ts';

/**
 * academyGameConfig_listMyAcademy
 * 원장님 게임 관리 화면용 목록.
 *
 * Firestore AcademyGameConfig 행이 없는 게임(2026-12-14 새로 추가된 10종)도
 * 켜진 상태로 함께 내려 준다 — 그래야 원장님이 새 게임을 바로 보고 끄거나 켤 수 있다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;

    const [catalog, configs] = await Promise.all([
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }),
      svc.entities.AcademyGameConfig.filter({ academy_id }),
    ]);

    const merged = mergeCatalog(catalog || [])
      .filter((g) => g.status === 'ACTIVE')
      .map((g) => ({
        id: `agc_${academy_id}_${g.game_code}`,
        academy_id,
        game_code: g.game_code,
        game_name: g.game_name,
        description: g.description,
        category: g.category,
        enabled: isGameEnabled(configs || [], g.game_code),
      }));

    return jsonResponse({ success: true, data: { configs: merged } });
  } catch (error) {
    return jsonResponse(fail('GAMECONFIG-002', error.message), { status: 500 });
  }
}
