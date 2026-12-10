import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { findAcademyByCode } from '../../shared/academySiteAuth.ts';

/**
 * academySite_getPublic
 * academy_code로 공개된 학원 사이트 정보를 조회한다.
 * - published=true인 config만 반환
 * - enabled games 목록 포함
 * - 인증 불필요 (public)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }
    const academy_code = body.academy_code;
    if (!academy_code) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-010',
        error_message: '학원 코드가 필요합니다.',
      });
    }

    const academy = await findAcademyByCode(svc, academy_code);
    if (!academy) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-011',
        error_message: '해당 학원을 찾을 수 없습니다.',
      });
    }

    if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
      return jsonResponse({
        success: false,
        error_code: 'SITE-012',
        error_message: '해당 학원은 접근이 제한된 상태입니다.',
      });
    }

    const configs = await svc.entities.AcademySiteConfig.filter({ academy_id: academy.id });
    if (!configs || configs.length === 0) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-013',
        error_message: '아직 공개된 사이트가 없습니다.',
      });
    }

    const config = configs[0];
    if (!config.published) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-014',
        error_message: '아직 공개되지 않은 사이트입니다.',
      });
    }

    // enabled games
    const gameConfigs = await svc.entities.AcademyGameConfig.filter({
      academy_id: academy.id,
      enabled: true,
    });
    const gameCodes = gameConfigs.map((g) => g.game_code);
    let games = [];
    if (gameCodes.length > 0) {
      const catalog = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' });
      games = catalog
        .filter((g) => gameCodes.includes(g.game_code))
        .sort((a, b) => String(a.game_code).localeCompare(String(b.game_code)));
    }

    return jsonResponse({
      success: true,
      data: {
        academy,
        config,
        enabled_games: games,
      },
    });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'SITE-015', error_message: error.message },
      { status: 500 }
    );
  }
}