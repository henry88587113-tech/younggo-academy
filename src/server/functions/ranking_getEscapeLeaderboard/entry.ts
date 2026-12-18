import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';
import {
  isValidPeriod, resolveRankingDateRange, filterResultsByDate,
  buildStudentMap, buildClassMap, paginate,
} from '../../shared/ranking.ts';
import {
  fetchAcademyEscapeRecords, attachEscapeStudentInfo, buildEscapeRanking,
  normalizeEscapeCourseFilter, ESCAPE_COURSE_ALL,
} from '../../shared/escapeRank.ts';

/**
 * ranking_getEscapeLeaderboard (Academy Admin)
 * 학원 내부 '🔑 방탈랭킹' — 방탈출 전용 랭킹보드.
 * 일반 게임 누적 랭킹(GameResult)과 섞지 않고 EscapeRecord 만 집계한다.
 * academy_id 는 membership 에서 도출하며 body 의 academy_id 를 무시한다.
 *
 * 입력: period(DAILY|WEEKLY|MONTHLY|ALL_TIME), course(ALL|초등|중등|고등|수능), limit, offset
 * 출력: leaderboard[](최단 탈출 시간 빠른 순 · 최고 점수 · 탈출 횟수), total_count, period, course, has_data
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
    const course = normalizeEscapeCourseFilter(body.course);
    if (!course) {
      return jsonResponse(fail('ESCAPE-RANK-001', '유효하지 않은 방탈출 코스입니다.'));
    }
    const limit = Math.min(200, Math.max(1, parseInt(body.limit) || 100));
    const offset = Math.max(0, parseInt(body.offset) || 0);

    const [allRecords, studentMap, classMap] = await Promise.all([
      fetchAcademyEscapeRecords(svc, academy_id),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    const { cutoff } = resolveRankingDateRange(period);
    const filtered = filterResultsByDate(allRecords, cutoff);
    const ranked = buildEscapeRanking(filtered, { course });

    const leaderboard = paginate(
      attachEscapeStudentInfo(ranked, { studentMap, classMap }),
      limit,
      offset,
    );

    return jsonResponse({
      success: true,
      data: {
        leaderboard,
        total_count: ranked.length,
        period,
        course: course || ESCAPE_COURSE_ALL,
        has_data: ranked.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('ESCAPE-RANK-004', error.message), { status: 500 });
  }
}
