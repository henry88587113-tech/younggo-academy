import { base44 } from '@/api/base44Client';

/**
 * HQ Questions 클라이언트 헬퍼.
 * 본사용 Question 관리 (GLOBAL CRUD + 전체 조회).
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

export const question_listHQ = (p) => invoke('question_listHQ', p || {});
export const question_createGlobal = (p) => invoke('question_createGlobal', p);
export const question_updateGlobal = (p) => invoke('question_updateGlobal', p);
export const question_archiveGlobal = (p) =>
  invoke('question_updateGlobal', { id: p.id, status: 'ARCHIVED' });