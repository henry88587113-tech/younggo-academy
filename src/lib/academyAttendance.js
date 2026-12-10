import { base44 } from '@/api/base44Client';

/**
 * Academy Attendance / Assignment 클라이언트 헬퍼.
 * 모든 academy_id 결정은 서버 함수에서 이루어지므로 여기서는 전달하지 않는다.
 * Attendance backend는 성공 시 { ok: true, ... }, 실패 시 { success: false, ... } 를 반환한다.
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

// Assignment
export const listAssignments = (payload) => invoke('attendance_listAssignments', payload || {});
export const createAssignment = (payload) => invoke('attendance_createAssignment', payload);
export const updateAssignmentDraft = (payload) => invoke('attendance_updateAssignmentDraft', payload);

// Assignment Items
export const listAssignmentItems = (payload) => invoke('attendance_listAssignmentItems', payload);
export const saveAssignmentItems = (payload) => invoke('attendance_saveAssignmentItems', payload);

// Assignment Status Transitions
export const publishAssignment = (payload) => invoke('attendance_publishAssignment', payload);
export const cancelAssignment = (payload) => invoke('attendance_cancelAssignment', payload);

// Daily Attendance List
export const listDailyAttendance = (payload) => invoke('attendance_listDaily', payload);

// Manual Attendance Actions
export const setManualAttendanceStatus = (payload) => invoke('attendance_setManualStatus', payload);
export const clearManualAttendanceStatus = (payload) => invoke('attendance_clearManualStatus', payload);