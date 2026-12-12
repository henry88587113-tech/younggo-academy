import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody } from '../../shared/academyPeople.ts';
import { analyzeHomework, DEFAULT_WINDOW_DAYS } from '../../shared/homeworkAnalytics.ts';

/**
 * homework_listAcademyIncomplete (Academy Owner/Admin — READ ONLY)
 * 원장님 대시보드/숙제 현황 화면용 "게임 숙제 미완료자 현황".
 *
 *  - resolveAcademy() 로 OWNER/ADMIN 권한 + academy_id 서버 결정 (body.academy_id 무시).
 *  - LearningAssignment / LearningAssignmentItem / GameSession / GameResult 를
 *    한 번에 읽어 학생별 완료·진행중·기한 임박·지연을 계산한다 (N+1 없음).
 *  - raw entity 반환 금지 — 화면에 필요한 DTO 만 반환.
 */

const ERROR_PREFIX = 'HOMEWORK-LIST';
const STUDENT_LIMIT = 500;
const CLASS_LIMIT = 200;
const ASSIGNMENT_LIMIT = 500;
const ITEM_LIMIT = 2000;
const SESSION_LIMIT = 3000;
const RESULT_LIMIT = 3000;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error.error_code, message: ctx.error.error_message } },
        { status: 403 }
      );
    }
    const { academy_id, svc } = ctx;

    const body = await getJsonBody(req);
    const windowDays = Math.min(
      60,
      Math.max(1, Number(body.window_days) || DEFAULT_WINDOW_DAYS)
    );

    const [studentsRaw, classesRaw, assignmentsRaw, itemsRaw, sessionsRaw, resultsRaw, catalogRaw] =
      await Promise.all([
        svc.entities.StudentProfile.filter({ academy_id, status: 'ACTIVE' }, 'student_name', STUDENT_LIMIT),
        svc.entities.AcademyClass.filter({ academy_id }, 'class_name', CLASS_LIMIT),
        svc.entities.LearningAssignment.filter({ academy_id, status: 'PUBLISHED' }, '-published_at', ASSIGNMENT_LIMIT),
        svc.entities.LearningAssignmentItem.filter({ academy_id }, 'sequence_no', ITEM_LIMIT),
        svc.entities.GameSession.filter({ academy_id }, '-created_date', SESSION_LIMIT),
        svc.entities.GameResult.filter({ academy_id }, '-completed_at', RESULT_LIMIT),
        svc.entities.GameCatalog.filter({}, '-created_date', 100),
      ]);

    const students = studentsRaw || [];
    const classes = classesRaw || [];
    const assignments = assignmentsRaw || [];
    const items = itemsRaw || [];
    const sessions = sessionsRaw || [];
    const results = resultsRaw || [];

    const classMap: Record<string, string> = {};
    for (const c of classes) classMap[c.id] = c.class_name;

    const gameNames: Record<string, string> = {};
    for (const g of catalogRaw || []) gameNames[g.game_code] = g.game_name || g.game_code;

    const assignmentIds = new Set(assignments.map((a) => a.id));
    const scopedItems = items.filter((it) => assignmentIds.has(it.assignment_id));

    const { students: rows, summary } = analyzeHomework({
      students,
      assignments,
      items: scopedItems,
      results,
      sessions,
      classMap,
      windowDays,
    });

    // 게임 이름을 붙여 반환 (화면에서 코드가 그대로 보이지 않도록)
    const studentsOut = rows.map((row) => ({
      ...row,
      missing: row.missing.map((m) => ({
        ...m,
        items: m.items.map((i) => ({ ...i, game_name: gameNames[i.game_code] || i.game_code })),
        missing_game_names: m.items
          .filter((i) => !i.completed)
          .map((i) => gameNames[i.game_code] || i.game_code),
      })),
    }));

    const classRows = classes
      .map((c) => {
        const inClass = studentsOut.filter((s) => s.class_id === c.id);
        return {
          class_id: c.id,
          class_name: c.class_name,
          students: inClass.length,
          students_incomplete: inClass.filter((s) => s.incomplete_assignments > 0).length,
          overdue_items: inClass.reduce((sum, s) => sum + s.overdue_assignments, 0),
        };
      })
      .filter((c) => c.students > 0 || c.students_incomplete > 0);

    return jsonResponse({
      ok: true,
      data: {
        generated_at: new Date().toISOString(),
        window_days: windowDays,
        summary,
        students: studentsOut,
        classes: classRows,
        game_names: gameNames,
        partial: {
          students: students.length >= STUDENT_LIMIT,
          assignments: assignments.length >= ASSIGNMENT_LIMIT,
          results: results.length >= RESULT_LIMIT,
          sessions: sessions.length >= SESSION_LIMIT,
        },
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: `${ERROR_PREFIX}-500`,
          message: error?.message || '게임 숙제 현황을 불러오지 못했습니다.',
        },
      },
      { status: 500 }
    );
  }
}
