import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentForLearning, fail } from '../../shared/learningHistory.ts';
import { progressView } from '../../shared/koreanProgress.ts';
import { KOREAN_COURSE_ID, koreanCourseStats } from '../../../data/koreanCourse.js';

/**
 * korean_getMyProgress
 * 로그인한 학생 본인의 왕초보 6단계 진행 상황을 돌려준다.
 * student_id 는 로그인 세션(학생 프로필)에서만 도출한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, student_id, academy_id, profile } = ctx;

    const rows = await svc.entities.KoreanProgress.filter({ student_id, academy_id });
    return jsonResponse({
      success: true,
      data: {
        course_id: KOREAN_COURSE_ID,
        stats: koreanCourseStats(),
        student: {
          id: profile.id,
          student_name: profile.student_name,
          student_number: profile.student_number,
        },
        progress: (rows || []).map(progressView),
      },
    });
  } catch (error) {
    return jsonResponse(fail('KOREAN-002', error.message), { status: 500 });
  }
}
