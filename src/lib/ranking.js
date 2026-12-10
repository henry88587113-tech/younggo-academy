import { base44 } from '@/api/base44Client';

/**
 * Ranking 클라이언트 헬퍼.
 * academy_id, student_id 모두 서버에서 결정하므로 전달하지 않는다.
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

export const ranking_getAcademyLeaderboard = (p) =>
  invoke('ranking_getAcademyLeaderboard', p);
export const ranking_getClassLeaderboard = (p) =>
  invoke('ranking_getClassLeaderboard', p);
export const ranking_getGameLeaderboard = (p) =>
  invoke('ranking_getGameLeaderboard', p);
export const ranking_getMyRank = (p) =>
  invoke('ranking_getMyRank', p);