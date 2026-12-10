import { base44 } from '@/api/base44Client';

/**
 * Academy Questions / Games 클라이언트 헬퍼.
 * 모든 academy_id 결정은 서버 함수에서 이루어지므로 여기서는 전달하지 않는다.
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

// Question
export const question_list = (p) => invoke('question_listMyAcademy', p || {});
export const question_create = (p) => invoke('question_create', p);
export const question_update = (p) => invoke('question_update', p);
export const question_archive = (p) => invoke('question_update', { id: p.id, status: 'ARCHIVED' });
export const question_stats = () => invoke('question_stats', {});
// question_delete: Hard Delete (테스트 데이터 정리 전용, 일반 UI 미노출)
export const question_delete = (p) => invoke('question_delete', p);

// Game Catalog & Config
export const gameCatalog_list = () => invoke('gameCatalog_list', {});
export const gameConfig_list = () => invoke('academyGameConfig_listMyAcademy', {});
export const gameConfig_setEnabled = (p) => invoke('academyGameConfig_setEnabled', p);