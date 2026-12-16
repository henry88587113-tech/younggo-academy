import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { buildAcademyProgress } from '../../shared/koreanAcademyProgress.ts';
import { KOREAN_ACADEMY_CODE } from '../../../data/koreanCourse.js';

/**
 * korean_hqProgress — 본사가 보는 직영 가맹점(코리언클릭 국제교육원) 운영 현황
 *
 * 본사 화면(#/hq/korean)에서 학생별 카드 통과·게임 점수를 본다.
 * academy_code 를 주지 않으면 koreanclick 을 본다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);
    const code = String(body?.academy_code || KOREAN_ACADEMY_CODE).trim();
    const academies = await svc.entities.Academy.filter({ academy_code: code });
    const academy = (academies || [])[0];
    if (!academy) {
      return jsonResponse({
        success: true,
        data: { academy: null, academy_code: code, stages: [], students: [], summary: { students: 0, active_students: 0, known: 0, total: 0, percent: 0 } },
      });
    }

    const data = await buildAcademyProgress(svc, academy.id);
    return jsonResponse({
      success: true,
      data: {
        ...data,
        academy: { id: academy.id, academy_code: academy.academy_code, academy_name: academy.academy_name },
        academy_code: academy.academy_code,
      },
    });
  } catch (error) {
    return jsonResponse(fail('KOREAN-006', error.message), { status: 500 });
  }
}
