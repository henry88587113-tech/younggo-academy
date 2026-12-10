import { createClientFromRequest, jsonResponse } from '../../rt.js';
import Stripe from '../../stripeStub.js';
import { secrets } from '../../rt.js';

/**
 * billing_stripeWebhook (Stripe → AcademySubscription 동기화)
 *
 * 인증:
 *   - 사용자 로그인 권한 함수가 아니다. hqAuth / academyAuth / resolveHQ /
 *     resolveAcademyContext 사용 금지.
 *   - 오직 Stripe signature verification 으로 인증한다.
 *
 * Raw body:
 *   - 반드시 const rawBody = await req.text() 를 먼저 읽는다.
 *   - signature 검증 전에 req.json() / getJsonBody() 호출 금지.
 *
 * Secrets (handler 내부, base44:runtime):
 *   - STRIPE_SECRET_KEY
 *   - STRIPE_WEBHOOK_SECRET
 *   - process.env 금지 / 하드코딩 금지 / 없으면 fail closed.
 *
 * Signature:
 *   - Stripe-Signature header + STRIPE_WEBHOOK_SECRET 로 검증.
 *   - 검증 실패 시 AcademySubscription write 0.
 *   - Web Crypto 비동기: constructEventAsync 사용.
 *
 * 처리 이벤트 (V1):
 *   - customer.subscription.created
 *   - customer.subscription.updated
 *   - customer.subscription.deleted
 *   - 그 외: 안전하게 ignore 후 2xx 반환.
 *
 * Tenant 식별:
 *   - subscription.customer + metadata.academy_id 사용하되,
 *     signed metadata 만 믿고 바로 update 하지 않는다.
 *   - 기존 AcademySubscription 을 stripe_customer_id 로 조회하고
 *     row.academy_id === metadata.academy_id 인지 반드시 교차검증.
 *   - 불일치 시 write 금지.
 *
 * 기존 row만 update:
 *   - Webhook 이 새로운 academy tenant 를 임의 생성하지 않는다.
 *   - AcademySubscription placeholder 가 없으면 create 금지. 명확한 오류 처리.
 *
 * update 허용 필드 (AcademySubscription 만):
 *   - stripe_subscription_id
 *   - subscription_status
 *   - trial_ends_at
 *   - current_period_end
 *   - cancel_at_period_end
 *   - plan_code 는 이번 Webhook 에서 임의 변경하지 않는다.
 *
 * Stripe 상태:
 *   - Stripe Subscription 이 반환하는 실제 status 값을 그대로 저장.
 *   - 자체 ACTIVE/PAID/ENDED 등 PLAYON 상태 새로 만들지 않는다.
 *   - Academy.contract_status 와 합치지 않는다.
 *
 * Date 변환:
 *   - Stripe timestamp(unix)를 date-time ISO 로 안전 변환.
 *   - null 가능 값은 null 유지. 필드 위치 추측 금지.
 *
 * Out-of-order 안전성:
 *   - created/updated 에서는 stripe.subscriptions.retrieve(id) 로
 *     현재 상태를 다시 조회하여 최신 상태 반영.
 *   - deleted 에서는 retrieve 불가능하므로 서명 검증된 event object 사용.
 *
 * Write 범위:
 *   - AcademySubscription.update: 이벤트당 최대 1회.
 *   - Academy / BillingPlan / User / AcademyMember / Attendance / Assignment /
 *     Game data write 절대 금지.
 *   - Academy.status / Academy.contract_status 변경 금지.
 *
 * Safe response:
 *   - Stripe 에 필요한 최소 응답만 반환.
 *   - secret / raw event / subscription/customer object 외부 반환 금지.
 */

const HANDLED_EVENTS = new Set([
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
]);

function toIsoOrNull(unix: any): string | null {
  if (unix === null || unix === undefined) return null;
  const n = Number(unix);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

export default async function (req: Request): Promise<Response> {
  try {
    // 1. Secrets — handler 내부, base44:runtime.
    const stripeSecretKey = secrets.get('STRIPE_SECRET_KEY');
    const webhookSecret = secrets.get('STRIPE_WEBHOOK_SECRET');
    if (!stripeSecretKey || !webhookSecret) {
      return jsonResponse({ received: false }, { status: 500 });
    }

    // 2. Raw body — 반드시 먼저 읽는다. req.json() / getJsonBody() 금지.
    const rawBody = await req.text();
    const signature = req.headers.get('Stripe-Signature') || '';
    if (!signature) {
      return jsonResponse({ received: false }, { status: 400 });
    }

    const stripe = new Stripe(stripeSecretKey);

    // 3. Signature verification — constructEventAsync (Web Crypto 비동기).
    let event: any;
    try {
      event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
    } catch (_e) {
      // 검증 실패 — AcademySubscription write 0.
      return jsonResponse({ received: false }, { status: 400 });
    }

    // 4. 처리 대상 이벤트만. 그 외는 안전하게 ignore 후 2xx.
    const eventType = event?.type || '';
    if (!HANDLED_EVENTS.has(eventType)) {
      return jsonResponse({ received: true, ignored: true });
    }

    const subscription = event?.data?.object;
    if (!subscription || !subscription.id) {
      return jsonResponse({ received: true, ignored: true });
    }

    const stripe_customer_id = subscription.customer || '';
    const metadataAcademyId = subscription?.metadata?.academy_id || '';

    // 5. Tenant 식별 — customer + metadata.academy_id. signed metadata 만 믿지 않는다.
    if (!stripe_customer_id || !metadataAcademyId) {
      return jsonResponse({ received: true, ignored: true });
    }

    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    // 6. 기존 AcademySubscription 을 stripe_customer_id 로 조회.
    let rows: any[] = [];
    try {
      rows = await svc.entities.AcademySubscription.filter({ stripe_customer_id });
    } catch (_e) {
      rows = [];
    }
    if (!rows || rows.length === 0) {
      // placeholder 가 없으면 create 금지. 명확한 오류 처리.
      return jsonResponse({ received: true, ignored: true, reason: 'no-subscription-row' });
    }
    const row = rows[0];

    // 7. 교차검증 — row.academy_id === metadata.academy_id. 불일치 시 write 금지.
    if (String(row.academy_id || '') !== String(metadataAcademyId)) {
      return jsonResponse({ received: true, ignored: true, reason: 'academy-id-mismatch' });
    }

    // 8. Out-of-order 안전성 — created/updated 에서는 retrieve 로 최신 상태 조회.
    let latest: any = subscription;
    if (eventType !== 'customer.subscription.deleted') {
      try {
        latest = await stripe.subscriptions.retrieve(subscription.id);
      } catch (_e) {
        // retrieve 실패 시 서명된 event snapshot 사용.
        latest = subscription;
      }
    }

    // 9. update 허용 필드만 구성. plan_code 임의 변경 금지.
    const updates: any = {
      stripe_subscription_id: latest.id,
      subscription_status: latest.status,
      trial_ends_at: toIsoOrNull(latest.trial_end),
      current_period_end: toIsoOrNull(latest.current_period_end),
      cancel_at_period_end: latest.cancel_at_period_end === true,
    };

    // 10. AcademySubscription.update — 이벤트당 최대 1회.
    await svc.entities.AcademySubscription.update(row.id, updates);

    return jsonResponse({ received: true });
  } catch (error) {
    // Safe response — secret / raw event / subscription object 반환 금지.
    return jsonResponse({ received: false }, { status: 500 });
  }
}