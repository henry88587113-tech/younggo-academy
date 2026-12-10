import { base44 } from '@/api/base44Client';

/**
 * HQ Billing 클라이언트 헬퍼.
 * PLAYON HQ 전용. Backend hqAuth로 권한 검증 위임.
 * 직접 Entity SDK 사용 금지.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

export const hq_listBillingPlans = () => invoke('hq_listBillingPlans', {});
export const hq_createBillingPlan = (p) => invoke('hq_createBillingPlan', p);
export const hq_updateBillingPlan = (p) => invoke('hq_updateBillingPlan', p);