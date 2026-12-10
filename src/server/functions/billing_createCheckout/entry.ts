import { createClientFromRequest, jsonResponse } from '../../rt.js';
import Stripe from '../../stripeStub.js';
import { secrets } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';

/**
 * billing_createCheckout (ACADEMY_OWNER only)
 *
 * 자기 학원의 Stripe Checkout Session을 생성하여 redirect URL을 반환한다.
 *
 * 권한:
 *   - resolveAcademyContext 로 academy_id/role 서버 도출.
 *   - ACADEMY_OWNER 만 허용. ADMIN/TEACHER/STUDENT/HQ 모두 차단.
 *   - hqAuth 사용 금지. HQ 권한과 Academy 권한을 합치지 않는다.
 *
 * Client 입력:
 *   - plan_code ONLY.
 *   - academy_id / price_id / amount / currency / customer_id / subscription_id /
 *     success_url / cancel_url / role 등은 client 값으로 신뢰하지 않는다.
 *
 * BillingPlan:
 *   - plan_code 로 서버에서 조회.
 *   - status === ACTIVE 이고 stripe_price_id 가 존재해야 Checkout 가능.
 *   - Stripe Price ID 는 BillingPlan 에서만 가져온다.
 *
 * Secrets (handler 내부, base44:runtime):
 *   - STRIPE_SECRET_KEY
 *   - APP_BASE_URL
 *   - process.env 금지 / 하드코딩 금지 / 없으면 fail closed.
 *   - 이번 단계에서 STRIPE_WEBHOOK_SECRET 은 사용하지 않는다.
 *
 * Redirect URL:
 *   - APP_BASE_URL 기준으로 서버에서 고정.
 *   - success: {APP_BASE_URL}/academy/billing?checkout=success
 *   - cancel:   {APP_BASE_URL}/academy/billing?checkout=cancel
 *
 * Stripe Customer (1 Academy = 1 Stripe Customer):
 *   - 기존 AcademySubscription.stripe_customer_id 가 있으면 재사용.
 *   - 없으면 서버에서 Customer 생성. metadata.academy_id = 서버 값.
 *   - academy_id 기반 idempotency key 로 재시도 시 중복 생성 방지.
 *
 * AcademySubscription:
 *   - Customer 생성 후 row 가 없으면 1개 생성:
 *       academy_id, plan_code, provider=STRIPE, stripe_customer_id,
 *       subscription_status = 'incomplete' (Webhook 전까지 임의 ACTIVE 처리 금지)
 *   - 기존 row 에 실제 subscription 이 없으면 필요 최소 필드만 update.
 *   - 이미 활성/진행 중 subscription 이 존재하면 중복 Checkout 차단.
 *   - Academy.status / Academy.contract_status 수정 금지.
 *
 * Checkout Session:
 *   - mode = subscription
 *   - customer = 서버 확보 stripe_customer_id
 *   - line_items = [{ price: BillingPlan.stripe_price_id, quantity: 1 }]
 *   - metadata: { academy_id, plan_code } (서버 값)
 *   - subscription_data.metadata: { academy_id, plan_code } (서버 값)
 *
 * Safe response:
 *   - { ok: true, checkout_url: "..." }
 *   - stripe_customer_id / stripe_subscription_id / secret / raw Stripe object 반환 금지.
 */

function errorResponse(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

const ACTIVE_SUB_STATUSES = ['active', 'trialing'];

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
        'BILLING-CHECKOUT-001',
        'Checkout 시작은 원장(ACADEMY_OWNER)만 가능합니다.',
        403
      );
    }

    const academy_id = ctx.membership.academy_id;
    const svc = base44.asServiceRole;

    // 2. Client 입력 — plan_code ONLY.
    let body: any = {};
    try {
      body = await req.json();
    } catch (_e) {
      body = {};
    }
    const plan_code = String(body?.plan_code ?? '').trim();
    if (!plan_code) {
      return errorResponse('BILLING-CHECKOUT-002', 'plan_code는 필수입니다.', 400);
    }

    // 3. Secrets — handler 내부, base44:runtime.
    const stripeSecretKey = secrets.get('STRIPE_SECRET_KEY');
    const appBaseUrl = secrets.get('APP_BASE_URL');
    if (!stripeSecretKey) {
      return errorResponse('BILLING-CHECKOUT-003', 'Stripe 설정이 누락되었습니다.', 500);
    }
    if (!appBaseUrl) {
      return errorResponse('BILLING-CHECKOUT-004', '앱 주소 설정이 누락되었습니다.', 500);
    }

    // 4. BillingPlan — 서버에서 plan_code 로 조회. ACTIVE + stripe_price_id 필수.
    let plans: any[] = [];
    try {
      plans = await svc.entities.BillingPlan.filter({ plan_code });
    } catch (_e) {
      plans = [];
    }
    if (!plans || plans.length === 0) {
      return errorResponse('BILLING-CHECKOUT-005', '존재하지 않는 플랜입니다.', 404);
    }
    const plan = plans[0];
    if (plan.status !== 'ACTIVE') {
      return errorResponse('BILLING-CHECKOUT-006', '현재 선택할 수 없는 플랜입니다.', 400);
    }
    const stripe_price_id = String(plan.stripe_price_id ?? '').trim();
    if (!stripe_price_id) {
      return errorResponse('BILLING-CHECKOUT-007', '플랜에 Stripe Price가 연결되어 있지 않습니다.', 500);
    }

    // 5. AcademySubscription 조회 (academy_id unique — 최대 1건).
    let subscriptions: any[] = [];
    try {
      subscriptions = await svc.entities.AcademySubscription.filter({ academy_id });
    } catch (_e) {
      subscriptions = [];
    }
    const existingSub = subscriptions && subscriptions.length > 0 ? subscriptions[0] : null;

    // 6. 중복 Checkout 차단 — 이미 활성/진행 중 subscription.
    if (existingSub) {
      const status = String(existingSub.subscription_status ?? '').toLowerCase();
      const hasRealSubscription = !!existingSub.stripe_subscription_id;
      if (hasRealSubscription && ACTIVE_SUB_STATUSES.includes(status)) {
        return errorResponse(
          'BILLING-CHECKOUT-008',
          '이미 구독 중인 학원입니다. 추가 Checkout을 시작할 수 없습니다.',
          409
        );
      }
    }

    // 7. Stripe Customer — 1 Academy = 1 Customer.
    const stripe = new Stripe(stripeSecretKey);

    let stripe_customer_id = existingSub?.stripe_customer_id || '';

    // 기존 customer 가 없으면 서버에서 생성 (academy_id idempotency key).
    if (!stripe_customer_id) {
      const customer = await stripe.customers.create(
        {
          metadata: { academy_id },
        },
        { idempotencyKey: `playon_customer_academy_${academy_id}` }
      );
      stripe_customer_id = customer.id;
    }

    // 8. AcademySubscription row 동기화 — 최소 필드만.
    if (!existingSub) {
      // 신규 row 생성. subscription_status = incomplete (Webhook 전까지 임의 ACTIVE 금지).
      await svc.entities.AcademySubscription.create({
        academy_id,
        plan_code,
        provider: 'STRIPE',
        stripe_customer_id,
        subscription_status: 'incomplete',
      });
    } else {
      // 기존 row 에 실제 subscription 이 없으면 필요 최소 필드만 update.
      const updates: any = {};
      if (!existingSub.stripe_customer_id) {
        updates.stripe_customer_id = stripe_customer_id;
      }
      if (existingSub.plan_code !== plan_code) {
        updates.plan_code = plan_code;
      }
      if (Object.keys(updates).length > 0) {
        await svc.entities.AcademySubscription.update(existingSub.id, updates);
      }
    }

    // 9. Redirect URL — 서버 고정. client 값 신뢰 금지.
    const base = appBaseUrl.replace(/\/+$/, '');
    const success_url = `${base}/academy/billing?checkout=success`;
    const cancel_url = `${base}/academy/billing?checkout=cancel`;

    // 10. Checkout Session 생성.
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: stripe_customer_id,
      line_items: [{ price: stripe_price_id, quantity: 1 }],
      success_url,
      cancel_url,
      metadata: { academy_id, plan_code },
      subscription_data: {
        metadata: { academy_id, plan_code },
      },
    });

    // 11. Safe response — checkout_url 만 반환.
    const checkout_url = session.url || '';
    if (!checkout_url) {
      return errorResponse('BILLING-CHECKOUT-009', 'Checkout URL 생성에 실패했습니다.', 502);
    }

    return jsonResponse({ ok: true, checkout_url });
  } catch (error) {
    const msg = error?.message || 'Checkout 생성에 실패했습니다.';
    return errorResponse('BILLING-CHECKOUT-500', msg, 500);
  }
}