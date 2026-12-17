/**
 * signupRules.js — '1기기 1계정' 규칙 (순수 함수 · 화면·게이트 공용)
 *
 * 실제 Firestore 읽기/쓰기는 signupDevice.js 가 하고, 판정 규칙만 여기에 둔다.
 * qa-gate·2중 검수가 이 파일을 그대로 import 해서 규칙이 약해지지 않았는지 확인한다.
 */

export const ADMIN_EMAILS = ['henry88587113@gmail.com', 'henry7113@gmail.com'];

/** 관리자 계정(대표님) 및 그 +태그 별칭(QA 계정) */
export function isAdminEmail(email) {
  const lower = String(email || '').trim().toLowerCase();
  if (!lower) return false;
  if (ADMIN_EMAILS.includes(lower)) return true;
  return ADMIN_EMAILS.some((admin) => {
    const [name, domain] = admin.split('@');
    return lower.startsWith(`${name}+`) && lower.endsWith(`@${domain}`);
  });
}

/**
 * 가입 가능 여부 판정.
 * @param {{ binding?: object|null, email?: string }} input
 *   binding: { email, shared, academy_code } — 이 기기에 이미 묶인 계정(없으면 null)
 * @returns {{ ok:boolean, code:string, message:string }}
 */
export function decideSignup({ binding = null, email = '' } = {}) {
  if (isAdminEmail(email)) return { ok: true, code: 'admin', message: '' };
  if (!binding) return { ok: true, code: 'new-device', message: '' };
  if (binding.shared) return { ok: true, code: 'shared-device', message: '학원 공용 기기로 등록된 기기예요.' };
  const boundEmail = String(binding.email || '').toLowerCase();
  const mine = String(email || '').toLowerCase();
  if (boundEmail && mine && boundEmail === mine) return { ok: true, code: 'same-account', message: '' };
  if (!mine && boundEmail) {
    return {
      ok: false,
      code: 'DEVICE-USED',
      message: '이 기기에는 이미 계정이 있어요. 같은 기기에서는 1계정만 쓸 수 있습니다. 그 계정으로 로그인해 주세요.',
    };
  }
  return {
    ok: false,
    code: 'DEVICE-USED',
    message: `이 기기에는 이미 계정(${boundEmail ? boundEmail.replace(/(.{2}).+(@.*)/, '$1***$2') : '1개'})이 있어요. `
      + '같은 기기에서는 1계정만 쓸 수 있습니다. 그 계정으로 로그인하거나, 학원 공용 태블릿이면 아래에서 학원 코드를 넣어 주세요.',
  };
}
