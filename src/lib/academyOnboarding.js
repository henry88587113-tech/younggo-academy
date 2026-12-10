import { base44 } from '@/api/base44Client';

/**
 * academyOnboarding (client helper)
 * 학원 개통(Onboarding) 관련 백엔드 함수 호출 래퍼.
 */

export async function getOnboardingStatus(academy_id) {
  const res = await base44.functions.invoke('academy_getOnboardingStatus', { academy_id });
  const body = res?.data ?? res;
  if (!body?.success) {
    throw new Error(body?.error_message || 'Onboarding 상태 조회에 실패했습니다.');
  }
  return body.data;
}

export async function linkAdmin(academy_id, user_email, role) {
  const res = await base44.functions.invoke('academy_linkAdmin', { academy_id, user_email, role });
  const body = res?.data ?? res;
  if (!body?.success) {
    throw new Error(body?.error_message || '관리자 연결에 실패했습니다.');
  }
  return body.data;
}

export async function createAcademyWithOnboarding(form) {
  const res = await base44.functions.invoke('academy_createWithOnboarding', form);
  const body = res?.data ?? res;
  if (!body?.success) {
    throw new Error(body?.error_message || '학원 생성에 실패했습니다.');
  }
  return body.data;
}

export const DERIVED_STATUS_LABELS = {
  DRAFT: '초안',
  SETUP: '설정 중',
  READY: '개통 준비 완료',
  ACTIVE: '운영 중',
};

export const DERIVED_STATUS_STYLES = {
  DRAFT: 'bg-slate-100 text-slate-600 border-slate-200',
  SETUP: 'bg-amber-50 text-amber-700 border-amber-200',
  READY: 'bg-blue-50 text-blue-700 border-blue-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};