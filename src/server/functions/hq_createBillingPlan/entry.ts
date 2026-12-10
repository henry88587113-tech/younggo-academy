import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

/**
 * hq_createBillingPlan
 * HQ 관리자가 플랫폼 BillingPlan을 생성한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Teacher / Student → AUTH-ACCESS-DENIED.
 *
 * 허용 필드 whitelist:
 *   - plan_code (string, required, unique)
 *   - name (string, required)
 *   - status (ACTIVE | INACTIVE | ARCHIVED)
 *   - amount (integer >= 0, optional for migration; ACTIVE 시 필수)
 *   - currency (KRW only, default KRW)
 *   - billing_cycle (MONTHLY | YEARLY, optional for migration; ACTIVE 시 필수)
 *   - stripe_price_id (string, optional legacy — reference 값만 저장, Stripe API 호출 없음)
 *
 * 동일 plan_code가 이미 존재하면 생성 거부.
 * BillingPlan.create 최대 1회. 그 외 Entity write 0.
 *
 * 반환: { success: true, data: { plan: { plan_code, name, status, amount, currency, billing_cycle, stripe_price_id } } }
 */
const ALLOWED_STATUS = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];
const PLAN_FETCH_LIMIT = 500;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);

    // plan_code 검증
    const plan_code = String(body.plan_code ?? '').trim();
    if (!plan_code) {
      return jsonResponse(fail('BILLING-PLAN-001', 'plan_code는 필수입니다.'));
    }

    // name 검증
    const name = String(body.name ?? '').trim();
    if (!name) {
      return jsonResponse(fail('BILLING-PLAN-002', 'name은 필수입니다.'));
    }

    // status 검증 (기본 ACTIVE)
    const status = body.status !== undefined ? String(body.status).trim() : 'ACTIVE';
    if (!ALLOWED_STATUS.includes(status)) {
      return jsonResponse(fail('BILLING-PLAN-003', `유효하지 않은 상태입니다. (${status})`));
    }

    // amount (optional for migration; ACTIVE 시 필수)
    let amount: number | undefined;
    if (body.amount !== undefined && body.amount !== null && body.amount !== '') {
      const n = Number(body.amount);
      if (!Number.isInteger(n) || n < 0) {
        return jsonResponse(fail('BILLING-PLAN-006', 'amount는 0 이상 정수여야 합니다.'));
      }
      amount = n;
    }

    // currency (KRW only, default KRW)
    const currency = body.currency !== undefined ? String(body.currency).trim() : 'KRW';
    if (currency !== 'KRW') {
      return jsonResponse(fail('BILLING-PLAN-007', `지원하지 않는 통화입니다. (${currency})`));
    }

    // billing_cycle (optional for migration; ACTIVE 시 필수)
    const ALLOWED_CYCLE = ['MONTHLY', 'YEARLY'];
    let billing_cycle: string | undefined;
    if (body.billing_cycle !== undefined && body.billing_cycle !== null && body.billing_cycle !== '') {
      billing_cycle = String(body.billing_cycle).trim();
      if (!ALLOWED_CYCLE.includes(billing_cycle)) {
        return jsonResponse(fail('BILLING-PLAN-008', `유효하지 않은 결제 주기입니다. (${billing_cycle})`));
      }
    }

    // ACTIVE 생성 시 amount + billing_cycle 필수
    if (status === 'ACTIVE') {
      if (amount === undefined) {
        return jsonResponse(fail('BILLING-PLAN-009', 'ACTIVE 플랜 생성 시 amount는 필수입니다.'));
      }
      if (!billing_cycle) {
        return jsonResponse(fail('BILLING-PLAN-010', 'ACTIVE 플랜 생성 시 billing_cycle은 필수입니다.'));
      }
    }

    // stripe_price_id (optional, 빈 문자열 → 미설정)
    const rawPriceId = String(body.stripe_price_id ?? '').trim();
    const stripe_price_id = rawPriceId || undefined;

    // 중복 plan_code 확인
    const existing = await svc.entities.BillingPlan.filter(
      { plan_code },
      '-created_date',
      PLAN_FETCH_LIMIT
    );
    if (existing && existing.length > 0) {
      return jsonResponse(
        fail('BILLING-PLAN-004', `이미 존재하는 plan_code입니다. (${plan_code})`)
      );
    }

    // create payload (whitelist만)
    const createPayload: any = {
      plan_code,
      name,
      status,
      currency,
    };
    if (amount !== undefined) {
      createPayload.amount = amount;
    }
    if (billing_cycle) {
      createPayload.billing_cycle = billing_cycle;
    }
    if (stripe_price_id !== undefined) {
      createPayload.stripe_price_id = stripe_price_id;
    }

    const created = await svc.entities.BillingPlan.create(createPayload);

    return jsonResponse({
      success: true,
      data: {
        plan: {
          plan_code: created.plan_code || plan_code,
          name: created.name || name,
          status: created.status || status,
          amount: created.amount ?? null,
          currency: created.currency || 'KRW',
          billing_cycle: created.billing_cycle || null,
          stripe_price_id: created.stripe_price_id || '',
        },
      },
    });
  } catch (error) {
    return jsonResponse(fail('BILLING-PLAN-CREATE-FAILED', error.message), { status: 500 });
  }
}