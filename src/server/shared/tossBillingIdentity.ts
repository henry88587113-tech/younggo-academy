/**
 * tossBillingIdentity (shared)
 * TossPayments customerKey 도출 공용 헬퍼.
 * academy_id + TOSS_CUSTOMER_KEY_SECRET 로부터 결정론적이고 안정적인
 * customerKey 를 생성한다.
 *
 * 알고리즘 (변경 금지 — 기존 검증 결과와 동일 출력 보장):
 *   - HMAC-SHA256(academy_id, secret)
 *   - base64url 인코딩 (A-Za-z0-9-_, TossPayments customerKey 허용 문자셋)
 *   - 최대 50자 (HMAC-SHA256 → 32바이트 → base64url 43자, truncation 미발생)
 *
 * 호출자가 secrets.get('TOSS_CUSTOMER_KEY_SECRET') 결과를 argument 로 전달한다.
 * secret 은 helper 에 하드코딩하지 않는다. secret logging 금지.
 */

const MAX_CUSTOMER_KEY_LEN = 50;

/**
 * base64url 인코딩 (A-Za-z0-9-_ 만 사용).
 * base64url 알파벳은 TossPayments customerKey 허용 문자셋과 일치한다.
 */
function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * academy_id 와 secret 으로부터 TossPayments customerKey 를 도출한다.
 * 동일 입력에 대해 항상 동일 출력 (안정성).
 * secret 누락 또는 허용 문자셋 위반 시 throw.
 */
export async function deriveTossCustomerKey(academyId: string, secret: string): Promise<string> {
  if (!secret) {
    throw new Error('TOSS_CUSTOMER_KEY_SECRET 이 설정되지 않았습니다.');
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(academyId));
  const sigBytes = new Uint8Array(sigBuffer);
  const fullKey = bytesToBase64Url(sigBytes);

  // 최대 50자 제한 (HMAC-SHA256 → base64url 43자라 truncation 미발생, 안전 cap).
  const customerKey = fullKey.substring(0, MAX_CUSTOMER_KEY_LEN);

  // 허용 문자셋 검증 — base64url 외 문자가 섞이면 거부 (안전 장치).
  if (!/^[A-Za-z0-9_-]+$/.test(customerKey) || customerKey.length > MAX_CUSTOMER_KEY_LEN) {
    throw new Error('customerKey 형식이 TossPayments 허용 범위를 벗어났습니다.');
  }
  return customerKey;
}