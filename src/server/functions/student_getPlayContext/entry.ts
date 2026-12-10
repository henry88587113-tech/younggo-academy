import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';

/**
 * student_getPlayContext
 * 현재 로그인한 학생의 플레이 컨텍스트를 반환한다.
 * student_id, academy_id 모두 서버에서 결정한다 (URL/body 무시).
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const result = await resolveStudentPlayContext(base44);
    if (result.error_code) {
      return jsonResponse({
        success: false,
        error_code: result.error_code,
        error_message: result.error_message,
      });
    }
    const { user, membership, profile, academy, classInfo } = result;
    return jsonResponse({
      success: true,
      data: {
        student_id: profile.id,
        student_name: profile.student_name,
        student_number: profile.student_number,
        nickname: profile.nickname,
        academy_id: academy.id,
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        logo_url: academy.logo_url,
        primary_color: academy.primary_color,
        secondary_color: academy.secondary_color,
        class_id: profile.class_id,
        class_name: classInfo?.class_name || null,
        class_code: classInfo?.class_code || null,
        membership_role: membership.role,
        level: profile.level,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: 'STUDENT-PLAY-001',
        error_message: error.message || '플레이 컨텍스트 확인에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}