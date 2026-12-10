import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';

/**
 * hq_updateAcademyGameConfig
 * HQ 관리자가 특정 학원의 특정 게임 활성화 상태를 변경한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 *
 * 입력:
 *   - academy_id (필수): 대상 학원
 *   - game_code (필수): 대상 게임
 *   - enabled (필수, boolean): 활성화 여부
 *
 * 검증:
 *   1. academy_id 존재 (Academy entity)
 *   2. game_code 존재 (GameCatalog entity, ACTIVE)
 *   3. enabled는 boolean
 *
 * Config upsert 정책 (Academy Portal과 동일):
 *   - 기존 config 있으면 update
 *   - 없으면 create
 *
 * 반환: { success, data: { academy_id, game_code, previous_enabled, enabled, config } }
 *
 * Bulk 변경 금지: 한 학원 + 한 게임 단위만.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;

    const body = await getJsonBody(req);

    // --- 입력 검증 ---
    const academy_id = String(body.academy_id || '').trim();
    const game_code = String(body.game_code || '').trim();

    if (!academy_id) {
      return jsonResponse(fail('HQ-GAME-002', 'academy_id 는 필수입니다.'));
    }
    if (!game_code) {
      return jsonResponse(fail('HQ-GAME-003', 'game_code 는 필수입니다.'));
    }
    if (typeof body.enabled !== 'boolean') {
      return jsonResponse(fail('HQ-GAME-004', 'enabled 는 boolean 이어야 합니다.'));
    }
    const enabled = body.enabled;

    // --- Academy 존재 확인 ---
    let academy;
    try {
      academy = await svc.entities.Academy.get(academy_id);
    } catch (e) {
      return jsonResponse(fail('HQ-GAME-005', '학원을 찾을 수 없습니다.'));
    }
    if (!academy) {
      return jsonResponse(fail('HQ-GAME-005', '학원을 찾을 수 없습니다.'));
    }

    // --- GameCatalog game_code 존재 확인 ---
    const catalogGames = await svc.entities.GameCatalog.filter({ game_code }, 'game_code', 10);
    if (!catalogGames || catalogGames.length === 0) {
      return jsonResponse(fail('HQ-GAME-006', 'GameCatalog 에 해당 game_code 가 없습니다.'));
    }

    // --- Config upsert (Academy Portal과 동일 정책) ---
    const existing = await svc.entities.AcademyGameConfig.filter({ academy_id, game_code });
    let config;
    let previous_enabled = null;

    if (existing && existing.length > 0) {
      previous_enabled = existing[0].enabled !== false;
      config = await svc.entities.AcademyGameConfig.update(existing[0].id, { enabled });
    } else {
      config = await svc.entities.AcademyGameConfig.create({ academy_id, game_code, enabled });
    }

    // --- Audit log: enabled 값이 실제 변경된 경우만 기록 ---
    if (previous_enabled !== enabled) {
      await writeAuditLog(svc, {
        actor: { id: user.id, email: user.email, role },
        action: AUDIT_ACTIONS.ACADEMY_GAME_CONFIG_UPDATED,
        targetType: AUDIT_TARGET_TYPES.ACADEMY_GAME_CONFIG,
        targetId: config.id || `${academy_id}:${game_code}`,
        targetLabel: `${academy.academy_name} · ${game_code}`,
        academyId: academy_id,
        before: { enabled: previous_enabled },
        after: { enabled },
        metadata: { game_code, academy_code: academy.academy_code },
      });
    }

    return jsonResponse({
      success: true,
      data: {
        academy_id,
        game_code,
        previous_enabled,
        enabled,
        config: {
          academy_id: config.academy_id || academy_id,
          game_code: config.game_code || game_code,
          enabled: config.enabled !== false,
        },
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-GAME-007', error.message), { status: 500 });
  }
}