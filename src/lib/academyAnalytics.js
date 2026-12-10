import { base44 } from '@/api/base44Client';

/**
 * Academy Analytics 클라이언트 헬퍼.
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

export const analytics_getAcademyOverview = (p) =>
  invoke('analytics_getAcademyOverview', p);
export const analytics_getStudentActivity = (p) =>
  invoke('analytics_getStudentActivity', p);
export const analytics_getClassDetail = (p) =>
  invoke('analytics_getClassDetail', p);