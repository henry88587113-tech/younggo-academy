import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQContext } from '../../shared/hqAuth.ts';

/**
 * auth_getMyRole
 * 로그인 후 역할별 리다이렉트를 위해 현재 사용자의 활성 AcademyMember 역할을 반환한다.
 * AcademyMember RLS가 admin-only 이므로 asServiceRole 로 조회한다.
 * URL/body 파라미터를 신뢰하지 않고 인증된 사용자 기준으로만 조회한다.
 *
 * hq 필드는 base44/shared/hqAuth.ts의 동일한 정책으로 계산한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return jsonResponse({
        success: false,
        error_code: 'AUTH-001',
        error_message: '인증되지 않은 사용자입니다.',
      });
    }

    // AcademyMember RLS 가 admin-only 이므로 asServiceRole 로 조회
    const memberships = await base44.asServiceRole.entities.AcademyMember.filter({
      user_id: user.id,
      status: 'ACTIVE',
    });

    // HQ 권한 판정: hqAuth.ts의 동일한 정책 사용 (중복 코드 없음)
    // resolveHQContext 결과에서 primitive 값만 명시적으로 추출하여 새 객체를 만든다.
    // svc, user 등 SDK 내부 객체를 Response에 절대 포함하지 않는다.
    const hqCtx = await resolveHQContext(base44);
    const hq = hqCtx.error
      ? { is_hq: false, role: null, auth_source: null }
      : {
          is_hq: true,
          role: hqCtx.role,
          auth_source: hqCtx.auth_source,
        };

    return jsonResponse({
      success: true,
      data: {
        user_id: user.id,
        base44_role: user.role,
        hq,
        memberships: memberships.map((m) => ({
          id: m.id,
          academy_id: m.academy_id,
          role: m.role,
          status: m.status,
        })),
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: 'AUTH-002',
        error_message: error.message || '역할 조회에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}