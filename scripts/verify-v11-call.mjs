/**
 * verify-v11-call.mjs — 📞 실시간 음성 대화(통화) 모드 자동 검증.
 *
 * 헤드리스에는 실제 마이크가 없으므로, 페이지 로드 전에 Web Speech API 인식기를
 * "모의 STT"(정해진 문장을 차례로 내보내는 가짜 SpeechRecognition)로 바꿔 끼운다.
 *  → 앱 코드는 실제 브라우저와 100% 같은 경로(createRecognizer → onresult)를 탄다.
 *
 * 검사
 *  1) `📞 실시간 음성 대화 시작` 버튼 존재 → 클릭
 *  2) 선생님 인사(TTS) → 자동으로 마이크 ON (`선생님이 듣고 있어요` + 아바타 `듣는 중`)
 *  3) 모의 STT 문장이 자동 전송 → Gemini 답변 도착(GEMINI 배지) → 교정 카드
 *  4) 답변 TTS가 끝나면 사람 손 없이 다시 자동으로 마이크 ON (= 루프)
 *  5) 2턴째도 자동으로 이어짐
 *  6) `🔴 대화 종료` → 상태 idle, 인식기 중지, 이후 자동 턴 없음
 *  7) 데스크톱·모바일(390) 콘솔 에러 0 · 가로 오버플로 0
 *
 * 실행(로컬 dist):  BASE=local node scripts/verify-v11-call.mjs
 * 실행(라이브):     node scripts/verify-v11-call.mjs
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
    if (!urlPath.startsWith('/younggo-academy')) { res.writeHead(404); res.end('not found'); return; }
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

/** 모의 STT — 실제 SpeechRecognition 과 같은 이벤트 모양으로 결과를 보낸다. */
const MOCK_STT = `
(() => {
  window.__stt = { starts: 0, stops: 0, aborts: 0, queue: [], heard: [] };
  window.__stt.queue = [
    'I goed to school yesterday.',
    'I like play soccer with my friends.',
    'Yesterday I watch a movie with my family.'
  ];
  class MockRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this._timers = [];
    }
    start() {
      const s = window.__stt;
      s.starts += 1;
      if (s.starts > 40) return; // 무한 루프 방지
      const text = s.queue.shift() || 'I like English.';
      this._timers.push(setTimeout(() => {
        s.heard.push(text);
        const result = { 0: { transcript: text }, isFinal: true, length: 1 };
        this.onresult && this.onresult({ resultIndex: 0, results: [result] });
      }, 700));
    }
    stop() {
      const s = window.__stt;
      s.stops += 1;
      this._timers.forEach(clearTimeout);
      this._timers = [];
      setTimeout(() => { this.onend && this.onend({}); }, 30);
    }
    abort() {
      const s = window.__stt;
      s.aborts += 1;
      this._timers.forEach(clearTimeout);
      this._timers = [];
    }
  }
  Object.defineProperty(window, 'SpeechRecognition', { value: MockRecognition, configurable: true, writable: true });
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: MockRecognition, configurable: true, writable: true });
})();
`;

// 마이크 권한을 '통화 시작 때 1회' 확정하는 구조라, 헤드리스에서도 권한이 자동 허용되게 가짜 장치를 쓴다.

/** 검수 자체가 Firestore 에 이용기록(tutor_usage_logs)을 남기지 않게 막는다.
 *  Firestore 쓰기는 URL 이 아니라 Write/channel 본문의 문서 경로로 구분된다. */
async function blockUsageWrites(page) {
  await page.route('**/Write/channel**', (route) => {
    const body = route.request().postData() || '';
    return body.includes('tutor_usage_logs') ? route.abort() : route.continue();
  });
}

const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});

async function openPage({ width, height, isMobile = false }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    isMobile,
    hasTouch: isMobile,
  });
  await ctx.addInitScript(MOCK_STT);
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
  page.on('response', (r) => { if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url().slice(0, 110)}`); });
  return { ctx, page, errors, netErrors };
}

const callState = (page) => page.locator('[data-testid="ai-tutor-panel"]').getAttribute('data-call-state');
const stt = (page) => page.evaluate(() => window.__stt);
const bubbleCount = (page) => page.locator('[data-testid="tutor-thread"] p.text-\\[13px\\]').count();

async function waitForCallState(page, wanted, timeout = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const state = await callState(page);
    if (state === wanted) return true;
    await page.waitForTimeout(200);
  }
  return false;
}

/* ────────────── 1) 데스크톱 통화 모드 전체 루프 ────────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="tutor-avatar-human"]').waitFor({ timeout: 30000 });
  await page.locator('[data-testid="tutor-engine-status"]').getByText(/실시간 Gemini 연결됨/).waitFor({ timeout: 20000 }).catch(() => {});

  const startBtn = page.locator('[data-testid="tutor-call-start"]').first();
  check('데스크톱: 📞 실시간 음성 대화 시작 버튼', await startBtn.isVisible().catch(() => false));

  const t0 = Date.now();
  await startBtn.click();

  check('데스크톱: 통화 시작 직후 상태 speaking(선생님 인사)',
    await waitForCallState(page, 'speaking', 4000), await callState(page));

  const listeningOk = await waitForCallState(page, 'listening', 30000);
  check('데스크톱: 인사 TTS 끝난 뒤 자동으로 마이크 ON(듣는 중)', listeningOk, `+${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const callStateText = await page.locator('[data-testid="tutor-call-state"]').innerText().catch(() => '');
  check('데스크톱: 상태 배지 "선생님이 듣고 있어요"', /듣고 있어요/.test(callStateText), callStateText);
  const avatarStatus = await page.locator('[data-testid="tutor-avatar-status"]').innerText().catch(() => '');
  check('데스크톱: 아바타 배지 "듣는 중"', /듣는 중/.test(avatarStatus), avatarStatus);
  await page.screenshot({ path: path.join(OUT, 'v11-call-desktop-listening.png') });

  // 모의 STT → 자동 전송 → Gemini 답변
  const replied = await page.waitForFunction(
    () => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('GEMINI'),
    null,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  check('데스크톱: 말이 끝나자 자동 전송 → Gemini 답변 도착', replied);

  const s1 = await stt(page);
  check('데스크톱: 모의 발화가 실제로 인식됨', s1.heard.length >= 1, JSON.stringify(s1.heard));
  const thread1 = await page.locator('[data-testid="tutor-thread"]').innerText().catch(() => '');
  check('데스크톱: 인식된 문장이 대화에 남음', s1.heard[0] ? thread1.includes(s1.heard[0]) : false);
  check('데스크톱: 교정 카드 표시', (await page.locator('[data-testid="correction-card"]').count()) > 0);

  // 답변 TTS 종료 → 다시 자동으로 듣기
  const loopBack = await waitForCallState(page, 'listening', 45000);
  const s2 = await stt(page);
  check('데스크톱: 답변 뒤 자동으로 다시 마이크 ON(루프)', loopBack && s2.starts >= 2, `starts=${s2.starts}`);

  // 2턴째도 자동
  const bubbles0 = await bubbleCount(page);
  const secondTurn = await page.waitForFunction(
    (n) => document.querySelectorAll('[data-testid="tutor-thread"] p.text-\\[13px\\]').length >= n + 1,
    bubbles0,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  check('데스크톱: 2턴째도 손 안 대고 자동 진행', secondTurn, `starts=${(await stt(page)).starts}`);
  await page.screenshot({ path: path.join(OUT, 'v11-call-desktop-turns.png') });

  // 종료
  await page.locator('[data-testid="tutor-call-end"]').first().click();
  await page.waitForTimeout(1200);
  check('데스크톱: 🔴 대화 종료 후 상태 idle', (await callState(page)) === 'idle');
  const before = (await stt(page)).starts;
  const bubblesBefore = await bubbleCount(page);
  await page.waitForTimeout(6000);
  const after = await stt(page);
  check('데스크톱: 종료 뒤 자동 인식·전송 없음', after.starts === before && (await bubbleCount(page)) === bubblesBefore,
    `starts ${before}→${after.starts}, bubbles ${bubblesBefore}→${await bubbleCount(page)}`);
  check('데스크톱: 종료 후 시작 버튼 복귀', await page.locator('[data-testid="tutor-call-start"]').isVisible().catch(() => false));

  check('데스크톱: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 2).join(' | ')}` : ''}`);

  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check('데스크톱: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'v11-call-desktop.png') });
  await ctx.close();
}

/* ────────────── 2) 모바일 390 통화 모드 ────────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 390, height: 844, isMobile: true });
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);

  const startBox = await page.locator('[data-testid="tutor-call-start"]').boundingBox();
  check('모바일 390: 시작 버튼이 화면 폭 안', !!startBox && startBox.width <= 390, startBox ? `${Math.round(startBox.width)}px` : 'none');

  await page.locator('[data-testid="tutor-call-start"]').click();
  const listening = await waitForCallState(page, 'listening', 30000);
  check('모바일 390: 자동으로 마이크 ON', listening, await callState(page));
  const replied = await page.waitForFunction(
    () => (document.querySelector('[data-testid="tutor-thread"]')?.innerText || '').includes('GEMINI'),
    null,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  check('모바일 390: 자동 전송 → Gemini 답변', replied);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'v11-call-mobile.png') });
  await page.locator('[data-testid="tutor-call-panel"]').screenshot({ path: path.join(OUT, 'v11-call-mobile-panel.png') }).catch(() => {});

  await page.locator('[data-testid="tutor-call-end"]').click();
  await page.waitForTimeout(800);
  check('모바일 390: 대화 종료', (await callState(page)) === 'idle');

  const w = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check('모바일 390: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('모바일 390: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 2).join(' | ')}` : ''}`);
  await ctx.close();
}

/* ────────────── 3) 음성 인식 미지원 브라우저 안내 ────────────── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
  await ctx.addInitScript(() => {
    try {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
    } catch (e) { /* noop */ }
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
  });
  const page = await ctx.newPage();
  // 검수 자체가 Firestore 에 이용기록을 남기지 않게 막는다.
  await blockUsageWrites(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const text = await page.evaluate(() => document.body.innerText);
  check('STT 미지원: 안내 문구 표시', /음성 인식 미지원|음성 인식을 지원하지 않아요/.test(text), text.replace(/\n/g, ' ').slice(0, 80));
  await page.locator('[data-testid="tutor-call-start"]').click().catch(() => {});
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => document.body.innerText);
  check('STT 미지원: 시작 눌러도 친절한 한국어 안내', /음성 인식을 지원하지 않아요/.test(after) && (await page.locator('[data-testid="ai-tutor-panel"]').getAttribute('data-call-state')) === 'idle');
  check('STT 미지원: 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'v11-call-report.json'), JSON.stringify({ base: BASE_URL, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
if (failed.length) {
  for (const f of failed) console.log(`  FAIL ${f.name} — ${f.detail}`);
  process.exitCode = 1;
}
