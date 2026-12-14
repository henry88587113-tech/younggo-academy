import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';
import { QUESTION_LEVELS } from '../../shared/questionLevels.ts';
import { mergeCatalog, isGameEnabled } from '../../shared/gameCatalog.ts';

/**
 * student_listAvailableGames
 * 학생 포털 게임 목록 페이지에서 사용.
 * 학생의 academy에 허용된 AcademyGameConfig를 기준으로 사용 가능한 게임을 반환한다.
 * student_id, academy_id는 서버에서 결정한다.
 * 18종 게임(GAME-001~018) 모두 playable=true — 코스(초등/중등/고등/수능/초등 교재용/수능시험 교재용)를 골라 플레이한다.
 * 카탈로그는 Firestore GameCatalog + 기본 카탈로그(gameMeta.js)를 합쳐서 내려 준다. (새 게임 자동 노출)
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

    const merged = mergeCatalog(games || [])
      .filter((g) => g.status === 'ACTIVE')
      .map((g) => ({
        game_code: g.game_code,
        game_name: g.game_name,
        category: g.category,
        description: g.description,
        enabled: isGameEnabled(configs, g.game_code),
        playable: isGameEnabled(configs, g.game_code),
        levels: QUESTION_LEVELS,
      }));

    return jsonResponse({ success: true, data: { games: merged } });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'STUDENT-PLAY-001', error_message: error.message },
      { status: 500 }
    );
  }
}