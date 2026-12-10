import { base44 } from '@/api/base44Client';

/**
 * Student Portal 접근 권한 / 플레이 컨텍스트 클라이언트 헬퍼.
 * 모든 student_id, academy_id 결정은 서버 함수(student_getPlayContext)에서 이루어진다.
 */

export async function student_getPlayContext() {
  try {
    const res = await base44.functions.invoke('student_getPlayContext', {});
    const data = res?.data ?? res;
    if (data && data.success) {
      return { allowed: true, data: data.data };
    }
    return {
      allowed: false,
      error_code: data?.error_code || 'STUDENT-PLAY-001',
      error_message: data?.error_message || '접근 권한이 없습니다.',
    };
  } catch (e) {
    return {
      allowed: false,
      error_code: 'STUDENT-PLAY-001',
      error_message: e?.message || '접근 권한 확인에 실패했습니다.',
    };
  }
}