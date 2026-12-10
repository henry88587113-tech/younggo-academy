import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';

/**
 * academy_createWithOnboarding
 * HQ 관리자가 신규 학원을 생성하고 기본 GameConfig(GAME-006 enabled, 나머지 disabled)를 자동 구성한다.
 *
 * Default Game Config 정책 (V1):
 *   - GameCatalog 의 모든 ACTIVE 게임에 대해 AcademyGameConfig 생성
 *   - GAME-006 = enabled
 *   - 그 외 = disabled
 *
 * 중복 academy_code 차단 (ACADEMY-DUPLICATE-CODE)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;
    const body = await getJsonBody(req);

    const academy_name = (body.academy_name || '').trim();
    const academy_code = (body.academy_code || '').trim();

    if (!academy_name || !academy_code) {
      return jsonResponse(fail('ONBOARDING-010', '학원명과 학원코드는 필수입니다.'));
    }

    // 1. 중복 코드 확인
    const existing = await svc.entities.Academy.filter({ academy_code });
    if (existing && existing.length > 0) {
      return jsonResponse(fail('ONBOARDING-011', '이미 존재하는 학원코드입니다. (ACADEMY-DUPLICATE-CODE)'));
    }

    // 2. 학원 생성
    const academy = await svc.entities.Academy.create({
      academy_name,
      academy_code,
      logo_url: (body.logo_url || '').trim() || undefined,
      primary_color: body.primary_color || '#2563EB',
      secondary_color: body.secondary_color || '#FFFFFF',
      status: body.status || 'ACTIVE',
      contract_status: body.contract_status || 'TRIAL',
    });

    // 3. 기본 GameConfig 생성 (GAME-006 enabled, 나머지 disabled)
    const games = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code');
    const gameConfigs = [];
    for (const game of games || []) {
      const enabled = game.game_code === 'GAME-006';
      try {
        const config = await svc.entities.AcademyGameConfig.create({
          academy_id: academy.id,
          game_code: game.game_code,
          enabled,
        });
        gameConfigs.push({ game_code: game.game_code, enabled, id: config.id });
      } catch (e) {
        // 개별 게임 config 생성 실패는 스킵 (학원 생성 자체은 성공)
        gameConfigs.push({ game_code: game.game_code, enabled, error: e.message });
      }
    }

    const game006Config = gameConfigs.find((c) => c.game_code === 'GAME-006');

    // --- Audit log: 학원 생성 ---
    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.ACADEMY_CREATED,
      targetType: AUDIT_TARGET_TYPES.ACADEMY,
      targetId: academy.id,
      targetLabel: academy.academy_name,
      academyId: academy.id,
      after: {
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        status: academy.status,
        contract_status: academy.contract_status,
      },
      metadata: {
        game_configs_created: gameConfigs.length,
        game006_enabled: game006Config?.enabled === true,
      },
    });

    return jsonResponse({
      success: true,
      data: {
        academy,
        game_configs_created: gameConfigs.length,
        game006_enabled: game006Config?.enabled === true,
        game_configs: gameConfigs,
      },
    });
  } catch (error) {
    return jsonResponse(fail('ONBOARDING-012', error.message), { status: 500 });
  }
}