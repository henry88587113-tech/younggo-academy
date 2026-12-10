import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  fetchAcademyGameResults, buildStudentMap, buildClassMap, buildTeacherMap,
  buildGameCatalogMap, aggregateGameResults, groupByDate, resolveDateRange,
  validateClassInAcademy,
} from '../../shared/learningAnalytics.ts';

/**
 * analytics_getAcademyOverview (Academy Admin)
 * 학원 학습통계 개요를 한 번에 반환 (Summary + Class Summary + Game Breakdown + Daily Trend).
 * academy_id는 membership에서 도출하며 body의 academy_id를 무시한다.
 * class_id 필터 선택 시 Summary/Game Breakdown/Trend는 해당 반으로 scope하고,
 * Class Summary는 항상 전체 반 기준으로 반환한다.
 *
 * 입력: date_filter(ALL|7d|30d), game_code, class_id( optional)
 * 출력: summary, class_summary[], game_breakdown[], daily_trend[], has_data
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const date_filter = body.date_filter || 'ALL';
    const game_code = body.game_code || null;
    const class_id = body.class_id || null;

    // Validate class if provided
    if (class_id) {
      const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
      if (classCheck.error) return jsonResponse(classCheck.error);
    }

    // Fetch all data in parallel
    const [allResults, studentMap, classMap, teacherMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id, { date_filter, game_code }),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
      buildTeacherMap(svc, academy_id),
    ]);

    // Scope results to class if class_id provided
    let scopedResults = allResults;
    if (class_id) {
      const classStudentIds = new Set(
        Object.entries(studentMap)
          .filter(([_, s]) => s.class_id === class_id)
          .map(([id]) => id)
      );
      scopedResults = allResults.filter((r) => classStudentIds.has(r.student_id));
    }

    // Resolve game names from scoped results
    const gameCodes = [...new Set(scopedResults.map((r) => r.game_code).filter(Boolean))];
    const gameCatalogMap = await buildGameCatalogMap(svc, gameCodes);

    // === Academy Summary (from scopedResults) ===
    let activeStudentIds = Object.entries(studentMap)
      .filter(([_, s]) => s.status === 'ACTIVE')
      .map(([id]) => id);
    if (class_id) {
      activeStudentIds = activeStudentIds.filter((id) => studentMap[id]?.class_id === class_id);
    }
    const active_student_count = activeStudentIds.length;

    const participatingStudentIds = [...new Set(scopedResults.map((r) => r.student_id).filter(Boolean))];
    const participating_student_count = participatingStudentIds.length;

    const agg = aggregateGameResults(scopedResults);
    const avg_plays_per_student = participating_student_count > 0
      ? Math.round((agg.total_plays / participating_student_count) * 100) / 100
      : 0;

    const summary = {
      active_student_count,
      participating_student_count,
      total_plays: agg.total_plays,
      total_questions: agg.total_questions,
      total_correct: agg.total_correct,
      total_wrong: agg.total_wrong,
      overall_accuracy: agg.overall_accuracy,
      total_learning_time: agg.total_learning_time,
      avg_plays_per_student,
    };

    // === Class Summary (from allResults - always full academy) ===
    const studentsByClass = {};
    const unassignedStudents = [];
    for (const [sid, s] of Object.entries(studentMap)) {
      if (s.class_id) {
        if (!studentsByClass[s.class_id]) studentsByClass[s.class_id] = [];
        studentsByClass[s.class_id].push(sid);
      } else {
        unassignedStudents.push(sid);
      }
    }

    const classSummary = [];
    for (const [classId, cls] of Object.entries(classMap)) {
      const classStudentIds = studentsByClass[classId] || [];
      const idSet = new Set(classStudentIds);
      const classResults = allResults.filter((r) => idSet.has(r.student_id));
      const classAgg = aggregateGameResults(classResults);
      const classParticipating = [...new Set(classResults.map((r) => r.student_id).filter(Boolean))];
      classSummary.push({
        class_id: classId,
        class_name: cls.class_name,
        class_code: cls.class_code || '-',
        teacher_name: cls.teacher_id ? (teacherMap[cls.teacher_id]?.teacher_name || '-') : '-',
        student_count: classStudentIds.length,
        participating_student_count: classParticipating.length,
        total_plays: classAgg.total_plays,
        total_questions: classAgg.total_questions,
        total_correct: classAgg.total_correct,
        total_wrong: classAgg.total_wrong,
        overall_accuracy: classAgg.overall_accuracy,
        total_learning_time: classAgg.total_learning_time,
      });
    }

    // Unassigned group
    if (unassignedStudents.length > 0) {
      const idSet = new Set(unassignedStudents);
      const unassignedResults = allResults.filter((r) => idSet.has(r.student_id));
      const unassignedAgg = aggregateGameResults(unassignedResults);
      const unassignedParticipating = [...new Set(unassignedResults.map((r) => r.student_id).filter(Boolean))];
      classSummary.push({
        class_id: null,
        class_name: '미배정',
        class_code: '-',
        teacher_name: '-',
        student_count: unassignedStudents.length,
        participating_student_count: unassignedParticipating.length,
        total_plays: unassignedAgg.total_plays,
        total_questions: unassignedAgg.total_questions,
        total_correct: unassignedAgg.total_correct,
        total_wrong: unassignedAgg.total_wrong,
        overall_accuracy: unassignedAgg.overall_accuracy,
        total_learning_time: unassignedAgg.total_learning_time,
      });
    }

    classSummary.sort((a, b) => b.total_plays - a.total_plays);

    // === Game Breakdown (from scopedResults) ===
    const gameBreakdown = [];
    const byGame = {};
    for (const r of scopedResults) {
      const gc = r.game_code;
      if (!gc) continue;
      if (!byGame[gc]) byGame[gc] = [];
      byGame[gc].push(r);
    }
    for (const [gc, results] of Object.entries(byGame)) {
      const gameAgg = aggregateGameResults(results);
      const gameStudents = [...new Set(results.map((r) => r.student_id).filter(Boolean))];
      gameBreakdown.push({
        game_code: gc,
        game_name: gameCatalogMap[gc] || gc,
        total_plays: gameAgg.total_plays,
        total_questions: gameAgg.total_questions,
        total_correct: gameAgg.total_correct,
        overall_accuracy: gameAgg.overall_accuracy,
        total_learning_time: gameAgg.total_learning_time,
        participating_student_count: gameStudents.length,
      });
    }
    gameBreakdown.sort((a, b) => b.total_plays - a.total_plays);

    // === Daily Trend (from scopedResults) ===
    const { days } = resolveDateRange(date_filter);
    const trendDays = days || 30;
    const byDate = groupByDate(scopedResults);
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
        class_summary: classSummary,
        game_breakdown: gameBreakdown,
        daily_trend: dailyTrend,
        has_data: scopedResults.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('ANALYTICS-003', error.message), { status: 500 });
  }
}