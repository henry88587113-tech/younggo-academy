import { base44 } from '@/api/base44Client';

/**
 * franchise.js — 가맹점 신청(공개) / 가맹신청 관리(HQ) 클라이언트 헬퍼.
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

/** 공개 홈페이지 '가맹점 신청' 접수 */
export const submitFranchiseInquiry = (form) => invoke('franchise_submitInquiry', form || {});

/** HQ 가맹신청 목록 */
export const listFranchiseInquiries = (params) => invoke('franchise_listInquiries', params || {});

/** HQ 승인 → 학원 사이트·임시주소 자동 생성 */
export const approveFranchiseInquiry = (payload) => invoke('franchise_approveInquiry', payload || {});

/** HQ 반려 */
export const rejectFranchiseInquiry = (payload) => invoke('franchise_rejectInquiry', payload || {});

/** HQ 개인 도메인 연결 요청 목록 */
export const listDomainRequests = () => invoke('hq_listDomainRequests', {});

/** HQ 도메인 연결 상태 변경 (CONNECTED | REQUESTED | NONE) */
export const setDomainConnected = (config_id, status) =>
  invoke('hq_setDomainConnected', { config_id, status });

export const FRANCHISE_STATUS = {
  NEW: { label: '승인 대기', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  APPROVED: { label: '승인 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: '반려', className: 'bg-slate-100 text-slate-500 border-slate-200' },
};

export const DOMAIN_STATUS = {
  NONE: { label: '미접수', className: 'bg-slate-100 text-slate-500 border-slate-200' },
  REQUESTED: { label: '본사 확인 중', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONNECTED: { label: '연결 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};
