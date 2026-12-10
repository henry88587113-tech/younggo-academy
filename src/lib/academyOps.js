import { base44 } from '@/api/base44Client';

/**
 * Academy 운영 확장(2단계) 클라이언트 헬퍼.
 * academy_id 는 항상 서버 함수에서 membership 으로 도출한다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload || {});
    const body = res?.data ?? res;
    if (body && body.ok === true) {
      return { success: true, data: body };
    }
    if (body && body.ok === false) {
      return {
        success: false,
        error_message: body.error?.message || '요청을 처리하지 못했습니다.',
        error_code: body.error?.code,
      };
    }
    return { success: false, error_message: '응답 형식이 올바르지 않습니다.' };
  } catch (e) {
    return {
      success: false,
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

/** 이탈 위험 경보 + AI 비서용 학생 신호 집계 (READ ONLY) */
export const getRetentionRadar = () => invoke('academy_getRetentionRadar', {});

/** 결석 처리 + 게임 보강 미션(숙제) 원클릭 발급 */
export const issueMakeupMission = (payload) =>
  invoke('attendance_issueMakeupMission', payload);
