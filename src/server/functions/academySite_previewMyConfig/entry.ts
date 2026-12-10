import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveSiteAdminContext, getOrCreateConfig } from '../../shared/academySiteAuth.ts';

/**
 * academySite_previewMyConfig
 * 학원 관리자가 published 여부와 무관하게 자기 학원 사이트를 미리보기한다.
 * academy_id는 membership에서 결정한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveSiteAdminContext(base44);
    if (ctx.error) {
      return jsonResponse({
        success: false,
        error_code: ctx.error.error_code,
        error_message: ctx.error.error_message,
      });
    }

    const config = await getOrCreateConfig(ctx.svc, ctx.academy_id);

    const gameConfigs = await ctx.svc.entities.AcademyGameConfig.filter({
      academy_id: ctx.academy_id,
      enabled: true,
    });
    const gameCodes = gameConfigs.map((g) => g.game_code);
    let games = [];
    if (gameCodes.length > 0) {
      const catalog = await ctx.svc.entities.GameCatalog.filter({ status: 'ACTIVE' });
      games = catalog
        .filter((g) => gameCodes.includes(g.game_code))
        .sort((a, b) => String(a.game_code).localeCompare(String(b.game_code)));
    }

    return jsonResponse({
      success: true,
      data: {
        academy: ctx.academy,
        config,
        enabled_games: games,
        is_preview: true,
      },
    });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'SITE-016', error_message: error.message },
      { status: 500 }
    );
  }
}