import { base44 } from '@/api/base44Client';
import { reportUserBlock } from '@/lib/errorReporter';

/**
 * Student Portal 학습이력 클라이언트 헬퍼.
 * 모든 student_id, academy_id 결정은 서버 함수에서 이루어진다.
 */

async function invoke(name, payload, blockAction) {
  try {
    const res = await base44.functions.invoke(name, payload);
    const data = res?.data ?? res;
    // 로컬 함수 실행기는 throw 대신 {success:false, error_code} 로 조용히 실패한다 — 이것도 막힘으로 신고
    const ec = data && data.success === false ? String(data.error_code || '') : '';
    if (blockAction && data && data.success === false && /FAILED|ERROR|NOT-FOUND/i.test(ec)) {
      reportUserBlock({ site: 'playon', action: blockAction, code: ec || name, message: data.error_message || `${name} 실패` });
    }
    return data;
  } catch (e) {
    // 🚨 조용한 게임 시작·결과 저장 실패 신고 — 관제탑 「사용자 실시간 막힘」 카드(개인정보 0)
    if (blockAction) {
      reportUserBlock({ site: 'playon', action: blockAction, code: e?.code || name, message: e?.message || `${name} 실패` });
    }
    return {
      success: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

export const student_listGames = () => invoke('student_listAvailableGames', {});
export const learning_startSession = (p) => invoke('learning_startGameSession', p, 'game_start');
export const learning_submitAnswer = (p) => invoke('learning_submitAnswer', p);
export const learning_finishSession = (p) => invoke('learning_finishGameSession', p, 'score_save');
export const learning_getMyHistory = () => invoke('learning_getMyHistory', {});
export const learning_getMySessionDetail = (p) => invoke('learning_getMySessionDetail', p);
export const getStudentTodayAttendance = () => invoke('attendance_getStudentToday', {});
export const getMyMakeupMissions = () => invoke('student_getMakeupMissions', {});