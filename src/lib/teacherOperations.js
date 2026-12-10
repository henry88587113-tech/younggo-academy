import { base44 } from '@/api/base44Client';

/**
 * Teacher Operations 클라이언트 헬퍼.
 * 모든 academy_id / teacher_id / allowedClassIds 결정은 서버 함수에서 이루어지므로
 * 여기서는 payload를 전달하지 않는다.
 * Backend는 성공 시 { ok: true, ... }, 실패 시 { ok: false, error: { code, message } } 를 반환한다.
 */
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return {
      ok: false,
      error_code: 'INVOKE-FAILED',
      error_message: e?.message || '요청에 실패했습니다.',
    };
  }
}

// TEACHER 전용 운영 Context (숙제/출석 UI 진입용)
export const getTeacherOperationsContext = () => invoke('teacher_getOperationsContext', {});

// TEACHER 전용 selector source (자기 담당 반 + 해당 반 ACTIVE 학생)
export const getTeacherOperationsOptions = () => invoke('teacher_getOperationsOptions', {});