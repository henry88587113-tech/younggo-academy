import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveSiteAdminContext, getOrCreateConfig } from '../../shared/academySiteAuth.ts';
import { enabledGameList } from '../../shared/gameCatalog.ts';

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

    const [gameConfigs, catalog] = await Promise.all([
      ctx.svc.entities.AcademyGameConfig.filter({ academy_id: ctx.academy_id }),
      ctx.svc.entities.GameCatalog.filter({ status: 'ACTIVE' }),
    ]);
    const games = enabledGameList(catalog || [], gameConfigs || []);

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