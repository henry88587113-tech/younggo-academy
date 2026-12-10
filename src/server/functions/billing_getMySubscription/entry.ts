import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';

/**
 * billing_getMySubscription (Academy Owner — READ ONLY)
 *
 * ACADEMY_OWNER 만 자기 학원의 현재 구독 상태를 조회한다.
 *   - academy_id 는 membership context 에서 서버가 결정 (body 무시).
 *   - ACADEMY_ADMIN / TEACHER / STUDENT / HQ 모두 거부.
 *     resolveAcademyContext 가 OWNER/ADMIN 을 통과시키더라도,
 *     여기서 context.role === 'ACADEMY_OWNER' 인 경우만 최종 허용.
 *   - HQ 권한은 별도 전선(hqAuth)이며 이 함수에서는 다루지 않는다.
 *   - READ ONLY: AcademySubscription / BillingPlan / Academy create/update/delete 금지.
 *   - Stripe API / Checkout / Portal / Webhook 호출 금지.
 *
 * 출력:
 *   - 구독 없음: { ok: true, subscribed: false, subscription: null }
 *   - 구독 있음:  { ok: true, subscribed: true, subscription: {...}, plan?: {...} }
 *   - stripe_customer_id / stripe_subscription_id / stripe_price_id 노출 금지.
 */

function errorResponse(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Academy context — academy_id 서버 도출. body 의 academy_id 신뢰 금지.
    const ctx = await resolveAcademyContext(base44);
    if (ctx.error_code) {
      return errorResponse(ctx.error_code, ctx.error_message, 403);
    }

    // 2. OWNER 전용 — resolveAcademyContext 가 ADMIN 도 통과시키므로
    //    여기서 context.role 을 직접 확인하여 ACADEMY_OWNER 만 최종 허용.
    if (ctx.role !== 'ACADEMY_OWNER') {
      return errorResponse(
        'BILLING-SUB-001',
        '구독 조회는 원장(ACADEMY_OWNER)만 가능합니다.',
        403
      );
    }

    const academy_id = ctx.membership.academy_id;
    const svc = base44.asServiceRole;

    // 3. AcademySubscription 조회 (academy_id unique — 최대 1건).
    let subscriptions: any[] = [];
    try {
      subscriptions = await svc.entities.AcademySubscription.filter({ academy_id });
    } catch (e) {
      subscriptions = [];
    }

    // 4. 구독 없음 — 안전한 empty 응답.
    if (!subscriptions || subscriptions.length === 0) {
      return jsonResponse({
        ok: true,
        subscribed: false,
        subscription: null,
      });
    }

    const sub = subscriptions[0];

    // 5. Safe subscription DTO — Stripe ID 노출 금지.
    const subscription = {
      plan_code: sub.plan_code,
      provider: sub.provider,
      subscription_status: sub.subscription_status,
      trial_ends_at: sub.trial_ends_at || null,
      current_period_end: sub.current_period_end || null,
      cancel_at_period_end: sub.cancel_at_period_end === true,
    };

    // 6. BillingPlan 안전 표시정보 join (선택) — stripe_price_id 노출 금지.
    let plan: any = null;
    if (sub.plan_code) {
      try {
        const plans = await svc.entities.BillingPlan.filter({ plan_code: sub.plan_code });
        if (plans && plans.length > 0) {
          const p = plans[0];
          plan = {
            plan_code: p.plan_code,
            name: p.name,
            status: p.status,
          };
        }
      } catch (e) {
        plan = null;
      }
    }

    return jsonResponse({
      ok: true,
      subscribed: true,
      subscription,
      ...(plan ? { plan } : {}),
    });
  } catch (error) {
    return errorResponse(
      'BILLING-SUB-500',
      error.message || '구독 조회에 실패했습니다.',
      500
    );
  }
}