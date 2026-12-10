import { base44 } from '@/api/base44Client';

/**
 * Academy Billing 클라이언트 헬퍼.
 * academy_id는 서버에서 membership으로 도출하므로 전달하지 않는다.
 * Backend 응답(ok)을 프로젝트 convention(success/data)으로 정규화한다.
 * 직접 Entity SDK 조회 금지 — billing_getMySubscription Backend만 호출한다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    const body = res?.data ?? res;
    if (body && body.ok === true) {
      return { success: true, data: body };
    }
    if (body && body.ok === false) {
      return {
        success: false,
        error_message: body.error?.message || '구독 정보를 불러오지 못했습니다.',
      };
    }
    return { success: false, error_message: '응답 형식이 올바르지 않습니다.' };
  } catch (e) {
    return {
      success: false,
      error_message: e?.message || '구독 정보를 불러오지 못했습니다.',
    };
  }
}

export const getMySubscription = () =>
  invoke('billing_getMySubscription', {});

/**
 * 구독 가능한 PLAYON ACTIVE 플랜 목록 조회 (OWNER only).
 * 응답: { ok, plans: [{ plan_code, name }] }
 */
export const listAvailablePlans = () =>
  invoke('billing_listAvailablePlans', {});

/**
 * Stripe Checkout 시작 (OWNER only). plan_code ONLY 전달.
 * price_id / academy_id / amount / currency / redirect URL은 client가 보내지 않는다.
 * 응답: { ok, checkout_url }
 */
export const createCheckout = (plan_code) =>
  invoke('billing_createCheckout', { plan_code });

/**
 * TossPayments 자동결제 카드 등록 준비 (OWNER only).
 * 서버에서 customerKey / client_key / redirect URL 도출.
 * 응답: { ok, registration_allowed, client_key, customer_key, success_url, fail_url, has_payment_method }
 */
export const prepareTossPaymentMethod = () =>
  invoke('billing_getTossCustomerKey', {});

/**
 * TossPayments billingKey 발급 (OWNER only). authKey ONLY 전달.
 * customerKey / billingKey / academy_id 등 다른 값은 보내지 않는다.
 * 응답: { ok, payment_method_registered }
 */
export const issueTossBillingKey = (authKey) =>
  invoke('billing_issueTossBillingKey', { authKey });