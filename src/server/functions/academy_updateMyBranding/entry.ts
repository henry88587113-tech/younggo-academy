import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademyContext } from '../../shared/academyAuth.ts';

/**
 * academy_updateMyBranding
 * 현재 사용자의 소속 학원 브랜드 정보만 수정한다.
 * - academy_id 는 membership 에서 결정하며, 요청 body 의 academy_id 는 사용하지 않는다.
 * - body.academy_id 가 membership 의 academy_id 와 다르면 CROSS_ACADEMY_ACCESS_DENIED.
 * - 수정 가능 필드: academy_name, logo_url, primary_color, secondary_color
 * - 수정 금지 필드: academy_code, status, contract_status (HQ 영역)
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

    const { academy, membership } = result;
    const academyId = membership.academy_id;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    // 크로스 학원 접근 명시 차단
    if (body.academy_id && body.academy_id !== academyId) {
      return jsonResponse({
        success: false,
        error_code: 'ACADEMY-AUTH-008',
        error_message: '다른 학원 데이터에 대한 접근이 거부되었습니다. (CROSS-ACADEMY-ACCESS-DENIED)',
      });
    }

    const update = {
      academy_name:
        (body.academy_name && String(body.academy_name).trim()) || academy.academy_name,
      logo_url:
        body.logo_url !== undefined ? String(body.logo_url) : academy.logo_url,
      primary_color:
        body.primary_color !== undefined
          ? String(body.primary_color)
          : academy.primary_color,
      secondary_color:
        body.secondary_color !== undefined
          ? String(body.secondary_color)
          : academy.secondary_color,
    };

    const updated = await base44.asServiceRole.entities.Academy.update(
      academyId,
      update
    );
    return jsonResponse({ success: true, data: { academy: updated } });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: 'ACADEMY-UPDATE-FAILED',
        error_message: error.message || '브랜딩 수정에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}