import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/academyQuestions.ts';

/**
 * question_stats
 * 학원 관리자 화면(게임관리·문제관리)에서 게임별·코스별 ACTIVE 문항 수를 정확히 보여 준다.
 * 목록 API 는 페이지 상한(500)이 있어 전체 집계에 쓰면 수가 잘리므로,
 * GLOBAL + 자기 학원 ACADEMY 문제를 전부 읽어 집계만 돌려준다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;

    const [globalRows, academyRows] = await Promise.all([
      svc.entities.Question.filter({ owner_type: 'GLOBAL' }),
      svc.entities.Question.filter({ owner_type: 'ACADEMY', academy_id }),
    ]);
    const all = [...(globalRows || []), ...(academyRows || [])];

    const byGame = {};
    const byLevel = {};
    const byGameLevel = {};
    let activeTotal = 0;
    let archivedTotal = 0;

    for (const q of all) {
      if (q.status === 'ARCHIVED') {
        archivedTotal += 1;
        continue;
      }
      if (q.status !== 'ACTIVE') continue;
      activeTotal += 1;
      const game = q.game_code || '미지정';
      const level = q.level_tag || '미지정';
      byGame[game] = (byGame[game] || 0) + 1;
      byLevel[level] = (byLevel[level] || 0) + 1;
      if (!byGameLevel[game]) byGameLevel[game] = {};
      byGameLevel[game][level] = (byGameLevel[game][level] || 0) + 1;
    }

    return jsonResponse({
      success: true,
      data: {
        total: all.length,
        active_total: activeTotal,
        archived_total: archivedTotal,
        byGame,
        byLevel,
        byGameLevel,
      },
    });
  } catch (error) {
    return jsonResponse(fail('QUESTION-STATS-001', error.message), { status: 500 });
  }
}
