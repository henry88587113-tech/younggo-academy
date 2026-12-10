import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  isValidPeriod, resolveRankingDateRange, filterResultsByDate, filterResultsByGame,
  filterResultsByStudentIds, buildRankingEntries, sortRankingEntries, assignRanks,
  fetchAcademyGameResults, buildStudentMap,
  validateClassInAcademy, paginate,
} from '../../shared/ranking.ts';

/**
 * ranking_getClassLeaderboard (Academy Admin)
 * 특정 반 랭킹보드 반환.
 * class_id는 반드시 자기 학원 소속이어야 한다 (validateClassInAcademy).
 *
 * 입력: class_id(required), period, game_code(optional), limit, offset
 * 출력: class_info, leaderboard[], total_count, period, has_data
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
    const class_id = body.class_id;
    const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
    if (classCheck.error) return jsonResponse(classCheck.error);
    const cls = classCheck.cls;

    const game_code = body.game_code || null;
    const limit = Math.min(200, Math.max(1, parseInt(body.limit) || 100));
    const offset = Math.max(0, parseInt(body.offset) || 0);

    const [allResults, studentMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id),
      buildStudentMap(svc, academy_id),
    ]);

    const classStudentIds = new Set(
      Object.entries(studentMap)
        .filter(([_, s]) => s.class_id === class_id)
        .map(([id]) => id)
    );

    let filtered = filterResultsByDate(allResults, resolveRankingDateRange(period).cutoff);
    filtered = filterResultsByGame(filtered, game_code);
    filtered = filterResultsByStudentIds(filtered, classStudentIds);

    const entries = buildRankingEntries(filtered);
    const sorted = sortRankingEntries(entries);
    const ranked = assignRanks(sorted);

    const leaderboard = paginate(ranked, limit, offset).map((e) => {
      const s = studentMap[e.student_id] || {};
      return {
        rank: e.rank,
        student_id: e.student_id,
        student_name: s.student_name || '-',
        student_number: s.student_number || '-',
        nickname: s.nickname || null,
        class_name: cls.class_name,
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
        class_info: {
          class_id: cls.id,
          class_name: cls.class_name,
          class_code: cls.class_code || '-',
        },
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