import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import {
  aggregateGameResults,
  resolveDateRange,
  filterByDate,
  filterByGame,
  groupByDate,
} from '../../shared/learningAnalytics.ts';

/**
 * hq_getAnalyticsOverview
 * HQ 관리자가 전체 학원의 학습 현황을 중앙 조회한다 (READ ONLY).
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Student / Teacher → AUTH-ACCESS-DENIED.
 *
 * academy_id는 "필터" 용도로만 사용한다 (authorization 아님).
 *
 * 재사용:
 *   - aggregateGameResults (learningAnalytics.ts) — 동일 집계 공식
 *   - resolveDateRange / filterByDate / filterByGame / groupByDate — 동일 필터 규칙
 *
 * 성능:
 *   - Academy.list 1회, StudentProfile.list 1회, GameResult.list 1회, GameCatalog.list 1회
 *   - N+1 없음 (학원 수 × function 호출 방식 금지)
 *   - 한계: GameResult FETCH_BATCH(5000) cap. 초과 시 최신 5000건만 집계.
 *
 * 반환: { success, data: { summary, academy_summary, game_breakdown, daily_trend, has_data } }
 */
const MAX_GAME_RESULTS = 5000;
const MAX_STUDENTS = 5000;
const MAX_ACADEMIES = 500;

const VALID_DATE_FILTERS = ['ALL', '7d', '30d'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);

    // --- Filter params (all optional, filter only) ---
    const academy_id = body.academy_id || null;
    const date_filter = VALID_DATE_FILTERS.includes(body.date_filter) ? body.date_filter : 'ALL';
    const game_code = body.game_code || null;

    // --- 1. Fetch all data in parallel (single batch, no N+1) ---
    const [academies, students, gameResults, gameCatalog] = await Promise.all([
      svc.entities.Academy.list('-created_date', MAX_ACADEMIES),
      svc.entities.StudentProfile.list('-created_date', MAX_STUDENTS),
      svc.entities.GameResult.list('-created_date', MAX_GAME_RESULTS),
      svc.entities.GameCatalog.list('-created_date', 100),
    ]);

    // --- 2. Build lookup maps ---
    const academyMap = {};
    (academies || []).forEach((a) => {
      academyMap[a.id] = a;
    });

    const gameCatalogMap = {};
    (gameCatalog || []).forEach((g) => {
      gameCatalogMap[g.game_code] = g.game_name;
    });

    // Students grouped by academy
    const studentsByAcademy = {};
    (students || []).forEach((s) => {
      if (!studentsByAcademy[s.academy_id]) studentsByAcademy[s.academy_id] = [];
      studentsByAcademy[s.academy_id].push(s);
    });

    // --- 3. Apply filters to GameResult ---
    let results = gameResults || [];
    if (academy_id) {
      results = results.filter((r) => r.academy_id === academy_id);
    }
    const { cutoff, days } = resolveDateRange(date_filter);
    results = filterByDate(results, cutoff);
    results = filterByGame(results, game_code);

    // --- 4. Overall Summary ---
    const totalAcademies = (academies || []).length;
    const activeAcademies = (academies || []).filter((a) => a.status === 'ACTIVE').length;

    const allStudents = academy_id ? (studentsByAcademy[academy_id] || []) : (students || []);
    const totalStudents = allStudents.length;
    const activeStudentCount = allStudents.filter((s) => s.status === 'ACTIVE').length;

    const participatingStudentIds = [...new Set(results.map((r) => r.student_id).filter(Boolean))];
    const participatingStudentCount = participatingStudentIds.length;

    const agg = aggregateGameResults(results);
    const avgPlaysPerStudent = participatingStudentCount > 0
      ? Math.round((agg.total_plays / participatingStudentCount) * 100) / 100
      : 0;

    const summary = {
      total_academies: totalAcademies,
      active_academies: activeAcademies,
      total_students: totalStudents,
      active_student_count: activeStudentCount,
      participating_student_count: participatingStudentCount,
      total_plays: agg.total_plays,
      total_questions: agg.total_questions,
      total_correct: agg.total_correct,
      total_wrong: agg.total_wrong,
      overall_accuracy: agg.overall_accuracy,
      total_learning_time: agg.total_learning_time,
      avg_plays_per_student: avgPlaysPerStudent,
    };

    // --- 5. Academy Summary (per academy) ---
    const resultsByAcademy = {};
    results.forEach((r) => {
      if (!resultsByAcademy[r.academy_id]) resultsByAcademy[r.academy_id] = [];
      resultsByAcademy[r.academy_id].push(r);
    });

    const academySummary = [];
    const academyIds = academy_id ? [academy_id] : Object.keys(academyMap);
    for (const aid of academyIds) {
      const academy = academyMap[aid];
      if (!academy) continue;
      const academyStudents = studentsByAcademy[aid] || [];
      const academyResults = resultsByAcademy[aid] || [];
      const aAgg = aggregateGameResults(academyResults);
      const aParticipating = [...new Set(academyResults.map((r) => r.student_id).filter(Boolean))];

      // last_activity_at from most recent GameResult
      let lastActivityAt = null;
      for (const r of academyResults) {
        const dt = r.completed_at || r.created_date;
        if (dt && (!lastActivityAt || new Date(dt) > new Date(lastActivityAt))) {
          lastActivityAt = dt;
        }
      }

      academySummary.push({
        academy_id: aid,
        academy_code: academy.academy_code || '',
        academy_name: academy.academy_name || '',
        academy_status: academy.status || '',
        student_count: academyStudents.length,
        active_student_count: academyStudents.filter((s) => s.status === 'ACTIVE').length,
        participating_student_count: aParticipating.length,
        total_plays: aAgg.total_plays,
        total_questions: aAgg.total_questions,
        overall_accuracy: aAgg.overall_accuracy,
        total_learning_time: aAgg.total_learning_time,
        last_activity_at: lastActivityAt,
      });
    }
    academySummary.sort((a, b) => b.total_plays - a.total_plays);

    // --- 6. Game Breakdown (per game) ---
    const byGame = {};
    results.forEach((r) => {
      const gc = r.game_code;
      if (!gc) return;
      if (!byGame[gc]) byGame[gc] = [];
      byGame[gc].push(r);
    });
    const gameBreakdown = [];
    for (const [gc, gameResultsArr] of Object.entries(byGame)) {
      const gAgg = aggregateGameResults(gameResultsArr);
      const gStudents = [...new Set(gameResultsArr.map((r) => r.student_id).filter(Boolean))];
      gameBreakdown.push({
        game_code: gc,
        game_name: gameCatalogMap[gc] || gc,
        total_plays: gAgg.total_plays,
        total_questions: gAgg.total_questions,
        total_correct: gAgg.total_correct,
        overall_accuracy: gAgg.overall_accuracy,
        total_learning_time: gAgg.total_learning_time,
        participating_student_count: gStudents.length,
      });
    }
    gameBreakdown.sort((a, b) => b.total_plays - a.total_plays);

    // --- 7. Daily Trend (reuse groupByDate) ---
    const trendDays = days || 30;
    const byDate = groupByDate(results);
    const dailyTrend = [];
    for (let i = trendDays - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayResults = byDate[key] || [];
      const dayAgg = aggregateGameResults(dayResults);
      dailyTrend.push({
        date: key,
        total_plays: dayAgg.total_plays,
        total_questions: dayAgg.total_questions,
        total_correct: dayAgg.total_correct,
        total_learning_time: dayAgg.total_learning_time,
        overall_accuracy: dayAgg.overall_accuracy,
      });
    }

    return jsonResponse({
      success: true,
      data: {
        summary,
        academy_summary: academySummary,
        game_breakdown: gameBreakdown,
        daily_trend: dailyTrend,
        has_data: results.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-ANALYTICS-001', error.message), { status: 500 });
  }
}