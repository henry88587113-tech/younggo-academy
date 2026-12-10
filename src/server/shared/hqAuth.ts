/**
 * hqAuth (shared)
 * HQ 권한 판정 중앙 모듈.
 * 모든 Backend Function의 HQ 권한 검증은 반드시 이 파일을 통해서만 수행한다.
 *
 * V1 정책 (BASE44_ADMIN_BOOTSTRAP):
 *   - Base44 User.role === 'admin' → HQ_SUPER_ADMIN, auth_source=BASE44_ADMIN_BOOTSTRAP
 *   - 그 외 (user.role === 'user' 등) → HQ 접근 불가
 *
 * 향후 HQ_SUPER_ADMIN / HQ_ADMIN 역할 저장 방식이 확정되면 이 파일만 수정하면 된다.
 * UI나 다른 shared 모듈에서 HQ 권한을 별도로 판정하지 않는다.
 *
 * 반환 형식:
 *   성공: { user, svc, role, auth_source }
 *   실패: { error: { success: false, error_code, error_message } }
 */

export async function resolveHQContext(base44) {
  // 1. 인증 확인
  let user;
  try {
    user = await base44.auth.me();
  } catch (e) {
    return {
      error: {
        success: false,
        error_code: 'AUTH-001',
        error_message: '인증되지 않은 사용자입니다.',
      },
    };
  }
  if (!user) {
    return {
      error: {
        success: false,
        error_code: 'AUTH-001',
        error_message: '인증되지 않은 사용자입니다.',
      },
    };
  }

  // 2. V1 정책: Base44 admin bootstrap
  // 기존 Base44 admin 사용자가 잠기지 않도록 HQ 접근을 허용한다.
  if (user.role === 'admin') {
    return {
      user,
      svc: base44.asServiceRole,
      role: 'HQ_SUPER_ADMIN',
      auth_source: 'BASE44_ADMIN_BOOTSTRAP',
    };
  }

  // 3. 일반 사용자 → HQ 접근 불가
  // 향후 AcademyMember.role 기반 HQ_SUPER_ADMIN / HQ_ADMIN 판정이 추가되면
  // 이 블록에서 membership 조회 로직을 추가한다.
  return {
    error: {
      success: false,
      error_code: 'AUTH-ACCESS-DENIED',
      error_message: 'HQ 관리자 권한이 필요합니다.',
    },
  };
}

/**
 * resolveHQ (호환 wrapper)
 * base44/shared/academyQuestions.ts에서 기존 resolveHQ(base44) 시그니처를 유지하기 위한 wrapper.
 * 기존 Backend Function들이 { svc, user } 반환값을 사용하므로 동일한 형식을 유지한다.
 * 추가로 role, auth_source를 포함하여 반환한다 (기존 코드에 영향 없음).
 *
 * 반환: { svc, user, role, auth_source } 또는 { error: { success, error_code, error_message } }
 */
export async function resolveHQ(base44) {
  const ctx = await resolveHQContext(base44);
  if (ctx.error) return ctx;
  return {
    svc: ctx.svc,
    user: ctx.user,
    role: ctx.role,
    auth_source: ctx.auth_source,
  };
}