import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail, validateStudent,
} from '../../shared/learningHistory.ts';

/**
 * learning_getStudentHistory (Academy Admin)
 * academy_id는 membership에서 도출하며 body의 academy_id를 무시한다.
 * student_id는 반드시 자기 학원 학생이어야 한다 (validateStudent).
 *
 * 입력: student_id, page(1~), page_size(1~100), date_filter(ALL|7d|30d), game_code
 * 출력: student profile, summary, history(page), pagination
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    if (!body.student_id) {
      return jsonResponse(fail('LEARNING-008', 'student_id는 필수입니다.'));
    }

    // Validate student belongs to academy (LEARNING-001 / LEARNING-002)
    const studentCheck = await validateStudent(svc, body.student_id, academy_id);
    if (studentCheck.error) return jsonResponse(studentCheck.error);
    const student = studentCheck.student;

    // Pagination
    const page = Math.max(1, parseInt(body.page) || 1);
    const page_size = Math.min(100, Math.max(1, parseInt(body.page_size) || 20));

    // Filters
    const date_filter = body.date_filter || 'ALL';
    const game_code = body.game_code || null;

    // Fetch all GameResults for student+academy (sorted desc, cap 1000)
    let gameResults = await svc.entities.GameResult.filter(
      { student_id: body.student_id, academy_id },
      '-created_date',
      1000
    );

    // Apply game filter
    if (game_code) {
      gameResults = gameResults.filter((r) => r.game_code === game_code);
    }

    // Apply date filter
    if (date_filter === '7d' || date_filter === '30d') {
      const days = date_filter === '7d' ? 7 : 30;
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      gameResults = gameResults.filter((r) => {
        const dt = r.completed_at || r.created_date;
        return dt && new Date(dt) >= cutoff;
      });
    }

    // Summary from ALL filtered results
    const total_questions = gameResults.reduce((s, r) => s + (r.total_questions || 0), 0);
    const total_correct = gameResults.reduce((s, r) => s + (r.correct_count || 0), 0);
    const total_wrong = gameResults.reduce((s, r) => s + (r.wrong_count || 0), 0);
    const overall_accuracy = total_questions > 0
      ? Math.round((total_correct / total_questions) * 10000) / 100
      : 0;
    const total_learning_time = gameResults.reduce((s, r) => s + (r.duration_seconds || 0), 0);
    const last_learning_date = gameResults.length > 0
      ? (gameResults[0].completed_at || gameResults[0].created_date)
      : null;

    // Paginate
    const total = gameResults.length;
    const total_pages = Math.ceil(total / page_size);
    const start = (page - 1) * page_size;
    const pageItems = gameResults.slice(start, start + page_size);

    // Resolve game names from GameCatalog
    const gameCodes = [...new Set(pageItems.map((r) => r.game_code).filter(Boolean))];
    const gameCatalogMap = {};
    for (const gc of gameCodes) {
      try {
        const games = await svc.entities.GameCatalog.filter({ game_code: gc });
        if (games.length > 0) gameCatalogMap[gc] = games[0].game_name;
      } catch (e) { /* ignore */ }
    }

    // Resolve class name
    let class_name = null;
    if (student.class_id) {
      try {
        const cls = await svc.entities.AcademyClass.get(student.class_id);
        if (cls) class_name = cls.class_name;
      } catch (e) { /* ignore */ }
    }

    return jsonResponse({
      success: true,
      data: {
        student: {
          id: student.id,
          student_name: student.student_name,
          student_number: student.student_number,
          nickname: student.nickname,
          class_name,
          level: student.level,
          status: student.status,
        },
        summary: {
          total_plays: gameResults.length,
          total_questions,
          total_correct,
          total_wrong,
          overall_accuracy,
          total_learning_time,
          last_learning_date,
        },
        history: pageItems.map((r) => ({
          id: r.id,
          session_id: r.session_id,
          game_code: r.game_code,
          game_name: gameCatalogMap[r.game_code] || r.game_code,
          total_questions: r.total_questions,
          correct_count: r.correct_count,
          wrong_count: r.wrong_count,
          accuracy_percent: r.accuracy_percent,
          score: r.score,
          duration_seconds: r.duration_seconds,
          completed_at: r.completed_at,
          created_date: r.created_date,
        })),
        pagination: {
          page,
          page_size,
          total,
          total_pages,
        },
      },
    });
  } catch (error) {
    return jsonResponse(fail('LEARNING-009', error.message), { status: 500 });
  }
}