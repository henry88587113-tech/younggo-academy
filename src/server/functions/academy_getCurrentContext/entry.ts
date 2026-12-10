import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';

/**
 * academy_getCurrentContext
 * 현재 로그인한 사용자의 Academy Portal 컨텍스트를 반환한다.
 * academy_id는 AcademyMember 에서 도출한다 (URL/body 무시).
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const result = await resolveAcademyContext(base44);
    if (result.error_code) {
      return jsonResponse({
        success: false,
        error_code: result.error_code,
        error_message: result.error_message,
      });
    }
    const { academy, membership, role } = result;
    return jsonResponse({
      success: true,
      data: {
        academy,
        academy_id: academy.id,
        academy_name: academy.academy_name,
        academy_code: academy.academy_code,
        logo_url: academy.logo_url,
        primary_color: academy.primary_color,
        secondary_color: academy.secondary_color,
        membership,
        academy_role: role,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: 'ACADEMY-AUTH-001',
        error_message: error.message || '컨텍스트 확인에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}