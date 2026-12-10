/**
 * functions/paymentVerify.js — 결제 서버 검증 템플릿 (배포용 · 이 저장소에서는 실행되지 않음)
 * ============================================================================
 *
 * 왜 이 파일이 필요한가
 *  - GitHub Pages 정적 배포본(브라우저)에서는 결제 **승인(confirm)** 과 Stripe **웹훅 검증**을
 *    안전하게 할 수 없다. 시크릿 키가 브라우저 번들에 들어가면 그 순간 유출이기 때문이다.
 *  - 그래서 클라이언트(본사 결제 테스트실 `#/hq/payment-lab`)는
 *      결제창 호출 → 결과 리다이렉트 수신 → 금액 대조 → 멱등 검증(기록)
 *    까지만 수행하고, 실제 승인·정산은 이 파일을 Cloud Functions 로 배포해 처리한다.
 *
 * 이 파일은 **템플릿**이다. 지금 저장소에는 functions/package.json 이 없고 배포도 하지 않는다.
 *  - 배포 절차: functions/README.md 참고
 *  - 절대 금지: 시크릿 키를 코드·저장소·프론트엔드에 넣지 않는다. 환경변수/Secret Manager 만 사용.
 *
 * 환경변수
 *  - TOSS_SECRET_KEY            토스페이먼츠 시크릿 키 (테스트: test_sk_…)
 *  - STRIPE_SECRET_KEY          Stripe 시크릿 키 (테스트: sk_test_…)
 *  - STRIPE_WEBHOOK_SECRET      Stripe 웹훅 서명 시크릿 (whsec_…)
 *  - PAYMENT_LAB_HQ_EMAILS      본사 관리자 이메일 목록(쉼표 구분)
 *  - PAYMENT_LAB_ALLOW_LIVE     'true' 일 때만 라이브 키 사용 허용 (기본 false)
 *
 * 공통 안전 원칙
 *  1) 금액은 절대 클라이언트 값을 믿지 않는다. Firestore 주문 기록(hq_payment_test_orders)의
 *     값과 비교하고, Stripe 는 서버의 BillingPlan 표에서 다시 계산한다.
 *  2) 멱등키/이벤트 id 로 중복 청구·중복 지급을 막는다. (트랜잭션)
 *  3) 테스트 키만 쓴다. 라이브 키는 PAYMENT_LAB_ALLOW_LIVE=true 이고 별도 승인된 경우에만.
 *  4) 카드 데이터는 절대 저장·로깅하지 않는다. PG 응답에서 필요한 식별자만 남긴다.
 */
'use strict';

const functions = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('node:crypto');

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

const TOSS_SECRET_KEY = defineSecret('TOSS_SECRET_KEY');
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');

const ORDERS = 'hq_payment_test_orders';
const LOGS = 'hq_payment_test_logs';
const STRIPE_EVENTS = 'hq_payment_test_stripe_events';
const PLANS = 'BillingPlan';

const TOSS_CONFIRM_URL = 'https://api.tosspayments.com/v1/payments/confirm';
const STRIPE_API = 'https://api.stripe.com/v1';

/* ── 공통 ─────────────────────────────────────────────────── */

function hqEmails() {
  return String(process.env.PAYMENT_LAB_HQ_EMAILS || '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

/** Firebase ID 토큰 → 본사 관리자만 통과. 실패 시 null. */
async function requireHq(req, res) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    res.status(401).json({ ok: false, error: { code: 'NO_AUTH', message: '로그인이 필요합니다.' } });
    return null;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const email = String(decoded.email || '').toLowerCase();
    if (!email || !hqEmails().includes(email)) {
      res.status(403).json({ ok: false, error: { code: 'HQ_ONLY', message: '본사 관리자만 사용할 수 있습니다.' } });
      return null;
    }
    return decoded;
  } catch (e) {
    res.status(401).json({ ok: false, error: { code: 'BAD_TOKEN', message: '세션을 확인할 수 없습니다.' } });
    return null;
  }
}

/** 테스트/라이브 키 정책 — 라이브 키는 명시 허용 전까지 거부한다. */
function assertKeyPolicy(key, label) {
  const value = String(key || '');
  const livePattern = /^(sk_live_|live_|pk_live_|gsk_live_)/i;
  if (livePattern.test(value) && String(process.env.PAYMENT_LAB_ALLOW_LIVE) !== 'true') {
    throw new Error(`${label} 라이브 키는 허용되지 않았습니다 (PAYMENT_LAB_ALLOW_LIVE).`);
  }
  return value;
}

function basicAuth(secretKey) {
  return 'Basic ' + Buffer.from(`${secretKey}:`, 'utf8').toString('base64');
}

async function appendLog(entry) {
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
    created_date: new Date().toISOString(),
    ...entry,
  };
  try {
    await db.collection(LOGS).add(row);
  } catch (e) {
    /* 로그 실패가 결제 검증 결과를 바꾸지 않게 한다 */
  }
}

/* ── 토스페이먼츠 ─────────────────────────────────────────── */

/**
 * 결제창 결과의 amount 를 주문 기록과 대조한다. (승인 전 1차)
 * 브라우저(결제 테스트실)의 verifyRedirectAmount 와 같은 규칙이다.
 */
function verifyTossAmount(order, amount, paymentKey) {
  if (!order) return { ok: false, code: 'ORDER_NOT_FOUND' };
  if (!paymentKey) return { ok: false, code: 'NO_PAYMENT_KEY' };
  const expected = Number(order.amount);
  if (!Number.isFinite(expected) || expected <= 0) return { ok: false, code: 'INVALID_ORDER_AMOUNT' };
  if (Number(amount) !== expected) return { ok: false, code: 'AMOUNT_MISMATCH' };
  return { ok: true, code: 'AMOUNT_VERIFIED' };
}

/**
 * 멱등키 예약 — 같은 주문에 같은 멱등키는 한 번만 승인된다.
 * 트랜잭션으로 captured_idempotency_keys 를 확인·추가한다.
 */
async function reserveIdempotency(orderRef, idempotencyKey) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return { ok: false, code: 'ORDER_NOT_FOUND' };
    const used = snap.get('captured_idempotency_keys') || [];
    if (used.includes(idempotencyKey)) return { ok: false, code: 'DUPLICATE_IDEMPOTENCY_KEY' };
    tx.update(orderRef, {
      captured_idempotency_keys: [...used, idempotencyKey],
      status: 'confirming',
      confirm_started_at: new Date().toISOString(),
    });
    return { ok: true, code: 'IDEMPOTENCY_RESERVED' };
  });
}

/** POST /confirmToss  { orderId, paymentKey } */
async function confirmToss(req, res) {
  const user = await requireHq(req, res);
  if (!user) return;

  const { orderId, paymentKey } = req.body || {};
  if (!orderId || !paymentKey) {
    return res.status(400).json({ ok: false, error: { code: 'BAD_REQUEST', message: 'orderId/paymentKey 가 필요합니다.' } });
  }

  const snap = await db.collection(ORDERS).where('order_id', '==', String(orderId)).limit(1).get();
  if (snap.empty) {
    return res.status(404).json({ ok: false, error: { code: 'ORDER_NOT_FOUND', message: '주문 기록이 없습니다.' } });
  }
  const orderDoc = snap.docs[0];
  const order = orderDoc.data();

  // 1) 금액 재확인 (클라이언트 amount 무시 — 주문 기록 기준)
  const amountCheck = verifyTossAmount(order, order.amount, paymentKey);
  if (!amountCheck.ok) {
    await appendLog({ channel: 'toss', status: 'blocked', code: amountCheck.code, message: '승인 전 금액 대조 실패', order_id: orderId, amount: Number(order.amount) || 0 });
    return res.status(400).json({ ok: false, error: { code: amountCheck.code, message: '금액 대조에 실패했습니다.' } });
  }

  // 2) 멱등키 예약 (중복 승인 차단)
  const idemKey = String(req.body.idempotencyKey || order.idempotency_key || '');
  const reserved = await reserveIdempotency(orderDoc.ref, idemKey);
  if (!reserved.ok) {
    await appendLog({ channel: 'toss', status: 'blocked', code: reserved.code, message: '중복 승인 요청 차단', order_id: orderId, idempotency_key: idemKey });
    return res.status(409).json({ ok: false, error: { code: reserved.code, message: '중복 승인 요청입니다.' } });
  }

  // 3) PG 승인 API — 시크릿 키는 Secret Manager 에서만
  const secret = assertKeyPolicy(TOSS_SECRET_KEY.value(), 'TOSS_SECRET_KEY');
  let toss;
  try {
    const resp = await fetch(TOSS_CONFIRM_URL, {
      method: 'POST',
      headers: { Authorization: basicAuth(secret), 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentKey, orderId, amount: Number(order.amount) }),
    });
    toss = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      await orderDoc.ref.update({ status: 'confirm_failed' });
      await appendLog({ channel: 'toss', status: 'failed', code: toss.code || `HTTP_${resp.status}`, message: '토스 승인 실패', order_id: orderId, idempotency_key: idemKey });
      return res.status(502).json({ ok: false, error: { code: toss.code || 'TOSS_CONFIRM_FAILED', message: '결제 승인에 실패했습니다.' } });
    }
  } catch (e) {
    await orderDoc.ref.update({ status: 'confirm_error' });
    return res.status(502).json({ ok: false, error: { code: 'TOSS_NETWORK', message: '결제 승인 요청에 실패했습니다.' } });
  }

  // 4) 승인 응답 검증 — 금액·주문번호가 처음 요청과 같은지 다시 본다
  if (Number(toss.totalAmount) !== Number(order.amount) || String(toss.orderId) !== String(orderId)) {
    await orderDoc.ref.update({ status: 'confirm_mismatch' });
    await appendLog({ channel: 'toss', status: 'check', code: 'CONFIRM_MISMATCH', message: '승인 응답 금액/주문번호 불일치', order_id: orderId });
    return res.status(409).json({ ok: false, error: { code: 'CONFIRM_MISMATCH', message: '승인 응답을 신뢰할 수 없습니다.' } });
  }

  await orderDoc.ref.update({
    status: 'confirmed',
    payment_status: toss.status || 'DONE',
    payment_key: paymentKey,
    method: toss.method || '',
    approved_at: toss.approvedAt || new Date().toISOString(),
  });
  await appendLog({
    channel: 'toss',
    status: 'passed',
    code: 'TOSS_CONFIRMED',
    message: '결제 승인 완료',
    amount: Number(order.amount),
    order_id: orderId,
    idempotency_key: idemKey,
    actor_email: user.email || '',
  });
  return res.json({ ok: true, status: toss.status || 'DONE' });
}

/* ── Stripe ───────────────────────────────────────────────── */

/**
 * Stripe 웹훅 서명 검증 — Stripe 공식 방식과 동일.
 * 헤더: `t=<timestamp>,v1=<HMAC_SHA256(secret, "<t>.<rawBody>")>`
 */
function verifyStripeSignature({ rawBody, header, secret, toleranceSeconds = 300 }) {
  const parts = String(header || '')
    .split(',')
    .reduce((acc, part) => {
      const i = part.indexOf('=');
      if (i < 0) return acc;
      acc[part.slice(0, i).trim()] = part.slice(i + 1).trim();
      return acc;
    }, {});
  const timestamp = Number(parts.t);
  if (!timestamp || !parts.v1) return { ok: false, code: 'SIGNATURE_MALFORMED' };
  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > toleranceSeconds) {
    return { ok: false, code: 'SIGNATURE_EXPIRED' };
  }
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(parts.v1, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, code: 'SIGNATURE_INVALID' };
  }
  return { ok: true, code: 'SIGNATURE_VERIFIED' };
}

/** 서버의 요금제 표에서 금액을 다시 계산한다 (클라이언트 amount 무시). */
async function amountFromPlan(planCode) {
  const snap = await db.collection(PLANS).where('plan_code', '==', String(planCode)).limit(1).get();
  if (snap.empty) return { ok: false, code: 'PLAN_NOT_FOUND' };
  const plan = snap.docs[0].data();
  if (plan.status !== 'ACTIVE' || !(Number(plan.amount) > 0)) {
    return { ok: false, code: 'PLAN_INACTIVE' };
  }
  if ((plan.currency || 'KRW') !== 'KRW') return { ok: false, code: 'UNSUPPORTED_CURRENCY' };
  return { ok: true, amount: Number(plan.amount), plan_code: plan.plan_code, name: plan.name };
}

/** POST /createStripeIntent  { planCode, idempotencyKey } */
async function createStripeIntent(req, res) {
  const user = await requireHq(req, res);
  if (!user) return;

  const planCode = String((req.body || {}).planCode || '');
  const idempotencyKey = String((req.body || {}).idempotencyKey || crypto.randomUUID());
  if (!planCode) {
    return res.status(400).json({ ok: false, error: { code: 'BAD_REQUEST', message: 'planCode 가 필요합니다.' } });
  }

  const plan = await amountFromPlan(planCode);
  if (!plan.ok) {
    return res.status(400).json({ ok: false, error: { code: plan.code, message: '요금제를 확인할 수 없습니다.' } });
  }

  const orderId = `PLSTRIPE-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const orderRef = db.collection(ORDERS).doc(orderId);
  await orderRef.set({
    order_id: orderId,
    plan_code: plan.plan_code,
    plan_name: plan.name,
    amount: plan.amount,
    currency: 'KRW',
    channel: 'stripe',
    mode: 'test',
    status: 'intent_pending',
    idempotency_key: idempotencyKey,
    captured_idempotency_keys: [],
    actor_email: user.email || '',
    created_date: new Date().toISOString(),
  });

  const secret = assertKeyPolicy(STRIPE_SECRET_KEY.value(), 'STRIPE_SECRET_KEY');
  const body = new URLSearchParams({
    amount: String(plan.amount),
    currency: 'krw',
    'automatic_payment_methods[enabled]': 'true',
    'metadata[order_id]': orderId,
    'metadata[plan_code]': plan.plan_code,
  });

  const resp = await fetch(`${STRIPE_API}/payment_intents`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // 같은 키로 재요청하면 Stripe 가 기존 인텐트를 그대로 돌려준다 (중복 생성 차단)
      'Idempotency-Key': idempotencyKey,
    },
    body,
  });
  const intent = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return res.status(502).json({ ok: false, error: { code: intent.error?.code || 'STRIPE_INTENT_FAILED', message: '결제 생성에 실패했습니다.' } });
  }

  await orderRef.set(
    { status: 'intent_created', stripe_intent_id: intent.id, intent_created_at: new Date().toISOString() },
    { merge: true }
  );

  return res.json({ ok: true, orderId, clientSecret: intent.client_secret, amount: plan.amount });
}

/** POST /stripeWebhook — 서명 검증 → 이벤트 중복 차단 → 금액 재검증 → 지급 */
async function stripeWebhook(req, res) {
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
  const secret = assertKeyPolicy(STRIPE_WEBHOOK_SECRET.value(), 'STRIPE_WEBHOOK_SECRET');
  const sig = verifyStripeSignature({ rawBody, header: req.headers['stripe-signature'], secret });
  if (!sig.ok) {
    if (sig.code === 'SIGNATURE_INVALID') {
      await appendLog({ channel: 'stripe', status: 'blocked', code: sig.code, message: '위조 의심 웹훅 차단' });
    }
    return res.status(400).json({ ok: false, error: { code: sig.code, message: '서명 검증 실패' } });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (e) {
    return res.status(400).json({ ok: false, error: { code: 'BAD_JSON', message: '본문을 해석할 수 없습니다.' } });
  }

  const eventRef = db.collection(STRIPE_EVENTS).doc(String(event.id || ''));
  const fresh = await db.runTransaction(async (tx) => {
    const snap = await tx.get(eventRef);
    if (snap.exists) return false;
    tx.set(eventRef, { type: event.type, received_at: new Date().toISOString() });
    return true;
  });
  if (!fresh) {
    await appendLog({ channel: 'stripe', status: 'info', code: 'EVENT_DEDUPED', message: `중복 웹훅 무시 (${event.id})` });
    return res.json({ ok: true, received: true, deduped: true });
  }

  if (event.type !== 'payment_intent.succeeded') {
    return res.json({ ok: true, received: true, ignored: event.type });
  }

  const intent = event.data?.object || {};
  const orderId = intent.metadata?.order_id || '';
  const snap = await db.collection(ORDERS).where('order_id', '==', orderId).limit(1).get();
  if (snap.empty) {
    await appendLog({ channel: 'stripe', status: 'check', code: 'ORDER_NOT_FOUND', message: '웹훅 주문을 찾지 못했습니다.', order_id: orderId });
    return res.json({ ok: true, received: true, review: true });
  }
  const orderDoc = snap.docs[0];
  const order = orderDoc.data();

  // 금액·통화 재검증 — 다르면 지급하지 않고 REVIEW 로 남긴다
  if (Number(intent.amount) !== Number(order.amount) || String(intent.currency || '').toLowerCase() !== String(order.currency || 'KRW').toLowerCase()) {
    await orderDoc.ref.update({ status: 'REVIEW', review_reason: 'AMOUNT_OR_CURRENCY_MISMATCH' });
    await appendLog({ channel: 'stripe', status: 'blocked', code: 'AMOUNT_MISMATCH', message: `웹훅 금액 ${intent.amount} ≠ 주문 금액 ${order.amount} → 지급 보류(REVIEW)`, order_id: orderId, amount: Number(order.amount) });
    return res.json({ ok: true, received: true, review: true });
  }

  await orderDoc.ref.update({ status: 'paid', stripe_intent_id: intent.id, paid_at: new Date().toISOString() });
  await appendLog({ channel: 'stripe', status: 'passed', code: 'STRIPE_PAID', message: 'Stripe 결제 확인 · 지급 처리', amount: Number(order.amount), order_id: orderId, plan_code: order.plan_code, plan_name: order.plan_name });
  return res.json({ ok: true, received: true });
}

/* ── 라우터 ───────────────────────────────────────────────── */

const app = require('express')();

app.post('/confirmToss', confirmToss);
app.post('/createStripeIntent', createStripeIntent);
app.post('/stripeWebhook', stripeWebhook);

exports.paymentApi = functions.onRequest(
  { secrets: [TOSS_SECRET_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET], cors: false },
  app
);

// 검증용 내보내기 (단위 테스트에서 사용)
exports._internal = { verifyTossAmount, verifyStripeSignature, amountFromPlan };
