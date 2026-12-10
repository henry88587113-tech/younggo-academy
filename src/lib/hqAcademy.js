import { base44 } from '@/api/base44Client';

/**
 * hqAcademy (client helper)
 * HQ 관리자용 학원 관리 백엔드 함수 호출 래퍼.
 */

export async function hq_updateAcademy(academy_id, payload) {
  const res = await base44.functions.invoke('hq_updateAcademy', { academy_id, ...payload });
  const body = res?.data ?? res;
  if (!body?.success) {
    throw new Error(body?.error_message || '학원 수정에 실패했습니다.');
  }
  return body.data.academy;
}