import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

/**
 * hq_updateBillingPlan
 * HQ 관리자가 기존 BillingPlan의 표시정보/상태/Stripe Price 참조를 수정한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Teacher / Student → AUTH-ACCESS-DENIED.
 *
 * plan_code = immutable identifier (수정 불가, 조회 키로만 사용).
 *
 * 허용 수정 필드 whitelist:
 *   - name (string, empty 금지)
 *   - status (ACTIVE | INACTIVE | ARCHIVED)
 *   - amount (integer >= 0)
 *   - currency (KRW only)
 *   - billing_cycle (MONTHLY | YEARLY)
 *   - stripe_price_id (string | null, legacy reference 값만 저장, Stripe API 검증 없음)
 *
 * ACTIVE effective-plan validation: 최종 상태가 ACTIVE면 amount + billing_cycle 필수.
 * BillingPlan.delete 사용 금지. 비활성화/폐기는 INACTIVE/ARCHIVED 상태로 처리.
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

    // plan_code = immutable identifier (조회 키)
    const plan_code = String(body.plan_code ?? '').trim();
    if (!plan_code) {
      return jsonResponse(fail('BILLING-PLAN-001', 'plan_code는 필수입니다.'));
    }

    // 기존 plan 조회
    const existing = await svc.entities.BillingPlan.filter(
      { plan_code },
      '-created_date',
      PLAN_FETCH_LIMIT
    );
    if (!existing || existing.length === 0) {
      return jsonResponse(
        fail('BILLING-PLAN-NOT-FOUND', `BillingPlan을 찾을 수 없습니다. (${plan_code})`)
      );
    }
    const target = existing[0];

    // 허용 수정 필드만 update 객체 구성
    const update = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) {
        return jsonResponse(fail('BILLING-PLAN-002', 'name은 비워둘 수 없습니다.'));
      }
      update.name = name;
    }

    if (body.status !== undefined) {
      const status = String(body.status).trim();
      if (!ALLOWED_STATUS.includes(status)) {
        return jsonResponse(fail('BILLING-PLAN-003', `유효하지 않은 상태입니다. (${status})`));
      }
      update.status = status;
    }

    if (body.amount !== undefined && body.amount !== null && body.amount !== '') {
      const n = Number(body.amount);
      if (!Number.isInteger(n) || n < 0) {
        return jsonResponse(fail('BILLING-PLAN-006', 'amount는 0 이상 정수여야 합니다.'));
      }
      update.amount = n;
    }

    if (body.currency !== undefined) {
      const currency = String(body.currency).trim();
      if (currency !== 'KRW') {
        return jsonResponse(fail('BILLING-PLAN-007', `지원하지 않는 통화입니다. (${currency})`));
      }
      update.currency = currency;
    }

    const ALLOWED_CYCLE = ['MONTHLY', 'YEARLY'];
    if (body.billing_cycle !== undefined && body.billing_cycle !== null && body.billing_cycle !== '') {
      const cycle = String(body.billing_cycle).trim();
      if (!ALLOWED_CYCLE.includes(cycle)) {
        return jsonResponse(fail('BILLING-PLAN-008', `유효하지 않은 결제 주기입니다. (${cycle})`));
      }
      update.billing_cycle = cycle;
    }

    if (body.stripe_price_id !== undefined) {
      const rawPriceId = String(body.stripe_price_id ?? '').trim();
      // 빈 값은 참조 해제(null)로 정리
      update.stripe_price_id = rawPriceId || null;
    }

    // plan_code 변경 시도는 무시 (immutable)
    // 그 외 extra field는 whitelist 밖이므로 무시

    if (Object.keys(update).length === 0) {
      return jsonResponse(fail('BILLING-PLAN-005', '수정할 필드가 없습니다.'));
    }

    // ACTIVE effective-plan validation — 최종 상태가 ACTIVE면 amount + billing_cycle 필수.
    const effectiveStatus = update.status !== undefined ? update.status : target.status;
    if (effectiveStatus === 'ACTIVE') {
      const effectiveAmount = update.amount !== undefined ? update.amount : target.amount;
      const effectiveCycle = update.billing_cycle !== undefined ? update.billing_cycle : target.billing_cycle;
      if (effectiveAmount === undefined || effectiveAmount === null) {
        return jsonResponse(fail('BILLING-PLAN-009', 'ACTIVE 플랜은 amount가 필요합니다.'));
      }
      if (!effectiveCycle) {
        return jsonResponse(fail('BILLING-PLAN-010', 'ACTIVE 플랜은 billing_cycle이 필요합니다.'));
      }
    }

    const updated = await svc.entities.BillingPlan.update(target.id, update);

    return jsonResponse({
      success: true,
      data: {
        plan: {
          plan_code: updated.plan_code || plan_code,
          name: updated.name || '',
          status: updated.status || 'ACTIVE',
          amount: updated.amount ?? null,
          currency: updated.currency || 'KRW',
          billing_cycle: updated.billing_cycle || null,
          stripe_price_id: updated.stripe_price_id || '',
        },
      },
    });
  } catch (error) {
    return jsonResponse(fail('BILLING-PLAN-UPDATE-FAILED', error.message), { status: 500 });
  }
}