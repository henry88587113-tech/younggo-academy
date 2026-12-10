import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  getJsonBody, fail,
  isValidPeriod, resolveRankingDateRange, filterResultsByDate,
  filterResultsByStudentIds, buildRankingEntries, sortRankingEntries, assignRanks,
  fetchAcademyGameResults, buildStudentMap, buildClassMap,
  resolveStudentRankingContext,
} from '../../shared/ranking.ts';

/**
 * ranking_getMyRank (Student)
 * 현재 로그인한 학생의 랭킹 정보 반환.
 * student_id, academy_id, class_id 모두 서버에서 결정한다 (URL/body 무시).
 *
 * 입력: period, scope(ACADEMY|CLASS|GAME), game_code(optional for GAME scope)
 * 출력: my_rank, total_participants, my_entry, leaderboard(top 20), period, scope, has_data
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentRankingContext(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { student_id, academy_id, class_id, svc } = ctx;
    const body = await getJsonBody(req);

    const period = body.period || 'ALL_TIME';
    if (!isValidPeriod(period)) {
      return jsonResponse(fail('RANKING-003', '유효하지 않은 기간입니다.'));
    }
    const scope = body.scope || 'ACADEMY';
    const game_code = body.game_code || null;

    const [allResults, studentMap, classMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    let filtered = filterResultsByDate(allResults, resolveRankingDateRange(period).cutoff);
    if (game_code) {
      filtered = filtered.filter((r) => r.game_code === game_code);
    }

    if (scope === 'CLASS') {
      if (!class_id) {
        return jsonResponse({
          success: true,
          data: {
            my_rank: null,
            total_participants: 0,
            my_entry: null,
            leaderboard: [],
            period,
            scope,
            has_data: false,
            message: '소속반이 없습니다.',
          },
        });
      }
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

    const myEntry = ranked.find((e) => e.student_id === student_id);
    const myRank = myEntry ? myEntry.rank : null;
    const totalCount = ranked.length;

    const leaderboard = ranked.slice(0, 20).map((e) => {
      const s = studentMap[e.student_id] || {};
      return {
        rank: e.rank,
        student_id: e.student_id,
        student_name: s.student_name || '-',
        student_number: s.student_number || '-',
        nickname: s.nickname || null,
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
        is_me: e.student_id === student_id,
      };
    });

    let myEntryData = null;
    if (myEntry) {
      const s = studentMap[myEntry.student_id] || {};
      myEntryData = {
        rank: myEntry.rank,
        student_id: myEntry.student_id,
        student_name: s.student_name || '-',
        student_number: s.student_number || '-',
        nickname: s.nickname || null,
        class_name: s.class_id ? (classMap[s.class_id]?.class_name || '-') : '-',
        level: s.level || null,
        ranking_score: myEntry.ranking_score,
        total_plays: myEntry.total_plays,
        total_questions: myEntry.total_questions,
        total_correct: myEntry.total_correct,
        total_wrong: myEntry.total_wrong,
        overall_accuracy: myEntry.overall_accuracy,
        total_learning_time: myEntry.total_learning_time,
        last_completed_at: myEntry.last_completed_at,
      };
    }

    return jsonResponse({
      success: true,
      data: {
        my_rank: myRank,
        total_participants: totalCount,
        my_entry: myEntryData,
        leaderboard,
        period,
        scope,
        has_data: totalCount > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('RANKING-004', error.message), { status: 500 });
  }
}