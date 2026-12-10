import { base44 } from '@/api/base44Client';

/**
 * hqStudents (client helper)
 * HQ 관리자용 학생 조회 백엔드 함수 호출 래퍼.
 */

export async function hq_listStudents(params) {
  try {
    const res = await base44.functions.invoke('hq_listStudents', params || {});
    return res?.data ?? res;
  } catch (e) {
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}