import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { mergeCatalog } from '../../shared/gameCatalog.ts';

/**
 * hq_listGameConfigs
 * HQ 관리자가 전체 학원의 AcademyGameConfig 상태를 중앙 조회한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Student / Teacher → AUTH-ACCESS-DENIED.
 *
 * academy_id는 "필터" 용도로만 사용한다 (authorization 아님).
 *
 * 3개 배치 fetch (N+1 금지):
 *   1. Academy list (최대 500)
 *   2. GameCatalog ACTIVE list (최대 100)
 *   3. AcademyGameConfig list (최대 5000)
 *
 * 반환: { success, data: { academies, games, configs } }
 *   - academies: [{ academy_id, academy_code, academy_name, academy_status }]
 *   - games: [{ game_code, game_name, category, question_type, priority, status, version, description }]
 *   - configs: [{ academy_id, game_code, enabled }]
 *
 * 프론트엔드에서 이 3개 배열로 matrix를 구성한다.
 */
const ACADEMY_FETCH_LIMIT = 500;
const GAME_FETCH_LIMIT = 100;
const CONFIG_FETCH_LIMIT = 5000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    // 3개 배치 fetch (N+1 금지)
    const [academies, games, configs] = await Promise.all([
      svc.entities.Academy.list('-created_date', ACADEMY_FETCH_LIMIT),
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code', GAME_FETCH_LIMIT),
      svc.entities.AcademyGameConfig.list('-created_date', CONFIG_FETCH_LIMIT),
    ]);

    const academyRows = (academies || []).map((a) => ({
      academy_id: a.id,
      academy_code: a.academy_code || '',
      academy_name: a.academy_name || '',
      academy_status: a.status || '',
    }));

    const gameRows = mergeCatalog(games || []).map((g) => ({
      game_code: g.game_code || '',
      game_name: g.game_name || '',
      category: g.category || '',
      question_type: g.question_type || '',
      priority: g.priority || 'P2',
      status: g.status || 'ACTIVE',
      version: g.version || '1.0.0',
      description: g.description || '',
    }));

    const configRows = (configs || []).map((c) => ({
      academy_id: c.academy_id || '',
      game_code: c.game_code || '',
      enabled: c.enabled !== false,
    }));

    return jsonResponse({
      success: true,
      data: {
        academies: academyRows,
        games: gameRows,
        configs: configRows,
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-GAME-001', error.message), { status: 500 });
  }
}