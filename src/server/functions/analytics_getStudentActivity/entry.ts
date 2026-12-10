import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  fetchAcademyGameResults, buildStudentMap, buildClassMap,
  aggregateByStudent, validateClassInAcademy,
} from '../../shared/learningAnalytics.ts';

/**
 * analytics_getStudentActivity (Academy Admin)
 * 학원(또는 특정 반) 학생별 학습 활동을 페이지네이션하여 반환.
 * academy_id는 membership에서 도출하며 body의 academy_id를 무시한다.
 * 서버에서 academy 단위로 집계 후 페이지네이션 (N+1 방지).
 *
 * 입력: date_filter, game_code, class_id(optional), page, page_size
 * 출력: students[], pagination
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
    const page = Math.max(1, parseInt(body.page) || 1);
    const page_size = Math.min(100, Math.max(1, parseInt(body.page_size) || 20));

    // Validate class if provided
    if (class_id) {
      const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
      if (classCheck.error) return jsonResponse(classCheck.error);
    }

    const [gameResults, studentMap, classMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id, { date_filter, game_code }),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    // Scope to class if class_id provided
    let scopedResults = gameResults;
    if (class_id) {
      const classStudentIds = new Set(
        Object.entries(studentMap)
          .filter(([_, s]) => s.class_id === class_id)
          .map(([id]) => id)
      );
      scopedResults = gameResults.filter((r) => classStudentIds.has(r.student_id));
    }

    // Aggregate by student
    const studentAgg = aggregateByStudent(scopedResults);

    // Build activity list
    const activityList = [];
    for (const [sid, agg] of Object.entries(studentAgg)) {
      const student = studentMap[sid];
      if (!student) continue;
      const className = student.class_id
        ? (classMap[student.class_id]?.class_name || '미배정')
        : '미배정';
      activityList.push({
        student_id: sid,
        student_name: student.student_name,
        student_number: student.student_number || '-',
        nickname: student.nickname || '-',
        class_id: student.class_id,
        class_name: className,
        level: student.level || '-',
        status: student.status,
        total_plays: agg.total_plays,
        total_questions: agg.total_questions,
        total_correct: agg.total_correct,
        total_wrong: agg.total_wrong,
        overall_accuracy: agg.overall_accuracy,
        total_learning_time: agg.total_learning_time,
        last_learning_date: agg.last_learning_date,
      });
    }

    // Sort by last_learning_date desc, then total_plays desc
    activityList.sort((a, b) => {
      if (a.last_learning_date && b.last_learning_date) {
        return new Date(b.last_learning_date) - new Date(a.last_learning_date);
      }
      if (a.last_learning_date) return -1;
      if (b.last_learning_date) return 1;
      return b.total_plays - a.total_plays;
    });

    // Paginate
    const total = activityList.length;
    const total_pages = Math.ceil(total / page_size);
    const start = (page - 1) * page_size;
    const pageItems = activityList.slice(start, start + page_size);

    return jsonResponse({
      success: true,
      data: {
        students: pageItems,
        pagination: { page, page_size, total, total_pages },
      },
    });
  } catch (error) {
    return jsonResponse(fail('ANALYTICS-003', error.message), { status: 500 });
  }
}