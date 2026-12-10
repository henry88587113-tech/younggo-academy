/**
 * verify-v8-firebase-live.mjs — V8 실서버(Firebase Firestore) 연동 다기기 검증
 *
 * 서로 다른 브라우저 컨텍스트 2개(쿠키·저장소 완전 분리)로 확인한다.
 *   A(신청자·학부모)  : 공개 홈에서 가맹점 신청 → Firestore 저장
 *                       학부모 1초 결석 사유 응답(#/p/absence) → Firestore 저장
 *   B(본사·원장)      : 새 컨텍스트에서 '가맹신청 관리'를 열어 A가 넣은 신청이 보이는지 확인
 *                       → 승인 → 학원 코드 생성 확인
 *                       → A가 보낸 결석 사유가 B에서도 조회되는지 확인
 *   두 컨텍스트 모두 콘솔 에러 0 확인.
 *
 * 실행 (로컬 dist):  BASE=local node scripts/verify-v8-firebase-live.mjs
 * 실행 (라이브):      node scripts/verify-v8-firebase-live.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
fs.mkdirSync(OUT, { recursive: true });

let server = null;
let BASE_URL = LIVE;

if (LOCAL) {
  const root = path.resolve('dist');
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json',
  };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith('/younggo-academy')) {
      res.writeHead(404);
      res.end('nf');
      return;
    }
    let rel = urlPath.slice('/younggo-academy'.length);
    if (rel === '' || rel === '/') rel = '/index.html';
    const filePath = path.join(root, rel);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(root, '404.html')));
  });
  await new Promise((r) => server.listen(4198, '127.0.0.1', r));
  BASE_URL = 'http://127.0.0.1:4198/younggo-academy/';
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const tag = Date.now().toString().slice(-5);
const ACADEMY_NAME = `[실서버검증] 파이어베이스 학원 ${tag}`;
const OWNER_NAME = '검증 원장';
const OWNER_EMAIL = `verify${tag}@playon-verify.kr`;
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

const errors = { A: [], B: [] };

function watch(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.push(msg.text());
  });
  page.on('pageerror', (err) => bucket.push(`pageerror: ${err.message}`));
}

const browser = await chromium.launch();

/** 컨텍스트 완전 분리 = 시크릿 창 2개와 같은 조건 (저장소·쿠키 공유 없음) */
const ctxA = await browser.newContext({
  viewport: { width: 430, height: 932 },
  deviceScaleFactor: 2,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  isMobile: true,
  hasTouch: true,
});
const ctxB = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1.5,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});

const pageA = await ctxA.newPage();
const pageB = await ctxB.newPage();
watch(pageA, errors.A);
watch(pageB, errors.B);

try {
  /* ---------- A: 공개 홈 → 가맹점 신청 ---------- */
  await pageA.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await pageA.getByRole('button', { name: /가맹점 신청/ }).first().waitFor({ timeout: 60000 });
  // 첫 가동 시드는 수십 초 걸릴 수 있다.
  await pageA.waitForTimeout(3000);
  await pageA.getByRole('button', { name: /가맹점 신청/ }).first().click();
  await pageA.getByTestId('franchise-apply-dialog').waitFor({ timeout: 15000 });

  await pageA.locator('#fa_academy_name').fill(ACADEMY_NAME);
  await pageA.locator('#fa_owner_name').fill(OWNER_NAME);
  await pageA.locator('#fa_phone').fill('010-0000-7788');
  await pageA.locator('#fa_address').fill('서울특별시 강남구 테헤란로 123, 5층');
  await pageA.locator('#fa_email').fill(OWNER_EMAIL);
  await pageA.getByRole('button', { name: /가맹점 신청 접수|접수 중/ }).click();

  const receiptOk = await pageA
    .getByText('가맹점 신청이 접수되었습니다')
    .first()
    .waitFor({ timeout: 25000 })
    .then(() => true)
    .catch(() => false);
  check('A: 공개 홈 가맹점 신청 접수(실서버 저장)', receiptOk, ACADEMY_NAME);
  await pageA.screenshot({ path: path.join(OUT, 'v8-a-franchise-receipt.png'), fullPage: false });

  /* ---------- A: 학부모 1초 결석 사유 ---------- */
  const absenceUrl = `${BASE_URL}#/p/absence?code=ACE-ENG&student=stu_demo_jueun&date=${today}`;
  await pageA.goto(absenceUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const absenceLoaded = await pageA
    .getByText(/결석 사유/)
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check('A: 학부모 응답 페이지 열림(로그인 없이)', absenceLoaded, absenceUrl);

  await pageA.getByTestId('absence-reason-SICK').click();
  const savedOk = await pageA
    .getByTestId('absence-saved')
    .waitFor({ timeout: 25000 })
    .then(() => true)
    .catch(() => false);
  check('A: 결석 사유 저장(실서버)', savedOk, '아픔/병원');
  await pageA.screenshot({ path: path.join(OUT, 'v8-parent-absence-saved.png'), fullPage: true });

  /* ---------- B: 새 컨텍스트에서 본사 가맹신청 관리 ---------- */
  await pageB.goto(`${BASE_URL}#/hq/franchise-inquiries`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await pageB.getByText('가맹신청 관리').first().waitFor({ timeout: 45000 }).catch(() => {});
  await pageB.waitForTimeout(4000);
  // A가 보낸 신청이 새 브라우저에서 보이는지 (Firestore 실조회)
  const rowSeen = await pageB
    .getByText(ACADEMY_NAME)
    .first()
    .waitFor({ timeout: 45000 })
    .then(() => true)
    .catch(() => false);
  check('B: 다른 컨텍스트에서 A의 가맹 신청 조회', rowSeen, ACADEMY_NAME);
  await pageB.screenshot({ path: path.join(OUT, 'v8-firebase-live.png'), fullPage: false });

  /* ---------- B: 승인 → 학원 사이트 생성 ---------- */
  const card = pageB.locator('div').filter({ hasText: ACADEMY_NAME }).last();
  const approveBtn = pageB.getByTestId('approve-franchise').first();
  let code = '';
  if (rowSeen) {
    await approveBtn.click();
    const approved = await pageB
      .getByText(/학원 사이트 생성 완료|가맹 승인 안내|승인/)
      .filter({ hasText: /.+/ })
      .first()
      .waitFor({ timeout: 30000 })
      .then(() => true)
      .catch(() => false);
    await pageB.waitForTimeout(2500);
    const bodyText = await pageB.locator('body').innerText();
    const m = bodyText.match(/#\/a\/([a-z0-9-]+)/) || bodyText.match(/학원 주소\(코드\):\s*([A-Z0-9-]+)/);
    code = m ? m[1].toLowerCase() : '';
    check('B: 가맹 승인 → 학원 공개 주소 생성', approved && !!code, code ? `#/a/${code}` : 'code 미확인');
    await pageB.screenshot({ path: path.join(OUT, 'v8-b-approval.png'), fullPage: false });
  } else {
    check('B: 가맹 승인 → 학원 공개 주소 생성', false, '신청 행이 없어 승인 불가');
    void card;
  }

  /* ---------- B: 새로 승인된 학원 공개 사이트 열기 ---------- */
  if (code) {
    await pageB.goto(`${BASE_URL}#/a/${code}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const siteOk = await pageB
      .getByText(ACADEMY_NAME)
      .first()
      .waitFor({ timeout: 30000 })
      .then(() => true)
      .catch(() => false);
    check('B: 승인된 학원 공개 사이트(#/a/' + code + ') 열림', siteOk);
    await pageB.screenshot({ path: path.join(OUT, 'v8-new-academy-site.png'), fullPage: false });
  }

  /* ---------- B: A가 보낸 결석 사유가 다른 컨텍스트에서 조회되는지 ---------- */
  const pageB2 = await ctxB.newPage();
  watch(pageB2, errors.B);
  await pageB2.goto(absenceUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const echoed = await pageB2
    .getByText(/이미 사유를 보내 주셨어요|사유가 저장되어 있어요|아픔\/병원/)
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check('B: 새 컨텍스트에서 A의 결석 사유 조회(서버 저장 확인)', echoed);
  await pageB2.screenshot({ path: path.join(OUT, 'v8-b-absence-echo.png'), fullPage: true });

  /* ---------- 원장님(데모 역할 owner) 출석관리에서도 사유가 보이는지 ---------- */
  const ctxC = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1.5,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctxC.addInitScript(() => {
    try {
      window.localStorage.setItem('younggo_academy_demo_role_v1', 'owner');
    } catch (e) {
      /* noop */
    }
  });
  const pageC = await ctxC.newPage();
  watch(pageC, errors.B);
  await pageC.goto(`${BASE_URL}#/academy/attendance`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pageC.waitForTimeout(22000);
  const attText = await pageC.locator('body').innerText();
  check('원장님 콘솔: 출석관리 화면 열림(실서버 데이터)', /박주은|출석/.test(attText));
  check(
    '원장님 콘솔: 학부모가 보낸 결석 사유가 반영됨',
    /학부모 1초 결석 사유 응답|아픔/.test(attText),
    (attText.match(/학부모 1초 결석 사유 응답[^\n]*/) || [''])[0]
  );
  await pageC.screenshot({ path: path.join(OUT, 'v8-b-attendance.png'), fullPage: false });

  check('콘솔 에러 0 (컨텍스트 A)', errors.A.length === 0, errors.A.slice(0, 3).join(' | '));
  check('콘솔 에러 0 (컨텍스트 B)', errors.B.length === 0, errors.B.slice(0, 3).join(' | '));

  /* ---------- 실제 로그인(Firebase Auth) 경로 확인 ---------- */
  const ctxD = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  // 데모 세션을 로그아웃 상태로 두어야 /login 화면이 실제로 열린다.
  await ctxD.addInitScript(() => {
    try {
      window.localStorage.setItem('younggo_academy_demo_role_v1', 'guest');
    } catch (e) {
      /* noop */
    }
  });
  const pageD = await ctxD.newPage();
  watch(pageD, errors.B);
  await pageD.goto(`${BASE_URL}#/login`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await pageD.waitForTimeout(6000);
  const emailInput = pageD.locator('input[type="email"]').first();
  const pwInput = pageD.locator('input[type="password"]').first();
  const loginFormSeen = await emailInput
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check('실제 로그인 화면(이메일/비밀번호 + Google 버튼) 열림', loginFormSeen);
  let authErr = false;
  if (loginFormSeen) {
    await emailInput.fill(`nobody${tag}@playon-verify.kr`);
    await pwInput.fill('WrongPass!2345');
    await pageD.getByRole('button', { name: /Sign in|로그인|Log in/i }).first().click();
    authErr = await pageD
      .getByText(/비밀번호가 올바르지 않습니다|등록된 계정을 찾을 수 없습니다|이메일 또는 비밀번호/)
      .first()
      .waitFor({ timeout: 25000 })
      .then(() => true)
      .catch(() => false);
  }
  check('Firebase Auth 응답 — 잘못된 계정은 한국어 안내로 실패', authErr);
  await pageD.screenshot({ path: path.join(OUT, 'v8-login-auth.png'), fullPage: false });
} catch (error) {
  check('검증 스크립트 실행', false, error.message);
  try {
    await pageA.screenshot({ path: path.join(OUT, 'v8-error-a.png') });
    await pageB.screenshot({ path: path.join(OUT, 'v8-error-b.png') });
  } catch (e) {
    /* noop */
  }
}

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(
  path.join(OUT, 'v8-firebase-report.json'),
  JSON.stringify({ base: BASE_URL, academy_name: ACADEMY_NAME, results, errors }, null, 2)
);
console.log(`\n${results.length - failed.length}/${results.length} PASS · errors A=${errors.A.length} B=${errors.B.length}`);
process.exit(failed.length ? 1 : 0);
