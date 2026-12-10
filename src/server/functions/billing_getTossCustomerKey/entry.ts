import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';
import { secrets } from '../../rt.js';
import { deriveTossCustomerKey } from '../../shared/tossBillingIdentity.ts';

/**
 * billing_getTossCustomerKey (Academy Owner — TossPayments customerKey 도출)
 *
 * ACADEMY_OWNER 만 자기 학원의 TossPayments 자동결제 등록용 customerKey 를
 * 서버에서 결정론적으로 도출하여 반환한다.
 *   - academy_id 는 membership context 에서 서버가 결정 (body 무시).
 *   - ACADEMY_ADMIN / TEACHER / STUDENT / HQ 모두 거부.
 *     resolveAcademyContext 가 OWNER/ADMIN 을 통과시키더라도,
 *     여기서 context.role === 'ACADEMY_OWNER' 인 경우만 최종 허용.
 *
 * 규칙 12 — customerKey 안전:
 *   - HMAC-SHA256(academy_id, TOSS_CUSTOMER_KEY_SECRET) → base64url.
 *   - base64url 알파벳(A-Za-z0-9-_)은 TossPayments customerKey 허용 문자셋.
 *   - HMAC-SHA256 출력 32바이트 → base64url 43자. 최대 50자 제한 만족.
 *   - 허용 문자 밖의 값 생성 금지.
 *
 * 규칙 13 — 기존 결제수단 보호:
 *   - AcademyPaymentMethod 에 이미 ACTIVE 결제수단이 있으면
 *     { has_payment_method: true, registration_allowed: false } 만 반환하고
 *     새 customer_key 를 생성/반환하지 않는다.
 *   - 결제수단 교체는 별도 전선에서 처리한다.
 *
 * 규칙 14 — customerKey 안정성:
 *   - TOSS_CUSTOMER_KEY_SECRET 은 customerKey identity derivation 전용.
 *   - academy_id + secret 이 동일하면 customerKey 는 항상 동일하다.
 *   - 이미 billingKey 가 발급된 학원의 customerKey 가 바뀌지 않는다.
 *   - 향후 결제 승인 시에는 AcademyPaymentMethod.provider_customer_key 를
 *     authoritative 값으로 사용하며, client 가 전달한 customerKey 를 신뢰하지 않는다.
 *
 * READ-ONLY: AcademyPaymentMethod / AcademySubscription create/update/delete 금지.
 * Toss API 호출 금지. billingKey 발급/승인 수행 금지.
 *
 * 반환:
 *   - 결제수단 있음: { ok: true, provider: "TOSS", has_payment_method: true, registration_allowed: false }
 *   - 결제수단 없음: { ok: true, provider: "TOSS", registration_allowed: true, client_key, customer_key, success_url, fail_url, has_payment_method: false }
 */

const PAYMENT_METHOD_FETCH_LIMIT = 10;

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
        'BILLING-TOSS-CK-001',
        '결제수단 등록은 원장(ACADEMY_OWNER)만 가능합니다.',
        403
      );
    }

    const academy_id = ctx.membership.academy_id;
    const svc = base44.asServiceRole;

    // 3. 기존 ACTIVE 결제수단 보호 (규칙 13).
    let existing: any[] = [];
    try {
      existing = await svc.entities.AcademyPaymentMethod.filter(
        { academy_id, status: 'ACTIVE' },
        '-created_date',
        PAYMENT_METHOD_FETCH_LIMIT
      );
    } catch (e) {
      existing = [];
    }

    if (existing && existing.length > 0) {
      // 이미 ACTIVE 결제수단 존재 — 새 customerKey / client_key / redirect URL 반환 금지.
      return jsonResponse({
        ok: true,
        provider: 'TOSS',
        has_payment_method: true,
        registration_allowed: false,
      });
    }

    // 4. customerKey 도출 (규칙 12, 14) — shared helper 사용.
    const secret = secrets.get('TOSS_CUSTOMER_KEY_SECRET');
    if (!secret) {
      return errorResponse(
        'BILLING-TOSS-CK-002',
        'TOSS_CUSTOMER_KEY_SECRET 이 설정되지 않았습니다.',
        500
      );
    }
    let customerKey: string;
    try {
      customerKey = await deriveTossCustomerKey(academy_id, secret);
    } catch (e) {
      return errorResponse(
        'BILLING-TOSS-CK-003',
        e.message || 'customerKey 도출에 실패했습니다.',
        500
      );
    }

    // 5. Toss client key (브라우저용 공개 key) + APP_BASE_URL redirect URL 도출.
    const client_key = secrets.get('TOSS_CLIENT_KEY');
    if (!client_key) {
      return errorResponse(
        'BILLING-TOSS-CK-004',
        'TOSS_CLIENT_KEY 가 설정되지 않았습니다.',
        500
      );
    }
    const app_base_url = secrets.get('APP_BASE_URL');
    if (!app_base_url) {
      return errorResponse(
        'BILLING-TOSS-CK-005',
        'APP_BASE_URL 이 설정되지 않았습니다.',
        500
      );
    }
    const base = app_base_url.replace(/\/+$/, '');
    const success_url = `${base}/academy/billing?toss=billing-success`;
    const fail_url = `${base}/academy/billing?toss=billing-fail`;

    // 6. 결제수단 없음 — 카드등록 준비용 safe response.
    return jsonResponse({
      ok: true,
      provider: 'TOSS',
      registration_allowed: true,
      client_key,
      customer_key: customerKey,
      success_url,
      fail_url,
      has_payment_method: false,
    });
  } catch (error) {
    return errorResponse(
      'BILLING-TOSS-CK-500',
      error.message || 'customerKey 도출에 실패했습니다.',
      500
    );
  }
}