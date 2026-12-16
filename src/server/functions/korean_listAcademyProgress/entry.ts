import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, fail } from '../../shared/learningHistory.ts';
import { buildAcademyProgress } from '../../shared/koreanAcademyProgress.ts';

/**
 * korean_listAcademyProgress
 * 원장·관리자 통합관리 — 우리 학원 학생들의 왕초보 6단계 진행을 학생별로 모아 준다.
 * academy_id 는 로그인 멤버십에서만 도출한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, academy_id } = ctx;
    const data = await buildAcademyProgress(svc, academy_id);
    return jsonResponse({ success: true, data });
  } catch (error) {
    return jsonResponse(fail('KOREAN-004', error.message), { status: 500 });
  }
}
