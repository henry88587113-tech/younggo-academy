/**
 * hqAuth (shared)
 * HQ 권한 판정 중앙 모듈.
 * 모든 Backend Function의 HQ 권한 검증은 반드시 이 파일을 통해서만 수행한다.
 *
 * 정책
 *   1) User.role === 'admin' → HQ_SUPER_ADMIN, auth_source=BASE44_ADMIN_BOOTSTRAP
 *   2) 본사 관리자 이메일(화이트리스트) → HQ_SUPER_ADMIN, auth_source=EMAIL_WHITELIST
 *      (성헌님 실제 구글 계정 2개 + 기존 시드 본사 계정. User 문서 role 이 아직 user 여도 통과)
 *   3) 그 외 → HQ 접근 불가
 *
 * 2)는 firestoreDb.linkRealUser 의 role 승격과 같은 목록(HQ_ADMIN_EMAILS)을 쓴다.
 *
 * 반환 형식:
 *   성공: { user, svc, role, auth_source }
 *   실패: { error: { success: false, error_code, error_message } }
 */

/** 본사 슈퍼관리자로 인정하는 이메일 (성헌님 실제 계정 포함) — 목록은 lib/hqEmails.js 한 곳에서 관리 */
import { isHqAdminEmail } from '@/lib/hqEmails.js';

export { HQ_ADMIN_EMAILS, isHqAdminEmail } from '@/lib/hqEmails.js';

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

  // 2. 본사 관리자 이메일 화이트리스트 (role 이 아직 'user' 여도 본사로 인정)
  if (isHqAdminEmail(user.email)) {
    return {
      user,
      svc: base44.asServiceRole,
      role: 'HQ_SUPER_ADMIN',
      auth_source: 'EMAIL_WHITELIST',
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