import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy, getJsonBody, fail,
  fetchAcademyGameResults, buildStudentMap, buildTeacherMap,
  aggregateGameResults, aggregateByStudent, validateClassInAcademy,
} from '../../shared/learningAnalytics.ts';

/**
 * analytics_getClassDetail (Academy Admin)
 * 특정 반의 상세 통계와 학생별 활동을 반환.
 * class_id는 반드시 자기 학원 반이어야 한다 (validateClassInAcademy).
 *
 * 입력: class_id, date_filter, game_code
 * 출력: class_info, summary, students[], has_data
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const class_id = body.class_id;
    const date_filter = body.date_filter || 'ALL';
    const game_code = body.game_code || null;

    // Validate class belongs to academy (ANALYTICS-001 / ANALYTICS-002)
    const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
    if (classCheck.error) return jsonResponse(classCheck.error);
    const cls = classCheck.cls;

    const [gameResults, studentMap, teacherMap] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id, { date_filter, game_code }),
      buildStudentMap(svc, academy_id),
      buildTeacherMap(svc, academy_id),
    ]);

    // Students in this class
    const classStudentIds = Object.entries(studentMap)
      .filter(([_, s]) => s.class_id === class_id)
      .map(([id]) => id);
    const idSet = new Set(classStudentIds);

    // Filter results to this class
    const classResults = gameResults.filter((r) => idSet.has(r.student_id));
    const classAgg = aggregateGameResults(classResults);
    const participatingStudents = [...new Set(classResults.map((r) => r.student_id).filter(Boolean))];

    // Teacher name
    const teacherName = cls.teacher_id
      ? (teacherMap[cls.teacher_id]?.teacher_name || '-')
      : '-';

    // Student activity within class
    const studentAgg = aggregateByStudent(classResults);
    const students = [];
    for (const sid of classStudentIds) {
      const student = studentMap[sid];
      if (!student) continue;
      const agg = studentAgg[sid] || {
        total_plays: 0,
        total_questions: 0,
        total_correct: 0,
        total_wrong: 0,
        overall_accuracy: 0,
        total_learning_time: 0,
        last_learning_date: null,
      };
      students.push({
        student_id: sid,
        student_name: student.student_name,
        student_number: student.student_number || '-',
        nickname: student.nickname || '-',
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
    students.sort((a, b) => {
      if (a.last_learning_date && b.last_learning_date) {
        return new Date(b.last_learning_date) - new Date(a.last_learning_date);
      }
      if (a.last_learning_date) return -1;
      if (b.last_learning_date) return 1;
      return b.total_plays - a.total_plays;
    });

    return jsonResponse({
      success: true,
      data: {
        class_info: {
          class_id: cls.id,
          class_name: cls.class_name,
          class_code: cls.class_code || '-',
          teacher_name: teacherName,
          student_count: classStudentIds.length,
        },
        summary: {
          participating_student_count: participatingStudents.length,
          total_plays: classAgg.total_plays,
          total_questions: classAgg.total_questions,
          total_correct: classAgg.total_correct,
          total_wrong: classAgg.total_wrong,
          overall_accuracy: classAgg.overall_accuracy,
          total_learning_time: classAgg.total_learning_time,
        },
        students,
        has_data: classResults.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('ANALYTICS-003', error.message), { status: 500 });
  }
}