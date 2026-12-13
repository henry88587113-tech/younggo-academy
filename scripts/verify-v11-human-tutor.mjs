/**
 * verify-v11-human-tutor.mjs — 사람 선생님 아바타 + 실시간 Gemini 티키타카 검증.
 *
 * 검사
 *  1) #/intro/tutor 화면에서 사람 선생님 사진 아바타가 실제로 로딩되는지(1024×1536)
 *  2) 엔진 상태가 "실시간 Gemini 연결됨 · gemini-3.5-flash-lite" 로 바뀌는지
 *  3) 영어 문장을 보내면 Gemini 답변(GEMINI 배지) + 한국어 교정 카드가 오는지
 *  4) 두 번째 턴(티키타카)까지 이어지는지
 *  5) 콘솔 에러 0 · 가로 오버플로 0 (데스크톱 1440×900 / 모바일 390×844)
 *  6) #/student/tutor 는 로그인 보호 화면(비로그인 시 /login)임을 확인
 *
 * 실행 (로컬 dist):  BASE=local node scripts/verify-v11-human-tutor.mjs
 * 실행 (라이브):     node scripts/verify-v11-human-tutor.mjs
 * 화면 캡처:         /workspace/battlelingo/captures/younggo-academy/v11-human-tutor-*.png
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

let server = null;
let BASE_URL = LIVE;
if (LOCAL) {
  const root = path.resolve('dist');
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith('/younggo-academy')) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    let file = path.join(root, urlPath.replace('/younggo-academy', '') || '/index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  BASE_URL = `http://127.0.0.1:${server.address().port}/younggo-academy/`;
}
console.log('base:', BASE_URL);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};


/** 검수 자체가 Firestore 에 이용기록(tutor_usage_logs)을 남기지 않게 막는다.
 *  Firestore 쓰기는 URL 이 아니라 Write/channel 본문의 문서 경로로 구분된다. */
async function blockUsageWrites(page) {
  await page.route('**/Write/channel**', (route) => {
    const body = route.request().postData() || '';
    return body.includes('tutor_usage_logs') ? route.abort() : route.continue();
  });
}

const browser = await chromium.launch();

async function openPage({ width, height, isMobile = false }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    isMobile,
    hasTouch: isMobile,
  });
  const page = await ctx.newPage();
  // 검수 자체가 Firestore 에 이용기록을 남기지 않게 막는다.
  await blockUsageWrites(page);
  const errors = [];
  const netErrors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text().slice(0, 240);
    // 검수에서 일부러 막은 이용기록 쓰기(tutor_usage_logs)의 abort 잡음만 제외한다.
    if (/ERR_FAILED/i.test(text)) return;
    if (/Failed to load resource/i.test(text)) netErrors.push(text);
    else errors.push(text);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 240)}`));
  page.on('response', (r) => {
    if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url().slice(0, 110)}`);
  });
  return { ctx, page, errors, netErrors };
}

const overflow = (page) =>
  page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

let replyOne = '';
let replyTwo = '';
const networkLog = [];

/* ───────────── 1) 데스크톱: 사람 아바타 + Gemini 2턴 ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });

  const avatar = page.locator('[data-testid="tutor-avatar-human"]').first();
  const avatarSeen = await avatar.waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
  check('데스크톱: 사람 선생님 아바타 무대 표시', avatarSeen);

  await page.waitForFunction(() => {
    const img = document.querySelector('[data-testid="tutor-avatar-human"] img');
    return !!img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 30000 }).catch(() => {});
  const imgInfo = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="tutor-avatar-human"] img');
    if (!img) return null;
    return { src: img.getAttribute('src'), nw: img.naturalWidth, nh: img.naturalHeight, complete: img.complete };
  });
  check('데스크톱: 아바타 사진 로딩(1024×1536)', !!imgInfo && imgInfo.complete && imgInfo.nw === 1024 && imgInfo.nh === 1536,
    imgInfo ? `${imgInfo.src} · ${imgInfo.nw}×${imgInfo.nh}` : 'img 없음');

  const status0 = await page.locator('[data-testid="tutor-avatar-status"]').first().innerText().catch(() => '');
  check('데스크톱: 아바타 상태 배지', /준비됨|말하는 중|듣는 중|생각 중/.test(status0), status0);

  const engineText = page.locator('[data-testid="tutor-engine-status"]').first();
  const geminiOn = await engineText
    .getByText(/실시간 Gemini 연결됨/)
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  const engineSnapshot = (await engineText.innerText().catch(() => '')).replace(/\n/g, ' | ');
  check('데스크톱: Gemini 엔진 연결 상태 표시', geminiOn, engineSnapshot.slice(0, 120));

  // ── 1턴: 문법 오류가 있는 문장
  const input = page.locator('[data-testid="tutor-input"]').first();
  await input.fill('I goed to school yesterday and I want learn English more.');
  await page.locator('[data-testid="tutor-send"]').first().click();

  // 말하는 중(립싱크) 상태는 답변이 도착한 직후 아주 짧게 지나가므로 그때를 포착한다.
  let speakingSeen = false;
  const waitBadge = page.waitForFunction(
    () => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('GEMINI'),
    null,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  for (let i = 0; i < 240 && !speakingSeen; i += 1) {
    const label = await page.locator('[data-testid="tutor-avatar-status"]').first().innerText().catch(() => '');
    if (label.includes('말하는 중')) speakingSeen = true;
    if (!speakingSeen) await page.waitForTimeout(250);
  }
  const replied = await waitBadge;
  check('데스크톱: 1턴 답변이 Gemini 응답', replied);

  await page.waitForTimeout(300);
  const threadText = await page.locator('[data-testid="tutor-thread"]').first().innerText().catch(() => '');
  const correctionText = await page.locator('[data-testid="correction-card"]').first().innerText().catch(() => '');
  const koreanWhy = /[가-힣]{4,}/.test(correctionText);
  const noticeText = await page.locator('[data-testid="tutor-engine-notice"]').first().innerText().catch(() => '');
  check('데스크톱: 1턴 답변 도착', threadText.includes('GEMINI') || !!noticeText, noticeText);
  check('데스크톱: 한국어 교정 카드', correctionText.length > 0 && koreanWhy, correctionText.replace(/\n/g, ' · ').slice(0, 170));

  const tutorBubbles = await page.locator('[data-testid="tutor-thread"] p.text-\\[13px\\]').allInnerTexts().catch(() => []);
  replyOne = tutorBubbles[tutorBubbles.length - 1] || '';
  check('데스크톱: 1턴 영어 답변 문장', replyOne.length > 10, replyOne.slice(0, 120));
  check('데스크톱: 1턴 답변이 영어 + 질문(티키타카)', /[a-zA-Z]{3,}/.test(replyOne) && /\?/.test(replyOne), replyOne.slice(0, 120));
  check('데스크톱: 말하는 중 상태·립싱크 동작', speakingSeen);
  await page.screenshot({ path: path.join(OUT, 'v11-human-tutor-speaking.png') });

  // ── 2턴: 티키타카
  await page.waitForTimeout(1200);
  await input.fill('Yes I like play soccer with my friends at the park.');
  const geminiBefore = (await page.locator('[data-testid="tutor-thread"]').first().innerText()).split('GEMINI').length - 1;
  const bubblesBefore = await page.locator('[data-testid="tutor-thread"] p.text-\\[13px\\]').count();
  await page.locator('[data-testid="tutor-send"]').first().click();
  // Google 쪽 503 이 겹치면 내장 엔진으로 폴백할 수 있으므로, 새 답변이 도착했는지로 확인하고
  // 어느 엔진이 답했는지는 따로 기록한다.
  const secondArrived = await page.waitForFunction(
    (n) => document.querySelectorAll('[data-testid="tutor-thread"] p.text-\\[13px\\]').length > n,
    bubblesBefore,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  const geminiAfter = (await page.locator('[data-testid="tutor-thread"]').first().innerText()).split('GEMINI').length - 1;
  check('데스크톱: 2턴 티키타카 이어짐', secondArrived, geminiAfter > geminiBefore ? '2턴도 Gemini' : '2턴은 내장 엔진 폴백(Google 과부하)');
  const bubbles2 = await page.locator('[data-testid="tutor-thread"] p.text-\\[13px\\]').allInnerTexts().catch(() => []);
  replyTwo = bubbles2[bubbles2.length - 1] || '';
  check('데스크톱: 2턴 답변이 1턴과 다름', !!replyTwo && replyTwo !== replyOne, replyTwo.slice(0, 120));
  check('데스크톱: 2턴 답변에 질문 포함(티키타카)', /\?/.test(replyTwo), replyTwo.slice(-90));

  // 키 설정 모달 — 마스킹 확인
  await page.locator('[data-testid="tutor-open-key"]').first().click();
  await page.waitForTimeout(500);
  const modalText = await page.locator('[role="dialog"]').first().innerText().catch(() => '');
  check('데스크톱: 키 설정 모달 열림', modalText.includes('Gemini API 키'), modalText.split('\n')[0]);
  check('데스크톱: 키는 마스킹 표시(원문 노출 없음)', /••••/.test(modalText) && !/AIza[0-9A-Za-z_-]{20,}/.test(modalText));
  check('데스크톱: 모델 표기 gemini-3.5-flash-lite', modalText.includes('gemini-3.5-flash-lite'));
  await page.screenshot({ path: path.join(OUT, 'v11-human-tutor-key-modal.png') });
  await page.keyboard.press('Escape').catch(() => {});

  const w = await overflow(page);
  check('데스크톱: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  networkLog.push(...netErrors);
  check('데스크톱: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 3).join(' | ')}` : ''}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'v11-human-tutor-desktop.png') });
  await page.locator('[data-testid="tutor-avatar-human"]').first()
    .screenshot({ path: path.join(OUT, 'v11-human-tutor-avatar.png') })
    .catch(() => {});
  await ctx.close();
}

/* ───────────── 2) 모바일 390 ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 390, height: 844, isMobile: true });
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="tutor-avatar-human"]').first().waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);

  const imgOk = await page.evaluate(() => {
    const img = document.querySelector('[data-testid="tutor-avatar-human"] img');
    return !!img && img.complete && img.naturalWidth > 0;
  });
  check('모바일 390: 아바타 사진 로딩', imgOk);

  const engineText = await page.locator('[data-testid="tutor-engine-status"]').first().innerText().catch(() => '');
  check('모바일 390: Gemini 연결 상태', /실시간 Gemini 연결됨/.test(engineText), engineText.replace(/\n/g, ' | ').slice(0, 100));

  const input = page.locator('[data-testid="tutor-input"]').first();
  const visible = await input.isVisible().catch(() => false);
  check('모바일 390: 입력창 보임', visible);
  if (visible) {
    await input.fill('I am go to the cafe yesterday.');
    await page.locator('[data-testid="tutor-send"]').first().click();
    const ok = await page.waitForFunction(
      () => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('GEMINI'),
      null,
      { timeout: 90000 }
    ).then(() => true).catch(() => false);
    check('모바일 390: 튜터 답변 도착(Gemini)', ok);
  }

  const w = await overflow(page);
  check('모바일 390: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  networkLog.push(...netErrors);
  check('모바일 390: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 3).join(' | ')}` : ''}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'v11-human-tutor-mobile.png') });
  await page.locator('[data-testid="tutor-avatar-human"]').first()
    .screenshot({ path: path.join(OUT, 'v11-human-tutor-mobile-avatar.png') })
    .catch(() => {});
  await page.screenshot({ path: path.join(OUT, 'v11-human-tutor-mobile-full.png'), fullPage: true });
  await ctx.close();
}

/* ───────────── 3) 학생 포털 경로(로그인 보호) ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 1280, height: 900 });
  await page.goto(`${BASE_URL}#/student/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(5000);
  const url = page.url();
  const bodyText = await page.evaluate(() => document.body.innerText).catch(() => '');
  const panelVisible = await page.locator('[data-testid="ai-tutor-panel"]').first().isVisible().catch(() => false);
  const protectedOk = !panelVisible && (url.includes('#/login') || /로그인|로그인이 필요/.test(bodyText) || bodyText.trim().length < 120);
  check('학생 튜터 #/student/tutor — 비로그인 시 로그인 보호', protectedOk, `${url.split('#')[1] || url} · ${bodyText.replace(/\n/g, ' ').slice(0, 60)}`);
  check('학생 튜터 경로 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(
  path.join(OUT, 'v11-human-tutor-report.json'),
  JSON.stringify({ base: BASE_URL, results, replyOne, replyTwo, net_errors: networkLog }, null, 2)
);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
if (failed.length) {
  for (const f of failed) console.log(`  FAIL ${f.name} — ${f.detail}`);
  process.exitCode = 1;
}
