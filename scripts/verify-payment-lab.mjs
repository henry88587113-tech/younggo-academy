/**
 * verify-payment-lab.mjs — 본사 전용 비공개 결제 테스트실 검증
 *
 * 확인 항목
 *  1) 비노출: 비로그인·원장·학생 세션에서 #/hq/payment-lab 직접 접근 차단,
 *     공개 홈/가맹점 홈/원장/학생 화면에 '결제 테스트실' 링크·버튼 없음
 *  2) 게이트: 본사(HQ) 데모·번호 세션은 접속 번호 재확인 후 진입
 *  3) 기능: 주문 생성 → 중복 결제 차단 → 금액 변조 차단 → Stripe 검증 시뮬레이션 → 테스트 로그
 *  4) 토스: 테스트 결제창 호출(금액 고정) + 성공/취소 리다이렉트 복귀 처리
 *  5) 콘솔 에러 0건
 *
 * 실행 (로컬 dist):  BASE=local node scripts/verify-payment-lab.mjs
 * 실행 (라이브):      node scripts/verify-payment-lab.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
const PORT = Number(process.env.PORT || 4201);
fs.mkdirSync(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const shot = (name) => path.join(OUT, `paylab-${name}-${stamp}.png`);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

let server = null;
let BASE_URL_ORIGIN = LIVE.replace(/\/$/, '');

if (LOCAL) {
  const root = path.resolve('dist');
  server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let rel = url.replace(/^\/younggo-academy\/?/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    let file = path.join(root, rel);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, '404.html');
    if (!fs.existsSync(file)) file = path.join(root, 'index.html');
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(PORT, r));
  BASE_URL_ORIGIN = `http://localhost:${PORT}`;
}
const BASE = LOCAL ? `${BASE_URL_ORIGIN}/younggo-academy/` : `${BASE_URL_ORIGIN}/`;
const results = [];
const errors = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch();

async function newPage(role, viewport = { width: 1440, height: 1100 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  if (role) {
    await page.addInitScript((r) => {
      try {
        localStorage.setItem('younggo_academy_demo_role_v2', r);
      } catch (e) {
        /* noop */
      }
    }, role);
  }
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));
  return { ctx, page, consoleErrors };
}

const waitApp = async (page) => {
  await page.waitForLoadState('domcontentloaded');
  await page
    .waitForFunction(() => !document.body.innerText.includes('실서버에 연결하는 중'), { timeout: 90000 })
    .catch(() => {});
  await page.waitForTimeout(2000);
};

try {
  /* ── 1) 비노출: 비로그인 ── */
  {
    const { ctx, page, consoleErrors } = await newPage('guest');
    await page.goto(`${BASE}#/hq/payment-lab`);
    await waitApp(page);
    const body = await page.locator('body').innerText();
    const blocked = /접근 권한이 없습니다|본사 관리자만|Welcome back|로그인/.test(body);
    const noLab = !/결제 테스트실/.test(body);
    check('비로그인 · #/hq/payment-lab 차단', blocked && noLab, /Welcome back/.test(body) ? '로그인 화면으로 이동' : blocked ? '권한 차단 화면' : body.slice(0, 80));
    await page.screenshot({ path: shot('guest-blocked') });

    await page.goto(`${BASE}#/`);
    await waitApp(page);
    const home = await page.locator('body').innerText();
    check('공개 홈 · 결제 테스트실 링크 없음', !home.includes('결제 테스트실'));

    await page.goto(`${BASE}#/a/ACE-ENG`);
    await waitApp(page);
    const site = await page.locator('body').innerText();
    check('가맹점 공개 홈 · 결제 테스트실 링크 없음', !site.includes('결제 테스트실'));
    errors.push(...consoleErrors.filter((e) => !/accounts:signUp|400|Failed to load resource/i.test(e)));
    await ctx.close();
  }

  /* ── 2) 비노출: 원장 / 학생 ── */
  for (const [role, label, route] of [
    ['owner', '원장', '#/academy/dashboard'],
    ['student', '학생', '#/student/home'],
  ]) {
    const { ctx, page, consoleErrors } = await newPage(role);
    await page.goto(`${BASE}${route}`);
    await waitApp(page);
    const body = await page.locator('body').innerText();
    check(`${label} 화면 · 결제 테스트실 메뉴 없음`, !body.includes('결제 테스트실'));
    await page.goto(`${BASE}#/hq/payment-lab`);
    await waitApp(page);
    const labBody = await page.locator('body').innerText();
    check(`${label} · #/hq/payment-lab 차단`, /접근 권한이 없습니다/.test(labBody) && !labBody.includes('Payment Lab'));
    if (role === 'owner') await page.screenshot({ path: shot('owner-blocked') });
    errors.push(...consoleErrors.filter((e) => !/accounts:signUp|400|Failed to load resource/i.test(e)));
    await ctx.close();
  }

  /* ── 3) 본사 세션: 잠금 → 진입 → 기능 ── */
  const { ctx, page, consoleErrors } = await newPage('hq');
  await page.goto(`${BASE}#/hq/payment-lab`);
  await waitApp(page);

  const lockVisible = await page.locator('[data-testid="payment-lab-pin"]').count();
  check('HQ 데모 세션 · 재확인 잠금 표시', lockVisible === 1);
  await page.screenshot({ path: shot('lock') });

  if (lockVisible) {
    await page.fill('[data-testid="payment-lab-pin"]', (process.env.HQ_PIN || ''));
    await page.click('[data-testid="payment-lab-pin-submit"]');
  }
  await page.waitForSelector('[data-testid="payment-lab"]', { timeout: 20000 });
  await page.waitForTimeout(1200);
  const badge = await page.locator('[data-testid="payment-lab-badge"]').innerText();
  check('진입 · 상태 배지 표시', badge.includes('본사 비공개 테스트 모드'), badge.replace(/\n/g, ' '));
  await page.screenshot({ path: shot('lab-top'), fullPage: false });

  // 주문 생성
  await page.click('[data-testid="payment-lab-create-order"]');
  await page.waitForTimeout(2000);
  const orderId = (await page.locator('[data-testid="payment-lab-order-id"]').innerText()).trim();
  check('테스트 주문 생성', /^PLPAY-/.test(orderId), orderId);

  // 중복 결제 차단
  await page.click('[data-testid="payment-lab-run-idem"]');
  await page.waitForSelector('[data-testid="payment-lab-idem-result"]', { timeout: 20000 });
  const idemText = await page.locator('[data-testid="payment-lab-idem-result"]').innerText();
  check('중복 결제 차단 테스트', idemText.includes('이중 청구가 차단되었습니다'), idemText.replace(/\n/g, ' | ').slice(0, 160));

  // 금액 변조 차단
  await page.click('[data-testid="payment-lab-run-tamper"]');
  await page.waitForSelector('[data-testid="payment-lab-tamper-result"]', { timeout: 20000 });
  const tamperText = await page.locator('[data-testid="payment-lab-tamper-result"]').innerText();
  check('금액 변조 차단 테스트', tamperText.includes('변조된 금액이 모두 차단되었습니다'), tamperText.replace(/\n/g, ' | ').slice(0, 160));

  // Stripe 검증 시뮬레이션
  await page.click('[data-testid="payment-lab-run-stripe"]');
  await page.waitForSelector('[data-testid="payment-lab-stripe-result"]', { timeout: 20000 });
  const stripeText = await page.locator('[data-testid="payment-lab-stripe-result"]').innerText();
  check('Stripe 서버 이중 검증 시뮬레이션', stripeText.includes('모든 단계 기대대로 동작'), stripeText.replace(/\n/g, ' | ').slice(0, 160));

  // 로그
  const logRows = await page.locator('[data-testid="payment-lab-logs"] tbody tr').count();
  check('테스트 로그 저장(hq_payment_test_logs)', logRows >= 3, `${logRows} rows`);
  await page.screenshot({ path: shot('lab-results'), fullPage: true });

  /* ── 4) 토스 테스트 결제창 호출 ── */
  await page.locator('[data-testid="payment-lab-toss-widget"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const widgetBanner = await (async () => {
    for (const f of page.frames()) {
      if (!f.url().includes('payment-methods')) continue;
      const t = await f.locator('body').innerText().catch(() => '');
      if (t) return t;
    }
    return '';
  })();
  check('토스 테스트 결제위젯 렌더링', /테스트 환경이에요/.test(widgetBanner), widgetBanner.replace(/\n/g, ' | ').slice(0, 110));
  await page.screenshot({ path: shot('toss-widget') });

  const isSheetUrl = (u) =>
    /toss\.im\/account-pay/.test(u) ||
    (/tosspayments\.com\/v2\/entry\/pay/.test(u) && !/payment-methods|agreement/.test(u));
  const tossFrameUrls = () => page.frames().map((f) => f.url()).filter(isSheetUrl);

  await page.click('[data-testid="payment-lab-open-toss"]');
  let tossOpened = false;
  let tossText = '';
  for (let i = 0; i < 30; i += 1) {
    await page.waitForTimeout(500);
    const urls = tossFrameUrls();
    if (urls.length) {
      tossOpened = true;
      break;
    }
  }
  if (tossOpened) {
    await page.waitForTimeout(4000);
    for (const f of page.frames()) {
      if (!isSheetUrl(f.url())) continue;
      tossText = await f.locator('body').innerText().catch(() => '');
      if (tossText) break;
    }
    await page.screenshot({ path: shot('toss-window') });
    check('토스페이먼츠 테스트 결제창 호출', true, tossFrameUrls()[0].slice(0, 80));
    check('결제창에 주문명·금액 전달', /플레이온|구독/.test(tossText), tossText.replace(/\n/g, ' | ').slice(0, 120));
    // 결제창 닫기 (Escape) — 이후 검증에 영향이 없게 한다
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
  } else {
    const tail = (await page.locator('body').innerText()).slice(-200).replace(/\n/g, ' | ');
    check('토스페이먼츠 테스트 결제창 호출', false, tail);
  }

  /* ── 5) 성공/취소 리다이렉트 복귀 처리 (같은 탭 · 잠금 해제 유지) ── */
  {
    // 취소(fail) 복귀
    await page.goto(`${BASE}?paylab=toss-fail&code=PAY_PROCESS_CANCELED&message=${encodeURIComponent('결제를 취소했습니다.')}&orderId=${orderId}`);
    await waitApp(page);
    const failBody = await page.locator('body').innerText();
    check('토스 취소 리다이렉트 → 테스트실 복귀', /완료되지 않았습니다/.test(failBody), page.url().slice(0, 110));

    // 금액 불일치 성공(success) 복귀 → 차단
    await page.goto(`${BASE}?paylab=toss-success&paymentKey=test_payment_key_demo&orderId=${orderId}&amount=100`);
    await waitApp(page);
    const mismatchBody = await page.locator('body').innerText();
    check('금액 불일치 성공 리다이렉트 차단', /AMOUNT_MISMATCH|금액/.test(mismatchBody), mismatchBody.replace(/\n/g, ' ').slice(0, 140));

    // 정상 금액 성공(success) 복귀 → 멱등 승인 검증 (승인 API 미호출)
    await page.goto(`${BASE}?paylab=toss-success&paymentKey=test_payment_key_demo&orderId=${orderId}&amount=99000`);
    await waitApp(page);
    const okBody = await page.locator('body').innerText();
    check('정상 금액 성공 리다이렉트 → 멱등 승인 검증', /CAPTURED_TEST|테스트 승인 기록/.test(okBody), okBody.replace(/\n/g, ' ').slice(0, 140));
    await page.screenshot({ path: shot('return-success') });
  }

  /* ── 6) 중복 결제 차단(같은 주문 재승인) — 서버 기록 기준 ── */
  {
    await page.goto(`${BASE}?paylab=toss-success&paymentKey=test_payment_key_demo&orderId=${orderId}&amount=99000`);
    await waitApp(page);
    const dupBody = await page.locator('body').innerText();
    check('같은 주문 재승인 차단(멱등)', /DUPLICATE_IDEMPOTENCY_KEY|중복 청구를 차단/.test(dupBody), dupBody.replace(/\n/g, ' ').slice(0, 140));
  }

  /* ── 7) 모바일(390px) 레이아웃 ── */
  {
    const m = await newPage('hq', { width: 390, height: 844 });
    await m.page.goto(`${BASE}#/hq/payment-lab`);
    await waitApp(m.page);
    if (await m.page.locator('[data-testid="payment-lab-pin"]').count()) {
      await m.page.fill('[data-testid="payment-lab-pin"]', (process.env.HQ_PIN || ''));
      await m.page.click('[data-testid="payment-lab-pin-submit"]');
    }
    await m.page.waitForSelector('[data-testid="payment-lab"]', { timeout: 25000 });
    await m.page.waitForTimeout(2500);
    const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('모바일 390px 가로 넘침 없음', overflow <= 1, `over by ${overflow}px`);
    await m.page.screenshot({ path: shot('lab-mobile'), fullPage: false });
    await m.ctx.close();
  }

  const relevant = consoleErrors.filter(
    (e) => !/accounts:signUp|400 \(Bad Request\)|Failed to load resource|requestStorageAccess|recaptcha/i.test(e)
  );
  check('콘솔 에러 0건', relevant.length === 0, relevant.slice(0, 3).join(' / '));
  errors.push(...relevant);
  await ctx.close();
} finally {
  await browser.close();
  if (server) server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} passed ===`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(' | '));
  process.exitCode = 1;
}
console.log(`captures: ${OUT}`);
