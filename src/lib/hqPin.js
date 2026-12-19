import { endRealSession, getRealUser } from '@/api/sessionBridge';
import { setDemoRoleKey } from '@/api/localSession';

/**
 * hqPin.js — 본사 관리자 접속 번호(PIN)
 *
 * 성헌님이 외울 수 있는 번호 하나로, 구글 로그인 없이도 본사(hq) 화면을 열 수 있게 한다.
 * 평문은 코드에 두지 않고 SHA-256 해시만 비교한다.
 * (번호 자체는 배포 번들에서 복원되지 않으며, 입력값의 해시만 대조한다.)
 */

/** (process.env.HQ_PIN || '') 의 SHA-256 (평문 하드코딩 대신 이 해시와 비교한다) */
const HQ_PIN_SHA256 = 'c5a8342a0d74f2761e15d3498931aa4b54430b5efbdb3fce4ad257015fbadbc6';

export const HQ_PIN_LENGTH = 8;

/**
 * 결제 테스트실(본사 비공개) 잠금 해제 표시 — 이 탭에서 접속 번호를 이미 확인했다는 뜻.
 * HQ 접속 번호로 본사에 들어온 경우에는 테스트실에서 번호를 두 번 묻지 않는다.
 */
export const PAYMENT_LAB_UNLOCK_KEY = 'playon.payment-lab.unlocked.v1';

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** WebCrypto 가 없는 환경(http·구형 브라우저)을 위한 순수 JS SHA-256 */
function sha256Fallback(text) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const withPad = new Uint8Array((((bytes.length + 9) >> 6) + 1) << 6);
  withPad.set(bytes);
  withPad[bytes.length] = 0x80;
  const view = new DataView(withPad.buffer);
  view.setUint32(withPad.length - 4, bitLen >>> 0);
  view.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));

  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const W = new Array(64);

  for (let i = 0; i < withPad.length; i += 64) {
    for (let t = 0; t < 16; t += 1) W[t] = view.getUint32(i + t * 4);
    for (let t = 16; t < 64; t += 1) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}

export async function sha256Hex(text) {
  const value = String(text ?? '');
  if (globalThis.crypto?.subtle) {
    try {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return toHex(buf);
    } catch (e) {
      /* WebCrypto 실패 → 순수 JS 로 계산 */
    }
  }
  return sha256Fallback(value);
}

export function normalizeHqPin(pin) {
  return String(pin ?? '').replace(/\D/g, '').slice(0, HQ_PIN_LENGTH);
}

/** 입력한 번호가 본사 관리자 접속 번호인지 (해시 비교) */
export async function verifyHqPin(pin) {
  const clean = normalizeHqPin(pin);
  if (clean.length !== HQ_PIN_LENGTH) return false;
  return (await sha256Hex(clean)) === HQ_PIN_SHA256;
}

/**
 * 번호가 맞으면 본사 슈퍼관리자 세션(hq · u_hq_admin)으로 전환한다.
 * 다른 계정으로 로그인되어 있어도 본사 세션이 우선하도록 실제 세션을 먼저 정리한다.
 */
export async function unlockHqWithPin(pin) {
  const ok = await verifyHqPin(pin);
  if (!ok) return { ok: false, message: '관리자 접속 번호가 올바르지 않습니다.' };
  if (getRealUser()) {
    try {
      await endRealSession();
    } catch (e) {
      /* 세션 정리에 실패해도 아래 데모 HQ 세션으로 진행한다 */
    }
  }
  setDemoRoleKey('hq');
  try {
    sessionStorage.setItem(PAYMENT_LAB_UNLOCK_KEY, '1');
  } catch (e) {
    /* 저장소를 못 쓰면 테스트실에서 번호를 한 번 더 묻는다 */
  }
  return { ok: true, message: '본사 관리자로 접속했습니다.' };
}
