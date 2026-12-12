import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, fail } from '../../shared/academyQuestions.ts';
import { analyzeHomework } from '../../shared/homeworkAnalytics.ts';
import { buildGrowth } from '../../shared/learningGrowth.ts';

/**
 * hq_getLearningOps (HQ — READ ONLY)
 * 본사 관리 화면용 학습 운영 스냅샷 (전 학원 한 번에).
 *
 *  1) 게임 숙제 미완료 현황 — 학원별 미완료 학생 수, 지연 건수, 상위 미완료 학생
 *  2) 학습 효과 상승 — 학원별 최근 4주 정답률 변화(Δ)와 성장/하락 학생 수
 *
 * 원칙:
 *  - resolveHQ() 로 HQ 권한 검증. 특정 학원 필터(academy_id)는 "필터"일 뿐 권한이 아니다.
 *  - 전 학원 데이터를 배치로 한 번만 읽고 학원 단위로 나눠 계산한다 (N+1 없음).
 *  - 한도 도달 시 partial 플래그로 잘림 가능성을 명시한다.
 */

const MAX_ACADEMIES = 500;
const MAX_STUDENTS = 5000;
const MAX_CLASSES = 1000;
const MAX_ASSIGNMENTS = 2000;
const MAX_ITEMS = 5000;
const MAX_SESSIONS = 5000;
const MAX_RESULTS = 5000;
const GROWTH_WEEKS = 4;

function groupByAcademy(list, academyId) {
  const out = {};
  for (const row of list || []) {
    const key = typeof academyId === 'function' ? academyId(row) : row.academy_id;
    if (!key) continue;
    if (!out[key]) out[key] = [];
    out[key].push(row);
  }
  return out;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const [
      academiesRaw,
      studentsRaw,
      classesRaw,
      assignmentsRaw,
      itemsRaw,
      sessionsRaw,
      resultsRaw,
      catalogRaw,
    ] = await Promise.all([
      svc.entities.Academy.list('-created_date', MAX_ACADEMIES),
      svc.entities.StudentProfile.list('-created_date', MAX_STUDENTS),
      svc.entities.AcademyClass.list('-created_date', MAX_CLASSES),
      svc.entities.LearningAssignment.filter({ status: 'PUBLISHED' }, '-published_at', MAX_ASSIGNMENTS),
      svc.entities.LearningAssignmentItem.list('-created_date', MAX_ITEMS),
      svc.entities.GameSession.list('-created_date', MAX_SESSIONS),
      svc.entities.GameResult.list('-completed_at', MAX_RESULTS),
      svc.entities.GameCatalog.list('-created_date', 100),
    ]);

    const academies = academiesRaw || [];
    const students = studentsRaw || [];
    const classes = classesRaw || [];
    const assignments = assignmentsRaw || [];
    const items = itemsRaw || [];
    const sessions = sessionsRaw || [];
    const results = resultsRaw || [];

    const gameNames = {};
    for (const g of catalogRaw || []) gameNames[g.game_code] = g.game_name || g.game_code;

    const studentsByAcademy = groupByAcademy(students);
    const classesByAcademy = groupByAcademy(classes);
    const assignmentsByAcademy = groupByAcademy(assignments);
    const sessionsByAcademy = groupByAcademy(sessions);
    const resultsByAcademy = groupByAcademy(results);
    const itemsByAcademy = groupByAcademy(items);

    const homeworkRows = [];
    const growthRows = [];
    let totalIncompleteStudents = 0;
    let totalOverdue = 0;
    let totalDueSoon = 0;
    let totalStudents = 0;
    let totalSessions = 0;

    for (const academy of academies) {
      const aid = academy.id;
      const academyStudents = (studentsByAcademy[aid] || []).filter((s) => s.status === 'ACTIVE');
      if (academyStudents.length === 0) continue;

      const classMap = {};
      for (const c of classesByAcademy[aid] || []) classMap[c.id] = c.class_name;

      const assignmentIds = new Set((assignmentsByAcademy[aid] || []).map((a) => a.id));
      const academyItems = (itemsByAcademy[aid] || []).filter((it) => assignmentIds.has(it.assignment_id));

      /* --- 1) 숙제 미완료 --- */
      const { students: hwRows, summary } = analyzeHomework({
        students: academyStudents,
        assignments: assignmentsByAcademy[aid] || [],
        items: academyItems,
        results: resultsByAcademy[aid] || [],
        sessions: sessionsByAcademy[aid] || [],
        classMap,
      });

      const top = hwRows
        .filter((r) => r.incomplete_assignments > 0)
        .slice(0, 3)
        .map((r) => ({
          student_name: r.student_name,
          class_name: r.class_name,
          status: r.status,
          missing_names: [...new Set(r.missing.flatMap((m) => m.missing_games.map((g) => gameNames[g] || g)))],
          overdue_days: r.max_overdue_days,
          incomplete_items: r.incomplete_items,
        }));

      homeworkRows.push({
        academy_id: aid,
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        students: summary.students_total,
        students_incomplete: summary.students_with_incomplete,
        incomplete_assignments: summary.incomplete_assignments,
        overdue_assignments: summary.overdue_assignments,
        due_soon_assignments: summary.due_soon_assignments,
        completion_rate: summary.completion_rate,
        top,
      });

      totalIncompleteStudents += summary.students_with_incomplete;
      totalOverdue += summary.overdue_assignments;
      totalDueSoon += summary.due_soon_assignments;
      totalStudents += summary.students_total;

      /* --- 2) 학습 성장 (최근 4주) --- */
      const growth = buildGrowth({
        results: resultsByAcademy[aid] || [],
        students: academyStudents,
        classMap,
        weeks: GROWTH_WEEKS,
        gameNames,
      });

      growthRows.push({
        academy_id: aid,
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        students: growth.summary.students,
        sessions: growth.summary.sessions,
        avg_accuracy: growth.summary.avg_accuracy,
        delta: growth.summary.delta,
        improving: growth.summary.improving,
        declining: growth.summary.declining,
        weekly: growth.weekly,
      });
      totalSessions += growth.summary.sessions;
    }

    homeworkRows.sort((a, b) => b.students_incomplete - a.students_incomplete || b.overdue_assignments - a.overdue_assignments);
    growthRows.sort((a, b) => b.delta - a.delta || b.sessions - a.sessions);

    return jsonResponse({
      success: true,
      data: {
        generated_at: new Date().toISOString(),
        homework: {
          summary: {
            academies: homeworkRows.length,
            students: totalStudents,
            students_incomplete: totalIncompleteStudents,
            overdue_assignments: totalOverdue,
            due_soon_assignments: totalDueSoon,
          },
          academies: homeworkRows,
        },
        growth: {
          weeks: GROWTH_WEEKS,
          summary: {
            academies: growthRows.length,
            sessions: totalSessions,
            improving_academies: growthRows.filter((r) => r.delta >= 1).length,
            declining_academies: growthRows.filter((r) => r.delta <= -1).length,
          },
          academies: growthRows,
        },
        partial: {
          students: students.length >= MAX_STUDENTS,
          results: results.length >= MAX_RESULTS,
          sessions: sessions.length >= MAX_SESSIONS,
          assignments: assignments.length >= MAX_ASSIGNMENTS,
        },
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-LEARNING-500', error?.message || '학습 운영 현황을 불러오지 못했습니다.'), {
      status: 500,
    });
  }
}
