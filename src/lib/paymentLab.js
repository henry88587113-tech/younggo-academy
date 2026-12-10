/**
 * paymentLab.js — 본사(HQ) 전용 비공개 결제 테스트실의 데이터·검증 로직.
 *
 * 원칙 (plan.md 절대 보안 & 비노출 원칙)
 *  1) 이 모듈을 쓰는 화면은 `#/hq/payment-lab` 하나뿐이다. 공개 홈·가맹점 홈·원장님·
 *     학생 화면 어디에서도 이 모듈을 import 하지 않는다.
 *  2) 실제 돈이 나가는 라이브 키(live_, sk_live_, pk_live_)는 코드·저장소 어디에도 넣지 않는다.
 *     토스페이먼츠/Stripe 모두 공식 문서에 공개된 **테스트(샌드박스) 키**만 쓴다.
 *  3) 금액은 항상 주문 기록(서버 저장소)의 값과 비교한다. 브라우저가 보낸 금액은 믿지 않는다.
 *  4) 카드번호·CVC·유효기간·카드비밀번호는 이 앱이 받지도 저장하지도 않는다.
 *     카드 입력은 토스페이먼츠 결제창 안에서만 일어난다.
 *  5) 결제 "승인(confirm)"은 시크릿 키가 필요한 서버 단계다. GitHub Pages 정적 배포본에서는
 *     승인 API를 호출하지 않고, 인증 결과 수신 → 금액 대조 → 멱등 검증까지만 수행한다.
 *     승인·웹훅 코드는 `functions/paymentVerify.js` 템플릿에 준비해 두었다.
 */
import { base44 } from '@/api/base44Client';
import { BASE_PATH } from '@/lib/appPath';

/** 화면 상단에 항상 붙는 상태 문구 (plan.md 3번) */
export const LAB_STATUS_LINE = '본사 비공개 테스트 모드 (고객·원장 비노출 · 실결제 미작동)';

/* ── 저장 위치 ─────────────────────────────────────────────── */

export const LAB_COLLECTIONS = {
  order: 'hq_payment_test_orders',
  log: 'hq_payment_test_logs',
};

/* ── 토스페이먼츠 테스트(샌드박스) ─────────────────────────── */

// 토스페이먼츠 개발자센터 문서에 공개된 '문서용 테스트 키'(결제위젯).
// test_gck_ = 테스트 결제위젯 클라이언트 키. 결제 금액은 실제로 청구되지 않는다.
// (API 개별 연동 결제창 키 test_ck_… 는 토스가 더 이상 공개 키를 인증하지 않아 401 UNAUTHORIZED_KEY 가 난다.
//  그래서 공식 문서가 지금도 안내하는 결제위젯 테스트 키로 결제창을 연다.)
export const TOSS_TEST_CLIENT_KEY = 'test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm';
export const TOSS_SDK_SCRIPT_URL = 'https://js.tosspayments.com/v2/standard';
export const TOSS_CONFIRM_ENDPOINT = 'https://api.tosspayments.com/v1/payments/confirm';

/* ── Stripe(해외) 준비 상태 ────────────────────────────────── */

// Stripe 는 서버 시크릿 키 + 웹훅 시크릿이 있어야 승인·검증이 끝난다.
// 이 저장소에는 그 키가 없으므로 클라이언트는 "시뮬레이션" 모드로 동작한다.
export const STRIPE_SERVER_TEMPLATE = 'functions/paymentVerify.js';

export function stripeLabState() {
  return {
    configured: false,
    mode: 'simulation',
    modeLabel: '클라이언트 시뮬레이션 (Stripe 서버 키 미설정)',
    endpoint: STRIPE_SERVER_TEMPLATE,
    note: '서버 함수 배포 + 환경변수(STRIPE_SECRET_KEY·STRIPE_WEBHOOK_SECRET) 설정 시 테스트 모드 실연동으로 전환됩니다.',
  };
}

/** Stripe 서버 이중 검증 스펙 (화면 표시 + functions/paymentVerify.js 와 동일 순서) */
export const STRIPE_VERIFY_SPEC = [
  {
    stage: '① PaymentIntent 생성',
    endpoint: 'POST /createStripeIntent',
    rule: '금액은 서버의 요금제 표에서 다시 계산한다. 클라이언트가 보낸 amount 는 참고값일 뿐이다.',
    guard: 'Idempotency-Key 헤더를 Stripe 요청에 그대로 넘겨 같은 주문의 중복 생성을 막는다.',
  },
  {
    stage: '② 웹훅 서명 검증',
    endpoint: 'POST /stripeWebhook',
    rule: 'Stripe-Signature(t=…,v1=…)를 STRIPE_WEBHOOK_SECRET 으로 HMAC-SHA256 검증한다.',
    guard: 'payment_intent.succeeded 이벤트만 처리하고, 그 외 이벤트는 로그만 남긴다.',
  },
  {
    stage: '③ 금액·통화 재검증',
    endpoint: 'POST /stripeWebhook (3단계)',
    rule: 'intent.amount·currency 를 주문 기록과 비교해 다르면 지급 처리하지 않는다.',
    guard: '이벤트 id·PaymentIntent id 를 기록해 같은 웹훅이 두 번 와도 한 번만 반영한다.',
  },
];

/* ── 요금제(학원 월 구독) ──────────────────────────────────── */

/** Firestore BillingPlan 이 비어 있을 때 쓰는 기본값 — seedData.js 의 시드와 동일 */
export const DEFAULT_PLANS = [
  { plan_code: 'PLAYON_BASIC', name: '플레이온 베이직', amount: 99000, billing_cycle: 'MONTHLY' },
  { plan_code: 'PLAYON_ACTIVE', name: '플레이온 액티브', amount: 199000, billing_cycle: 'MONTHLY' },
  { plan_code: 'PLAYON_PRO', name: '플레이온 프로', amount: 299000, billing_cycle: 'MONTHLY' },
];

export async function listLabPlans() {
  try {
    const rows = await base44.entities.BillingPlan.list('-created_date', 100);
    const active = (rows || [])
      .filter((p) => p && p.status === 'ACTIVE' && Number(p.amount) > 0)
      .map((p) => ({
        plan_code: p.plan_code,
        name: p.name || p.plan_code,
        amount: Number(p.amount),
        billing_cycle: p.billing_cycle || 'MONTHLY',
      }));
    if (active.length > 0) return active;
  } catch (e) {
    /* 실서버 조회 실패 → 기본 요금제로 진행 (테스트실은 막히지 않는다) */
  }
  return DEFAULT_PLANS;
}

/* ── 키 점검 유틸 ─────────────────────────────────────────── */

export function isTestOnlyKey(key) {
  const value = String(key || '');
  if (!value) return false;
  if (/^(live_|sk_live_|pk_live_|gsk_live_)/i.test(value)) return false;
  return /^test_/i.test(value);
}

export function keyKindLabel(key) {
  const value = String(key || '');
  if (!value) return '미설정';
  if (!isTestOnlyKey(value)) return '라이브 키(사용 금지)';
  if (value.startsWith('test_gck_')) return '테스트 · 결제위젯 키';
  if (value.startsWith('test_ck_')) return '테스트 · 결제창(API 개별 연동) 키';
  if (value.startsWith('test_sk_') || value.startsWith('test_gsk_')) return '테스트 · 시크릿 키(서버 전용)';
  return '테스트 키';
}

export function maskKey(key) {
  const value = String(key || '');
  if (!value) return '—';
  if (value.length <= 14) return value;
  return `${value.slice(0, 10)}…${value.slice(-4)}`;
}

/* ── 주문·멱등키 ──────────────────────────────────────────── */

function randomHex(bytes = 5) {
  const view = new Uint8Array(bytes);
  crypto.getRandomValues(view);
  return Array.from(view)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** 토스 orderId 규칙: 영문·숫자·-·_ 6~64자 */
export function makeOrderId(prefix = 'PLPAY') {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  return `${prefix}-${stamp}-${randomHex(4)}`;
}

/** customerKey 규칙: 22자 이상 무작위 문자열 (이메일·전화번호 사용 금지) */
export function makeCustomerKey() {
  return `hqcust-${randomHex(16)}`;
}

export function makeIdempotencyKey(orderId) {
  return `${orderId}-idem-${randomHex(4)}`;
}

export function paymentLabReturnUrl(result) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${BASE_PATH}/?paylab=${encodeURIComponent(result)}`;
}

/* ── 주문 저장소 ──────────────────────────────────────────── */

function ordersApi() {
  return base44.entities[LAB_COLLECTIONS.order];
}

function logsApi() {
  return base44.entities[LAB_COLLECTIONS.log];
}

/**
 * 테스트 주문 1건을 서버 저장소에 만든다.
 * 금액·요금제 이름은 이 시점에 고정되며, 이후 결제창·검증은 이 기록과만 비교한다.
 */
export async function createTestOrder({ plan, channel, actor }) {
  const amount = Number(plan?.amount) || 0;
  if (!(amount > 0)) throw new Error('테스트 요금제 금액이 올바르지 않습니다.');
  const orderId = makeOrderId(channel === 'stripe' ? 'PLSTRIPE' : 'PLPAY');
  const order = {
    order_id: orderId,
    plan_code: plan.plan_code,
    plan_name: plan.name,
    amount,
    currency: 'KRW',
    channel,
    mode: 'test',
    status: 'created',
    idempotency_key: makeIdempotencyKey(orderId),
    customer_key: makeCustomerKey(),
    captured_idempotency_keys: [],
    payment_key: '',
    amount_verified: '',
    actor_email: String(actor?.email || ''),
    actor_name: String(actor?.full_name || ''),
    note: '본사 결제 테스트실(비공개) 주문',
  };
  const row = await ordersApi().create(order);
  return { ...order, id: row?.id || orderId };
}

export async function getTestOrder(orderId) {
  if (!orderId) return null;
  const rows = await ordersApi().filter({ order_id: String(orderId) }, '-created_date', 3);
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function updateTestOrder(order, patch) {
  if (!order?.id) return null;
  try {
    return await ordersApi().update(order.id, patch);
  } catch (e) {
    return null;
  }
}

/** 테스트 로그 1건 추가 — 실패해도 화면 동작은 계속된다. */
export async function appendTestLog(entry) {
  const row = {
    mode: 'test',
    channel: 'toss',
    status: 'info',
    code: '',
    message: '',
    amount: 0,
    currency: 'KRW',
    plan_code: '',
    plan_name: '',
    order_id: '',
    idempotency_key: '',
    actor_email: '',
    detail: '',
    ...entry,
  };
  try {
    return await logsApi().create(row);
  } catch (e) {
    return null;
  }
}

export async function listTestLogs(limit = 20) {
  const rows = await logsApi().list('-created_date', limit);
  return Array.isArray(rows) ? rows : [];
}

/* ── 금액·멱등 검증 (서버 검증의 클라이언트 미러) ─────────── */

/**
 * 결제창 결과의 amount 를 주문 기록과 대조한다. (금액 변조 차단 1차)
 * 실제 서버(functions/paymentVerify.js)도 같은 비교를 승인 전에 수행한다.
 */
export function verifyRedirectAmount({ order, amount, paymentKey }) {
  if (!order) {
    return { ok: false, code: 'ORDER_NOT_FOUND', message: '주문 기록을 찾을 수 없습니다. 결제창을 다시 열어 주세요.' };
  }
  if (!paymentKey) {
    return { ok: false, code: 'NO_PAYMENT_KEY', message: '결제 인증 키(paymentKey)가 없습니다.' };
  }
  const expected = Number(order.amount);
  const actual = Number(amount);
  if (!Number.isFinite(actual)) {
    return { ok: false, code: 'INVALID_AMOUNT', message: '응답 금액이 숫자가 아닙니다.' };
  }
  if (actual !== expected) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `응답 금액 ${fmtKRW(actual)} ≠ 주문 금액 ${fmtKRW(expected)} → 승인을 중단했습니다.`,
    };
  }
  return { ok: true, code: 'AMOUNT_VERIFIED', message: '응답 금액이 주문 기록과 일치합니다.' };
}

/**
 * "승인 단계" 멱등 검증.
 * 같은 주문에 같은 멱등키로 두 번 승인을 요청하면 첫 요청만 통과하고 두 번째는 차단되어야 한다.
 * 서버 템플릿은 이 상태를 Firestore 트랜잭션으로 처리한다.
 */
export async function captureTestPayment(order, { amount, idempotencyKey }) {
  const row = order?.id ? await getTestOrder(order.order_id) : null;
  const target = row || order;
  if (!target) return { ok: false, code: 'ORDER_NOT_FOUND', message: '주문 기록이 없습니다.' };

  const key = String(idempotencyKey || '');
  if (!key) return { ok: false, code: 'IDEMPOTENCY_KEY_REQUIRED', message: '멱등키가 없습니다.' };

  const used = Array.isArray(target.captured_idempotency_keys) ? target.captured_idempotency_keys : [];
  if (used.includes(key)) {
    return {
      ok: false,
      code: 'DUPLICATE_IDEMPOTENCY_KEY',
      message: '같은 멱등키로 이미 승인된 결제입니다. 중복 청구를 차단했습니다.',
    };
  }

  const expected = Number(target.amount);
  const actual = Number(amount);
  if (actual !== expected) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `승인 요청 금액 ${fmtKRW(actual)} ≠ 주문 금액 ${fmtKRW(expected)} → 승인을 중단했습니다.`,
    };
  }

  await updateTestOrder(target, {
    status: 'captured_test',
    captured_idempotency_keys: [...used, key],
    captured_amount: actual,
    captured_at: new Date().toISOString(),
  });
  return {
    ok: true,
    code: 'CAPTURED_TEST',
    message: `테스트 승인 기록 완료(실결제 아님) · ${fmtKRW(actual)}`,
  };
}

/* ── 안정성 테스트 2종 ────────────────────────────────────── */

/** 중복 결제 차단 테스트 — 같은 멱등키로 두 번 승인 */
export async function runIdempotencyTest({ plan, actor }) {
  const order = await createTestOrder({ plan, channel: 'toss', actor });
  const first = await captureTestPayment(order, {
    amount: order.amount,
    idempotencyKey: order.idempotency_key,
  });
  const second = await captureTestPayment(order, {
    amount: order.amount,
    idempotencyKey: order.idempotency_key,
  });
  const passed = first.ok === true && second.ok === false && second.code === 'DUPLICATE_IDEMPOTENCY_KEY';
  await appendTestLog({
    channel: 'toss',
    status: passed ? 'passed' : 'check',
    code: passed ? 'IDEMPOTENCY_TEST_PASSED' : 'IDEMPOTENCY_TEST_CHECK',
    message: `1차 ${first.code} · 2차 ${second.code}`,
    amount: order.amount,
    plan_code: order.plan_code,
    plan_name: order.plan_name,
    order_id: order.order_id,
    idempotency_key: order.idempotency_key,
    actor_email: order.actor_email,
  });
  return { order, first, second, passed };
}

/** 금액 변조 차단 테스트 — 정상 주문에 100원을 보내 본다 */
export async function runAmountTamperTest({ plan, actor }) {
  const order = await createTestOrder({ plan, channel: 'toss', actor });
  const tampered = 100;
  const redirectCheck = verifyRedirectAmount({
    order,
    amount: tampered,
    paymentKey: 'test_payment_key_for_verification',
  });
  const captureCheck = await captureTestPayment(order, {
    amount: tampered,
    idempotencyKey: order.idempotency_key,
  });
  const passed =
    redirectCheck.ok === false &&
    redirectCheck.code === 'AMOUNT_MISMATCH' &&
    captureCheck.ok === false &&
    captureCheck.code === 'AMOUNT_MISMATCH';
  await appendTestLog({
    channel: 'toss',
    status: passed ? 'passed' : 'check',
    code: passed ? 'AMOUNT_TAMPER_TEST_PASSED' : 'AMOUNT_TAMPER_TEST_CHECK',
    message: `정상 ${fmtKRW(order.amount)} → 변조 요청 ${fmtKRW(tampered)} 차단 결과 ${captureCheck.code}`,
    amount: order.amount,
    plan_code: order.plan_code,
    plan_name: order.plan_name,
    order_id: order.order_id,
    idempotency_key: order.idempotency_key,
    actor_email: order.actor_email,
  });
  return { order, redirectCheck, captureCheck, tampered, passed };
}

/* ── 토스페이먼츠 테스트 결제창 ───────────────────────────── */

let tossSdkPromise = null;

/**
 * 토스페이먼츠 공식 SDK(v2 standard)를 스크립트로 한 번만 불러온다.
 * npm 패키지를 번들에 넣으면 초기화 순서 문제(Cannot access 'x' before initialization)가 생겨
 * 공식 문서와 같은 스크립트 로딩 방식을 쓴다.
 */
function loadTossSdk() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('브라우저에서만 결제창을 열 수 있습니다.'));
  }
  if (window.TossPayments) return Promise.resolve(window.TossPayments);
  if (tossSdkPromise) return tossSdkPromise;
  tossSdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TOSS_SDK_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.TossPayments) resolve(window.TossPayments);
      else reject(new Error('토스페이먼츠 SDK 초기화에 실패했습니다.'));
    };
    script.onerror = () => {
      tossSdkPromise = null;
      reject(new Error('토스페이먼츠 SDK를 불러오지 못했습니다. 네트워크 또는 광고 차단 설정을 확인해 주세요.'));
    };
    document.head.appendChild(script);
  });
  return tossSdkPromise;
}

/**
 * 토스페이먼츠 공식 테스트 결제위젯을 화면에 렌더링한다.
 * 결제수단 선택 UI 와 약관 UI 를 모두 그려야 requestPayment 가 동작한다.
 */
export async function mountTossWidget({ customerKey, methodSelector, agreementSelector, amount }) {
  if (!isTestOnlyKey(TOSS_TEST_CLIENT_KEY)) {
    throw new Error('테스트 키가 아닙니다. 결제 위젯을 열지 않았습니다.');
  }
  const TossPayments = await loadTossSdk();
  const tossPayments = TossPayments(TOSS_TEST_CLIENT_KEY);
  const widgets = tossPayments.widgets({ customerKey });
  // 금액은 렌더링 전에 먼저 설정해야 한다 (토스 위젯 규칙).
  if (Number(amount) > 0) await widgets.setAmount({ currency: 'KRW', value: Number(amount) });
  await Promise.all([
    widgets.renderPaymentMethods({ selector: methodSelector, variantKey: 'DEFAULT' }),
    widgets.renderAgreement({ selector: agreementSelector, variantKey: 'AGREEMENT' }),
  ]);
  return widgets;
}

/** 결제 금액을 위젯에 고정한다. (결제 요청 전 반드시 호출) */
export async function setTossWidgetAmount(widgets, amount) {
  if (!widgets) return;
  await widgets.setAmount({ currency: 'KRW', value: Number(amount) });
}

/**
 * 토스 테스트 결제창을 호출한다.
 * 성공·실패 시 토스가 successUrl/failUrl 로 리다이렉트하며,
 * index.html 의 부트 스크립트가 `?paylab=…` 를 `#/hq/payment-lab?…` 로 옮긴다.
 */
export async function requestTossWidgetPayment(widgets, order) {
  if (!widgets) throw new Error('결제 위젯이 준비되지 않았습니다.');
  if (!order?.order_id) throw new Error('먼저 테스트 주문을 만들어 주세요.');
  if (!isTestOnlyKey(TOSS_TEST_CLIENT_KEY)) {
    throw new Error('테스트 키가 아닙니다. 결제창을 열지 않았습니다.');
  }
  await setTossWidgetAmount(widgets, order.amount);
  await widgets.requestPayment({
    orderId: order.order_id,
    orderName: `[테스트] ${order.plan_name} 월 구독`,
    customerName: '플레이온 본사 테스트',
    customerEmail: 'hq@playon.kr',
    successUrl: paymentLabReturnUrl('toss-success'),
    failUrl: paymentLabReturnUrl('toss-fail'),
  });
}

/* ── Stripe 서버 이중 검증 시뮬레이션 ─────────────────────── */

async function hmacSha256Hex(secret, payload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Stripe 웹훅 서명 형식: `t=<timestamp>,v1=<HMAC_SHA256(secret, "<t>.<payload>")>` */
export function stripeSignatureHeader({ timestamp, payload, secret }) {
  return hmacSha256Hex(secret, `${timestamp}.${payload}`).then((v1) => `t=${timestamp},v1=${v1}`);
}

async function verifyStripeSignature({ header, payload, secret, now }) {
  const parts = String(header || '').split(',').reduce((acc, part) => {
    const i = part.indexOf('=');
    if (i < 0) return acc;
    acc[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    return acc;
  }, {});
  const timestamp = Number(parts.t);
  const v1 = parts.v1;
  if (!timestamp || !v1) return { ok: false, code: 'SIGNATURE_MALFORMED' };
  if (now - timestamp > 300) return { ok: false, code: 'SIGNATURE_EXPIRED' };
  const expected = await hmacSha256Hex(secret, `${timestamp}.${payload}`);
  return expected === v1 ? { ok: true, code: 'SIGNATURE_VERIFIED' } : { ok: false, code: 'SIGNATURE_INVALID' };
}

/**
 * Stripe 테스트 결제의 서버 이중 검증 순서를 실제 로직(진짜 HMAC)·실데이터(주문 기록)로 실행한다.
 * Stripe API 호출은 하지 않는다(시크릿 키 미설정). 각 단계의 통과/차단이 "기대한 결과"와
 * 같은지까지 확인해 passed 를 계산한다.
 */
export async function runStripeSimulation({ plan, actor }) {
  const order = await createTestOrder({ plan, channel: 'stripe', actor });
  const intentId = `pi_test_${randomHex(8)}`;
  const eventId = `evt_test_${randomHex(8)}`;
  const webhookSecret = `whsec_test_${randomHex(8)}`;
  const idemKey = order.idempotency_key;

  const steps = [];
  const push = (name, outcome, expected, code, message) =>
    steps.push({ name, outcome, expected, ok: outcome === expected, code, message });

  // ① PaymentIntent 생성 (금액은 서버 요금제 표 기준)
  const intents = new Map();
  const createIntent = (key) => {
    if (intents.has(key)) return { created: false, id: intents.get(key) };
    intents.set(key, intentId);
    return { created: true, id: intentId };
  };
  const first = createIntent(idemKey);
  push(
    '① PaymentIntent 생성 (서버가 금액 재계산)',
    first.created ? 'pass' : 'fail',
    'pass',
    'INTENT_CREATED',
    `${order.plan_name} · ${fmtKRW(order.amount)} (${first.id})`
  );

  // ② 같은 멱등키로 재요청 → 기존 인텐트 재사용(새 결제 없음)
  const again = createIntent(idemKey);
  push(
    '② 같은 멱등키 재요청 (중복 결제 차단)',
    again.created ? 'fail' : 'pass',
    'pass',
    again.created ? 'UNEXPECTED_NEW_INTENT' : 'IDEMPOTENT_REUSE',
    again.created
      ? '중복 요청이 새 인텐트를 만들었습니다.'
      : `기존 인텐트 ${again.id} 를 그대로 돌려줬습니다. 이중 청구 없음.`
  );

  // ③ 웹훅 서명 검증 (정상 서명 통과 / 변조 서명 차단)
  const payload = JSON.stringify({ id: eventId, type: 'payment_intent.succeeded', data: { object: { id: intentId, amount: order.amount, currency: 'krw' } } });
  const now = Math.floor(Date.now() / 1000);
  const goodHeader = await stripeSignatureHeader({ timestamp: now, payload, secret: webhookSecret });
  const good = await verifyStripeSignature({ header: goodHeader, payload, secret: webhookSecret, now });
  push('③ 웹훅 서명 검증 (정상 서명)', good.ok ? 'pass' : 'fail', 'pass', good.code, 'Stripe-Signature HMAC-SHA256 검증');

  const badHeader = `t=${now},v1=${'0'.repeat(64)}`;
  const bad = await verifyStripeSignature({ header: badHeader, payload, secret: webhookSecret, now });
  push(
    '③-2 변조 서명 웹훅',
    bad.ok ? 'fail' : 'pass',
    'pass',
    bad.code,
    bad.ok ? '변조 서명이 통과했습니다.' : '서명이 맞지 않아 웹훅을 버렸습니다.'
  );

  // ④ 같은 웹훅 재수신 → 이벤트 id 로 중복 차단
  const processedEvents = new Set();
  const handleEvent = (id) => {
    if (processedEvents.has(id)) return false;
    processedEvents.add(id);
    return true;
  };
  const firstEvent = handleEvent(eventId);
  const secondEvent = handleEvent(eventId);
  push(
    '④ 웹훅 중복 수신 (한 번만 반영)',
    firstEvent && !secondEvent ? 'pass' : 'fail',
    'pass',
    firstEvent && !secondEvent ? 'EVENT_DEDUPED' : 'DUPLICATE_EVENT_ACCEPTED',
    firstEvent && !secondEvent ? `이벤트 ${eventId} 최초 1회 반영, 재수신 무시.` : '중복 이벤트가 다시 반영되었습니다.'
  );

  // ⑤ 금액 변조 웹훅 → 주문 금액과 다르면 지급 보류
  const tamperedAmount = Math.max(100, Math.floor(order.amount / 100));
  const tamperedPayload = JSON.stringify({ id: `evt_test_${randomHex(8)}`, type: 'payment_intent.succeeded', data: { object: { id: intentId, amount: tamperedAmount, currency: 'krw' } } });
  const tamperedHeader = await stripeSignatureHeader({ timestamp: now, payload: tamperedPayload, secret: webhookSecret });
  const tamperedSig = await verifyStripeSignature({ header: tamperedHeader, payload: tamperedPayload, secret: webhookSecret, now });
  const settled = tamperedSig.ok && tamperedAmount === Number(order.amount);
  push(
    '⑤ 금액 변조 웹훅 (지급 보류)',
    settled ? 'fail' : 'pass',
    'pass',
    settled ? 'SETTLED_WITH_WRONG_AMOUNT' : 'PAYOUT_HELD_REVIEW',
    settled
      ? '변조 금액으로 지급 처리되었습니다.'
      : `웹훅 금액 ${fmtKRW(tamperedAmount)} ≠ 주문 금액 ${fmtKRW(order.amount)} → 지급 보류(REVIEW).`
  );

  const passed = steps.every((s) => s.ok);
  await updateTestOrder(order, {
    status: passed ? 'stripe_simulation_passed' : 'stripe_simulation_check',
    payment_key: intentId,
  });
  await appendTestLog({
    channel: 'stripe',
    status: passed ? 'passed' : 'check',
    code: passed ? 'STRIPE_SIMULATION_PASSED' : 'STRIPE_SIMULATION_CHECK',
    message: passed
      ? 'Stripe 서버 이중 검증 구조 시뮬레이션 통과 (실결제 없음)'
      : 'Stripe 시뮬레이션 단계 중 확인이 필요한 항목이 있습니다.',
    amount: order.amount,
    plan_code: order.plan_code,
    plan_name: order.plan_name,
    order_id: order.order_id,
    idempotency_key: order.idempotency_key,
    actor_email: order.actor_email,
    detail: steps.map((s) => `${s.code}`).join(' | '),
  });
  return { order, steps, passed, intentId, eventId };
}

/* ── 표시 헬퍼 ────────────────────────────────────────────── */

export function fmtKRW(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return `${new Intl.NumberFormat('ko-KR').format(Math.round(n))}원`;
}

export function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
