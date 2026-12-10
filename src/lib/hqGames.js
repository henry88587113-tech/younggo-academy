import { base44 } from '@/api/base44Client';

/**
 * HQ Games 클라이언트 헬퍼.
 * academy_id는 서버에서 resolveHQ로 권한 검증 후 filter only로 사용.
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

export const hq_listGameConfigs = () => invoke('hq_listGameConfigs', {});
export const hq_updateAcademyGameConfig = (p) => invoke('hq_updateAcademyGameConfig', p);