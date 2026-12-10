import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';

/**
 * student_listAvailableGames
 * 학생 포털 게임 목록 페이지에서 사용.
 * 학생의 academy에 허용된 AcademyGameConfig를 기준으로 사용 가능한 게임을 반환한다.
 * student_id, academy_id는 서버에서 결정한다.
 * MVP READY 4종(GAME-001/004/006/009) playable=true, 나머지는 "준비 중" 표시용.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const result = await resolveStudentPlayContext(base44);
    if (result.error_code) {
      return jsonResponse({
        success: false,
        error_code: result.error_code,
        error_message: result.error_message,
      });
    }
    const svc = base44.asServiceRole;
    const academy_id = result.academy.id;

    const [games, configs] = await Promise.all([
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code'),
      svc.entities.AcademyGameConfig.filter({ academy_id }),
    ]);

    const configMap = {};
    (configs || []).forEach((c) => {
      configMap[c.game_code] = c.enabled;
    });

    const merged = (games || []).map((g) => ({
      game_code: g.game_code,
      game_name: g.game_name,
      category: g.category,
      description: g.description,
      enabled: configMap[g.game_code] === true,
      playable: ['GAME-006', 'GAME-001', 'GAME-004', 'GAME-009'].includes(g.game_code) && configMap[g.game_code] === true,
    }));

    return jsonResponse({ success: true, data: { games: merged } });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'STUDENT-PLAY-001', error_message: error.message },
      { status: 500 }
    );
  }
}