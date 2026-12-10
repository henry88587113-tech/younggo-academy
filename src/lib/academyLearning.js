import { base44 } from '@/api/base44Client';

/**
 * Academy Admin 학습이력 클라이언트 헬퍼.
 * academy_id는 서버에서 membership으로 도출하므로 전달하지 않는다.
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

export const learning_getStudentHistory = (p) =>
  invoke('learning_getStudentHistory', p);
export const learning_getSessionDetail = (p) =>
  invoke('learning_getSessionDetail', p);
export const gameCatalog_list = () => invoke('gameCatalog_list', {});