import { base44 } from '@/api/base44Client';

/**
 * absenceReason.js — 학부모 1초 결석 사유 응답 클라이언트 헬퍼.
 *
 * - getAbsenceContext   : 공개 페이지(#/p/absence) 진입 정보 (인증 불필요)
 * - submitAbsenceReason : 사유 저장 (인증 불필요)
 * - listAbsenceResponses: 원장님/강사용 응답 모아보기 (서버에서 권한 확인)
 */

async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload || {});
    return res?.data ?? res;
  } catch (e) {
    return {
      ok: false,
      error: { code: 'INVOKE-FAILED', message: e?.message || '요청에 실패했습니다.' },
    };
  }
}

export const getAbsenceContext = (payload) => invoke('absence_getContext', payload);
export const submitAbsenceReason = (payload) => invoke('absence_submitReason', payload);
export const listAbsenceResponses = (payload) => invoke('absence_listResponses', payload);
