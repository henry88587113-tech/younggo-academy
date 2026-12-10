import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQContext } from '../../shared/hqAuth.ts';

/**
 * auth_getHQContext
 * 프론트엔드 HQ 권한 판정용 Backend Function.
 * base44/shared/hqAuth.ts의 resolveHQContext를 사용하여 동일한 정책으로 판정한다.
 * 브라우저에서 AcademyMember Entity를 직접 조회하지 않는다.
 *
 * 응답:
 *   성공: { success: true, data: { user_id, role, auth_source, is_hq } }
 *   실패: { success: false, error_code, error_message }
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQContext(base44);
    if (ctx.error) {
      return jsonResponse({
        success: false,
        error_code: ctx.error.error_code,
        error_message: ctx.error.error_message,
      });
    }
    // ctx에서 primitive 값만 명시적으로 추출한다. svc, user 등 SDK 객체를 포함하지 않는다.
    return jsonResponse({
      success: true,
      data: {
        user_id: ctx.user.id,
        role: ctx.role,
        auth_source: ctx.auth_source,
        is_hq: true,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: 'AUTH-002',
        error_message: error.message || 'HQ 컨텍스트 확인에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}