import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveSiteAdminContext, getOrCreateConfig } from '../../shared/academySiteAuth.ts';
import { enabledGameList } from '../../shared/gameCatalog.ts';

/**
 * academySite_getMyConfig
 * 현재 로그인한 학원 관리자의 AcademySiteConfig를 조회한다.
 * config가 없으면 기본값으로 생성하여 반환한다.
 * academy_id는 membership에서 결정하며 body를 신뢰하지 않는다.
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

    // enabled games 목록도 함께 반환 (관리자 화면에서 사용)
    const [allConfigs, catalog] = await Promise.all([
      ctx.svc.entities.AcademyGameConfig.filter({ academy_id: ctx.academy_id }),
      ctx.svc.entities.GameCatalog.filter({ status: 'ACTIVE' }),
    ]);
    const games = enabledGameList(catalog || [], allConfigs || []);

    return jsonResponse({
      success: true,
      data: {
        config,
        academy: ctx.academy,
        enabled_games: games,
      },
    });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'SITE-001', error_message: error.message },
      { status: 500 }
    );
  }
}