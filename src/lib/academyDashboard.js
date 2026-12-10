import { base44 } from '@/api/base44Client';

/**
 * Academy Dashboard 클라이언트 헬퍼.
 * academy_id는 서버에서 membership으로 도출하므로 전달하지 않는다.
 * Backend 응답(ok)을 프로젝트 convention(success/data)으로 정규화한다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    const body = res?.data ?? res;
    if (body && body.ok === true) {
      return { success: true, data: body };
    }
    if (body && body.ok === false) {
      return {
        success: false,
        error_message: body.error?.message || '운영 현황을 불러오지 못했습니다.',
      };
    }
    return { success: false, error_message: '응답 형식이 올바르지 않습니다.' };
  } catch (e) {
    return {
      success: false,
      error_message: e?.message || '운영 현황을 불러오지 못했습니다.',
    };
  }
}

export const getDashboardOverview = () =>
  invoke('academy_getDashboardOverview', {});