import { base44 } from '@/api/base44Client';

/**
 * HQ 접근 권한 구조
 *
 * 본사 페이지는 HQ_SUPER_ADMIN, HQ_ADMIN 만 접근 가능하다.
 *
 * 권한 판정은 Backend Function auth_getHQContext를 통해 수행한다.
 * base44/shared/hqAuth.ts의 동일한 정책(현재 V1: BASE44_ADMIN_BOOTSTRAP)을 사용한다.
 * 브라우저에서 AcademyMember Entity를 직접 조회하지 않는다.
 *
 * 추후 HQ_SUPER_ADMIN / HQ_ADMIN 역할 저장 방식이 확정되면
 * hqAuth.ts만 수정하면 전체 권한 구조가 일관되게 동작한다.
 */

export async function auth_getCurrentUser() {
  return await base44.auth.me();
}

export async function auth_checkHQAccess() {
  try {
    const res = await base44.functions.invoke('auth_getHQContext', {});
    const data = res?.data ?? res;
    if (data && data.success) {
      return { success: true, data: data.data };
    }
    return {
      success: false,
      error_code: data?.error_code || 'AUTH-ACCESS-DENIED',
      error_message: data?.error_message || 'HQ 관리자 권한이 필요합니다.',
    };
  } catch (e) {
    return {
      success: false,
      error_code: 'AUTH-001',
      error_message: '인증 확인에 실패했습니다.',
    };
  }
}

export function isHQRole(role) {
  return role === 'HQ_SUPER_ADMIN' || role === 'HQ_ADMIN';
}