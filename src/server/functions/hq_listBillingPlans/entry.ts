import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, fail } from '../../shared/academyQuestions.ts';

/**
 * hq_listBillingPlans
 * HQ 관리자가 플랫폼 BillingPlan 목록을 안전하게 조회한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Teacher / Student → AUTH-ACCESS-DENIED.
 *
 * READ-ONLY: BillingPlan create/update/delete 수행하지 않는다.
 *
 * 반환: { success, data: { plans: [{ plan_code, name, status, amount, currency, billing_cycle, stripe_price_id }] } }
 *   - ACTIVE → INACTIVE → ARCHIVED 순, 그 안에서 name 오름차순.
 *   - legacy record에 새 필드가 없어도 null/default로 안전 조회.
 */
const PLAN_FETCH_LIMIT = 500;

const STATUS_ORDER = { ACTIVE: 0, INACTIVE: 1, ARCHIVED: 2 };

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const plans = await svc.entities.BillingPlan.list('-created_date', PLAN_FETCH_LIMIT);

    const planRows = (plans || [])
      .map((p) => ({
        plan_code: p.plan_code || '',
        name: p.name || '',
        status: p.status || 'ACTIVE',
        amount: p.amount ?? null,
        currency: p.currency || 'KRW',
        billing_cycle: p.billing_cycle || null,
        stripe_price_id: p.stripe_price_id || '',
      }))
      .sort((a, b) => {
        const so = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
        if (so !== 0) return so;
        return a.name.localeCompare(b.name);
      });

    return jsonResponse({
      success: true,
      data: { plans: planRows },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-BILLING-001', error.message), { status: 500 });
  }
}