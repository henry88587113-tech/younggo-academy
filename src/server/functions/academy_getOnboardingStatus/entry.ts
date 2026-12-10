import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { computeOnboardingStatus } from '../../shared/academyOnboarding.ts';

/**
 * academy_getOnboardingStatus
 * HQ 관리자가 특정 학원의 개통(Onboarding) 상태를 조회한다.
 * academy_id는 body에서 받되, HQ 권한을 먼저 검증한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;
    const body = await getJsonBody(req);
    const { academy_id } = body;
    if (!academy_id) {
      return jsonResponse(fail('ONBOARDING-001', 'academy_id가 필요합니다.'));
    }
    const result = await computeOnboardingStatus(svc, academy_id);
    if (result.error) return jsonResponse(result.error);
    return jsonResponse({ success: true, data: result });
  } catch (error) {
    return jsonResponse(fail('ONBOARDING-002', error.message), { status: 500 });
  }
}