import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import {
  isValidPeriod, resolveRankingDateRange, filterResultsByDate, filterResultsByStudentIds,
  buildStudentMap, buildClassMap, resolveStudentRankingContext,
} from '../../shared/ranking.ts';
import {
  fetchAcademyEscapeRecords, attachEscapeStudentInfo, buildEscapeRanking,
  normalizeEscapeCourseFilter, ESCAPE_COURSE_ALL,
} from '../../shared/escapeRank.ts';

/**
 * ranking_getEscapeMyRank (Student)
 * 학생 포털 '🔑 방탈랭킹' — 방탈출 전용 랭킹에서 내 순위와 Top 20.
 * 일반 게임 누적 랭킹(GameResult)과 섞지 않고 EscapeRecord 만 집계한다.
 * student_id / academy_id / class_id 모두 서버가 로그인에서 결정한다.
 *
 * 입력: period, course(ALL|초등|중등|고등|수능), scope(ACADEMY|CLASS)
 * 출력: my_rank, total_participants, my_entry(최단 탈출 시간 · 최고 점수 · 탈출 횟수), leaderboard(Top 20), has_data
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
    const course = normalizeEscapeCourseFilter(body.course);
    if (!course) {
      return jsonResponse(fail('ESCAPE-RANK-001', '유효하지 않은 방탈출 코스입니다.'));
    }
    const scope = body.scope === 'CLASS' ? 'CLASS' : 'ACADEMY';

    const [allRecords, studentMap, classMap] = await Promise.all([
      fetchAcademyEscapeRecords(svc, academy_id),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    let filtered = filterResultsByDate(allRecords, resolveRankingDateRange(period).cutoff);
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
            course: course || ESCAPE_COURSE_ALL,
            scope,
            has_data: false,
            message: '소속반이 없습니다.',
          },
        });
      }
      const classStudentIds = new Set(
        Object.entries(studentMap)
          .filter(([, s]) => s.class_id === class_id)
          .map(([id]) => id),
      );
      filtered = filterResultsByStudentIds(filtered, classStudentIds);
    }

    const ranked = buildEscapeRanking(filtered, { course });
    const decorated = attachEscapeStudentInfo(ranked, { studentMap, classMap, selfStudentId: student_id });
    const myEntry = decorated.find((e) => e.student_id === student_id) || null;

    return jsonResponse({
      success: true,
      data: {
        my_rank: myEntry ? myEntry.rank : null,
        total_participants: decorated.length,
        my_entry: myEntry,
        leaderboard: decorated.slice(0, 20),
        period,
        course: course || ESCAPE_COURSE_ALL,
        scope,
        has_data: decorated.length > 0,
        message: decorated.length === 0 ? '아직 방탈출 완주 기록이 없습니다.' : '',
      },
    });
  } catch (error) {
    return jsonResponse(fail('ESCAPE-RANK-004', error.message), { status: 500 });
  }
}
