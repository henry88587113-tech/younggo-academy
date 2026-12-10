import { base44 } from '@/api/base44Client';

/**
 * Student Portal 학습이력 클라이언트 헬퍼.
 * 모든 student_id, academy_id 결정은 서버 함수에서 이루어진다.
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

export const student_listGames = () => invoke('student_listAvailableGames', {});
export const learning_startSession = (p) => invoke('learning_startGameSession', p);
export const learning_submitAnswer = (p) => invoke('learning_submitAnswer', p);
export const learning_finishSession = (p) => invoke('learning_finishGameSession', p);
export const learning_getMyHistory = () => invoke('learning_getMyHistory', {});
export const learning_getMySessionDetail = (p) => invoke('learning_getMySessionDetail', p);
export const getStudentTodayAttendance = () => invoke('attendance_getStudentToday', {});
export const getMyMakeupMissions = () => invoke('student_getMakeupMissions', {});