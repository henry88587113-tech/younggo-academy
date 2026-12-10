import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';
import { secrets } from '../../rt.js';
import { deriveTossCustomerKey } from '../../shared/tossBillingIdentity.ts';

/**
 * billing_issueTossBillingKey (Academy Owner — TossPayments billingKey 발급)
 *
 * Toss 카드 인증 완료 후 받은 authKey 로 서버에서 billingKey 를 발급받아
 * AcademyPaymentMethod 에 안전하게 저장한다.
 *
 * 권한:
 *   - resolveAcademyContext 사용. ACADEMY_OWNER 만 허용.
 *   - ACADEMY_ADMIN / TEACHER / STUDENT / HQ 모두 거부.
 *   - hqAuth 사용 금지.
 *
 * Client 입력:
 *   - authKey ONLY. academy_id / customerKey / billingKey / amount / plan_code / role
 *     등 다른 값은 받지 않는다.
 *
 * customerKey:
 *   - client 값을 절대 신뢰하지 않는다.
 *   - 서버에서 deriveTossCustomerKey(academy_id, TOSS_CUSTOMER_KEY_SECRET) 사용.
 *   - HMAC 구현 복제 금지.
 *
 * Secret:
 *   - TOSS_SECRET_KEY / TOSS_CUSTOMER_KEY_SECRET 을 base44:runtime secrets 로 읽는다.
 *   - process.env 금지. 하드코딩 금지. 누락 시 fail closed.
 *
 * 기존 PaymentMethod 보호:
 *   - academy_id 로 AcademyPaymentMethod 조회.
 *   - ACTIVE 결제수단 있으면 새 billingKey 발급 거부.
 *   - 결제수단 교체는 향후 별도 기능.
 *
 * Toss billingKey 발급:
 *   - POST https://api.tosspayments.com/v1/billing/authorizations/issue
 *   - Authorization: Basic base64(TOSS_SECRET_KEY + ":")
 *   - body: { authKey, customerKey } — customerKey 는 서버 derive 값.
 *
 * Toss 응답 검증:
 *   - HTTP 성공 여부 확인.
 *   - 응답 billingKey / customerKey 확인.
 *   - 응답 customerKey 가 서버 derive 값과 다르면 DB WRITE 0, 실패.
 *   - billingKey 없으면 DB WRITE 0, 실패.
 *
 * 저장:
 *   - Toss 발급 성공 후에만 AcademyPaymentMethod 저장.
 *   - 기존 row 없음: create 1회.
 *   - 기존 REVOKED row 있음: 동일 row update 1회 (academy_id unique 유지).
 *   - 카드 관련 정보(카드번호/마스킹/CVC/유효기간/카드비밀번호/생년월일/사업자번호) 저장 금지.
 *
 * Safe response:
 *   - 성공: { ok: true, payment_method_registered: true }
 *   - billingKey / customerKey / TOSS_SECRET_KEY / raw Toss response / card data 반환 금지.
 *
 * Toss 실패:
 *   - AcademyPaymentMethod write 0.
 *   - raw Toss 내부 응답 전체 노출 금지. 안전한 error code/message 만 반환.
 *
 * DB 저장 실패 안전성:
 *   - Toss 발급 성공 후 DB 저장 실패 시 성공 응답 반환 금지.
 *   - billingKey client 반환 금지.
 *   - best-effort 로 동일 TOSS_SECRET_KEY 로 발급된 billingKey 삭제 API 호출 후 실패 처리.
 *   - cleanup 실패도 secret/billingKey 노출 금지.
 */

const TOSS_BILLING_ISSUE_URL = 'https://api.tosspayments.com/v1/billing/authorizations/issue';
const TOSS_BILLING_DELETE_URL_BASE = 'https://api.tosspayments.com/v1/billing/';
const PAYMENT_METHOD_FETCH_LIMIT = 10;

function errorResponse(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

function basicAuthHeader(secretKey: string): string {
  const raw = `${secretKey}:`;
  let binary = '';
  for (let i = 0; i < raw.length; i++) {
    binary += String.fromCharCode(raw.charCodeAt(i));
  }
  return 'Basic ' + btoa(binary);
}

/**
 * Toss billingKey 발급 API 호출.
 * 실패 시 { ok: false, status, code, message } 반환. 성공 시 { ok: true, billingKey, customerKey }.
 * raw 응답 전체를 caller 에 전달하지 않는다.
 */
async function issueTossBillingKey(authKey: string, customerKey: string, secretKey: string) {
  let resp: Response;
  try {
    resp = await fetch(TOSS_BILLING_ISSUE_URL, {
      method: 'POST',
      headers: {
        'Authorization': basicAuthHeader(secretKey),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ authKey, customerKey }),
    });
  } catch (e) {
    return { ok: false, status: 0, code: 'BILLING-TOSS-ISSUE-NETWORK', message: 'Toss billingKey 발급 요청에 실패했습니다.' };
  }

  let data: any = null;
  try {
    data = await resp.json();
  } catch (e) {
    data = null;
  }

  if (!resp.ok) {
    const code = (data && data.code) ? data.code : 'BILLING-TOSS-ISSUE-' + resp.status;
    return { ok: false, status: resp.status, code, message: 'Toss billingKey 발급에 실패했습니다.' };
  }

  const billingKey = data && data.billingKey ? data.billingKey : null;
  const respCustomerKey = data && data.customerKey ? data.customerKey : null;
  if (!billingKey || !respCustomerKey) {
    return { ok: false, status: resp.status, code: 'BILLING-TOSS-ISSUE-INVALID', message: 'Toss 응답에 billingKey/customerKey 가 없습니다.' };
  }
  return { ok: true, billingKey, customerKey: respCustomerKey };
}

/**
 * Best-effort billingKey 삭제 (DB 저장 실패 시 cleanup).
 * 실패해도 caller 에 secret/billingKey 를 노출하지 않는다.
 */
async function revokeTossBillingKey(billingKey: string, secretKey: string): Promise<void> {
  try {
    await fetch(TOSS_BILLING_DELETE_URL_BASE + encodeURIComponent(billingKey), {
      method: 'DELETE',
      headers: { 'Authorization': basicAuthHeader(secretKey) },
    });
  } catch (e) {
    // cleanup 실패 무시 — caller 에 노출 금지.
  }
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
        'BILLING-TOSS-ISSUE-001',
        '결제수단 등록은 원장(ACADEMY_OWNER)만 가능합니다.',
        403
      );
    }

    const academy_id = ctx.membership.academy_id;
    const svc = base44.asServiceRole;

    // 3. Client 입력 — authKey ONLY.
    let body: any = null;
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }
    const authKey = body && typeof body.authKey === 'string' ? body.authKey.trim() : '';
    if (!authKey) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-002',
        'authKey 가 필요합니다.',
        400
      );
    }

    // 4. Secrets — base44:runtime. 누락 시 fail closed.
    const secretKey = secrets.get('TOSS_SECRET_KEY');
    if (!secretKey) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-003',
        'TOSS_SECRET_KEY 가 설정되지 않았습니다.',
        500
      );
    }
    const customerKeySecret = secrets.get('TOSS_CUSTOMER_KEY_SECRET');
    if (!customerKeySecret) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-004',
        'TOSS_CUSTOMER_KEY_SECRET 이 설정되지 않았습니다.',
        500
      );
    }

    // 5. customerKey 서버 도출 — shared helper 사용. client 값 신뢰 금지.
    let customerKey: string;
    try {
      customerKey = await deriveTossCustomerKey(academy_id, customerKeySecret);
    } catch (e) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-005',
        e.message || 'customerKey 도출에 실패했습니다.',
        500
      );
    }

    // 6. 기존 ACTIVE 결제수단 보호 — 있으면 새 발급 거부.
    let existingActive: any[] = [];
    try {
      existingActive = await svc.entities.AcademyPaymentMethod.filter(
        { academy_id, status: 'ACTIVE' },
        '-created_date',
        PAYMENT_METHOD_FETCH_LIMIT
      );
    } catch (e) {
      existingActive = [];
    }
    if (existingActive && existingActive.length > 0) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-006',
        '이미 등록된 결제수단이 있습니다. 교체는 별도 절차에서 처리됩니다.',
        409
      );
    }

    // 7. Toss billingKey 발급 API 호출.
    const issueResult = await issueTossBillingKey(authKey, customerKey, secretKey);
    if (!issueResult.ok) {
      // Toss 실패 — DB WRITE 0. safe error code/message 만 반환.
      return errorResponse(
        issueResult.code || 'BILLING-TOSS-ISSUE-007',
        issueResult.message || 'Toss billingKey 발급에 실패했습니다.',
        issueResult.status && issueResult.status >= 400 && issueResult.status < 600 ? issueResult.status : 502
      );
    }

    // 8. Toss 응답 customerKey 교차 검증 — 서버 derive 값과 불일치 시 DB WRITE 0, 실패.
    if (issueResult.customerKey !== customerKey) {
      return errorResponse(
        'BILLING-TOSS-ISSUE-008',
        'Toss 응답 customerKey 가 서버 도출 값과 일치하지 않습니다.',
        500
      );
    }

    const billingKey = issueResult.billingKey;

    // 9. 저장 — 기존 row 조회 (REVOKED 포함). academy_id unique.
    let existingRow: any = null;
    try {
      const rows = await svc.entities.AcademyPaymentMethod.filter(
        { academy_id },
        '-created_date',
        PAYMENT_METHOD_FETCH_LIMIT
      );
      if (rows && rows.length > 0) {
        existingRow = rows[0];
      }
    } catch (e) {
      existingRow = null;
    }

    const nowIso = new Date().toISOString();

    // 10. DB 저장 — create 1회 (row 없음) 또는 update 1회 (REVOKED row 있음).
    let saveOk = false;
    let saveError: string | null = null;
    try {
      if (!existingRow) {
        await svc.entities.AcademyPaymentMethod.create({
          academy_id,
          provider: 'TOSS',
          provider_customer_key: customerKey,
          provider_billing_key: billingKey,
          status: 'ACTIVE',
          registered_at: nowIso,
        });
      } else {
        await svc.entities.AcademyPaymentMethod.update(existingRow.id, {
          provider: 'TOSS',
          provider_customer_key: customerKey,
          provider_billing_key: billingKey,
          status: 'ACTIVE',
          registered_at: nowIso,
          revoked_at: null,
        });
      }
      saveOk = true;
    } catch (e) {
      saveError = e.message || 'AcademyPaymentMethod 저장에 실패했습니다.';
      saveOk = false;
    }

    // 11. DB 저장 실패 안전성 — 성공 응답 반환 금지. best-effort billingKey cleanup.
    if (!saveOk) {
      await revokeTossBillingKey(billingKey, secretKey);
      return errorResponse(
        'BILLING-TOSS-ISSUE-009',
        saveError || '결제수단 저장에 실패했습니다.',
        500
      );
    }

    // 12. Safe response — billingKey / customerKey / card data 노출 금지.
    return jsonResponse({
      ok: true,
      payment_method_registered: true,
    });
  } catch (error) {
    return errorResponse(
      'BILLING-TOSS-ISSUE-500',
      error.message || 'billingKey 발급에 실패했습니다.',
      500
    );
  }
}