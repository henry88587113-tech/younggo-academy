import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  isValidPeriod, resolveRankingDateRange, filterResultsByDate,
  filterResultsByStudentIds, buildRankingEntries, sortRankingEntries, assignRanks,
  fetchAcademyGameResults, buildStudentMap, buildClassMap,
  validateClassInAcademy, paginate,
} from '../../shared/ranking.ts';

/**
 * ranking_getGameLeaderboard (Academy Admin)
 * 특정 게임 랭킹보드 반환.
 * game_code는 필수이며, class_id(optional)로 반 필터링 가능.
 *
 * 입력: game_code(required), period, class_id(optional), limit, offset
 * 출력: game_info, leaderboard[], total_count, period, has_data
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const period = body.period || 'ALL_TIME';
    if (!isValidPeriod(period)) {
      return jsonResponse(fail('RANKING-003', '유효하지 않은 기간입니다.'));
    }
    const game_code = body.game_code;
    if (!game_code) {
      return jsonResponse(fail('RANKING-001', 'game_code가 필요합니다.'));
    }
    const class_id = body.class_id || null;
    if (class_id) {
      const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
      if (classCheck.error) return jsonResponse(classCheck.error);
    }

    const limit = Math.min(200, Math.max(1, parseInt(body.limit) || 100));
    const offset = Math.max(0, parseInt(body.offset) || 0);

    const [allResults, studentMap, classMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    let filtered = filterResultsByDate(allResults, resolveRankingDateRange(period).cutoff);
    filtered = filtered.filter((r) => r.game_code === game_code);

    if (class_id) {
      const classStudentIds = new Set(
        Object.entries(studentMap)
          .filter(([_, s]) => s.class_id === class_id)
          .map(([id]) => id)
      );
      filtered = filterResultsByStudentIds(filtered, classStudentIds);
    }

    const entries = buildRankingEntries(filtered);
    const sorted = sortRankingEntries(entries);
    const ranked = assignRanks(sorted);

    let game_name = game_code;
    try {
      const games = await svc.entities.GameCatalog.filter({ game_code });
      if (games.length > 0) game_name = games[0].game_name;
    } catch (e) { /* ignore */ }

    const leaderboard = paginate(ranked, limit, offset).map((e) => {
      const s = studentMap[e.student_id] || {};
      return {
        rank: e.rank,
        student_id: e.student_id,
        student_name: s.student_name || '-',
        student_number: s.student_number || '-',
        nickname: s.nickname || null,
        class_id: s.class_id || null,
        class_name: s.class_id ? (classMap[s.class_id]?.class_name || '-') : '-',
        level: s.level || null,
        ranking_score: e.ranking_score,
        total_plays: e.total_plays,
        total_questions: e.total_questions,
        total_correct: e.total_correct,
        total_wrong: e.total_wrong,
        overall_accuracy: e.overall_accuracy,
        total_learning_time: e.total_learning_time,
        last_completed_at: e.last_completed_at,
      };
    });

    return jsonResponse({
      success: true,
      data: {
        game_info: { game_code, game_name },
        leaderboard,
        total_count: ranked.length,
        period,
        has_data: ranked.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('RANKING-004', error.message), { status: 500 });
  }
}