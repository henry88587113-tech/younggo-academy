import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';

/**
 * billing_listAvailablePlans (ACADEMY_OWNER only — READ ONLY)
 *
 * ACADEMY_OWNER 가 구독 가능한 PLAYON ACTIVE 플랜 목록만 조회한다.
 *
 * 권한:
 *   - resolveAcademyContext 로 academy_id/role 서버 도출.
 *   - ACADEMY_OWNER 만 허용. ACADEMY_ADMIN / TEACHER / STUDENT 차단.
 *   - hqAuth 사용 금지.
 *
 * Tenant:
 *   - academy_id 는 Academy context 에서 서버가 결정. client academy_id 사용 금지.
 *
 * 조회 대상:
 *   - BillingPlan 중 status === ACTIVE 이고 stripe_price_id 가 존재하는 플랜만.
 *
 * Safe DTO:
 *   - { plan_code, name } 만 반환.
 *   - stripe_price_id / Stripe 내부 ID / raw entity metadata 노출 금지.
 *
 * READ ONLY:
 *   - BillingPlan / AcademySubscription / Academy write 0.
 *
 * 이 함수는 BillingPlan 관리 함수가 아니다. OWNER 는 조회만 가능.
 * PLAYON 플랜 생성/수정은 기존 HQ Backend(hq_createBillingPlan/hq_updateBillingPlan)만 담당.
 */

function errorResponse(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Academy context — OWNER only. academy_id/role 서버 도출.
    const ctx = await resolveAcademyContext(base44);
    if (ctx.error_code) {
      return errorResponse(ctx.error_code, ctx.error_message, 403);
    }
    if (ctx.role !== 'ACADEMY_OWNER') {
      return errorResponse(
        'BILLING-PLANS-001',
        '플랜 조회는 원장(ACADEMY_OWNER)만 가능합니다.',
        403
      );
    }

    const svc = base44.asServiceRole;

    // 2. BillingPlan 조회 — ACTIVE + stripe_price_id 존재 플랜만.
    let plans: any[] = [];
    try {
      plans = await svc.entities.BillingPlan.filter({ status: 'ACTIVE' });
    } catch (_e) {
      plans = [];
    }

    // 3. Safe DTO — { plan_code, name } 만 반환. stripe_price_id 노출 금지.
    const available = (plans || [])
      .filter((p) => {
        const priceId = String(p?.stripe_price_id ?? '').trim();
        return !!priceId;
      })
      .map((p) => ({
        plan_code: p.plan_code,
        name: p.name,
      }));

    return jsonResponse({ ok: true, plans: available });
  } catch (error) {
    return errorResponse(
      'BILLING-PLANS-500',
      error?.message || '플랜 조회에 실패했습니다.',
      500
    );
  }
}