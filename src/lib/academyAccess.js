import { base44 } from '@/api/base44Client';

/**
 * Academy Portal 접근 권한 / 컨텍스트 클라이언트 헬퍼.
 * 모든 academy_id 결정은 서버 함수(academy_getCurrentContext)에서 이루어진다.
 */

export async function academy_checkPortalAccess() {
  try {
    const res = await base44.functions.invoke('academy_getCurrentContext', {});
    const data = res?.data ?? res;
    if (data && data.success) {
      return { allowed: true, data: data.data };
    }
    return {
      allowed: false,
      error_code: data?.error_code || 'ACADEMY-AUTH-001',
      error_message: data?.error_message || '접근 권한이 없습니다.',
    };
  } catch (e) {
    return {
      allowed: false,
      error_code: 'ACADEMY-AUTH-001',
      error_message: e?.message || '접근 권한 확인에 실패했습니다.',
    };
  }
}

export async function academy_getMyProfile() {
  const res = await academy_checkPortalAccess();
  if (res.allowed) {
    return { success: true, academy: res.data.academy };
  }
  return {
    success: false,
    error_code: res.error_code,
    error_message: res.error_message,
  };
}

export async function academy_updateMyBranding(payload) {
  try {
    const res = await base44.functions.invoke('academy_updateMyBranding', payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'ACADEMY-UPDATE-FAILED',
      error_message: e?.message || '브랜딩 수정에 실패했습니다.',
    };
  }
}