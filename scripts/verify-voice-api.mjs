/**
 * verify-voice-api.mjs — AI 아바타 성우 음성(younggo-voice-api) 연동 검증.
 *
 * 확인하는 것
 *   1) 🔈 소리 테스트 → GET https://younggo-voice-api.vercel.app/api/tts 가 200 audio/mpeg 로 응답
 *   2) 받은 MP3 가 공용 <audio> 에서 실제로 재생됨 (blob: src, duration>1s, currentTime 진행)
 *   3) 아바타 응답도 같은 성우 음성으로 재생됨
 *   4) 콘솔 에러 0건
 *   5) API 를 강제로 막았을 때 브라우저 내장 음성으로 자동 폴백(아바타가 먹통이 되지 않음)
 *   6) 통화 모드: 성우 음성 재생 중에는 마이크 인식이 멈추고, 오디오가 끝난 뒤 약 220ms 뒤에 다시 듣는다
 *
 * 실행
 *   node scripts/verify-voice-api.mjs              # 로컬 dist (빌드 결과)
 *   LIVE=1 node scripts/verify-voice-api.mjs       # 실제 GitHub Pages 라이브
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';

const { chromium } = pw;
const OUT = process.env.OUT || '/workspace/reports/playon-voice-api';
const LIVE = process.env.LIVE === '1';
const LIVE_URL = 'https://henry88587113-tech.github.io/younggo-academy/#/intro/tutor';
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
let BASE_URL = LIVE_URL;
if (!LIVE) {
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
  BASE_URL = `http://127.0.0.1:${server.address().port}/younggo-academy/#/intro/tutor`;
}
console.log('base:', BASE_URL);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAG = process.env.TAG || (LIVE ? 'live' : 'local');

const browser = await chromium.launch({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});

/* 페이지 안에서 오디오 재생·인식기 이벤트를 같은 시계(performance.now)로 기록한다.
 * 공용 Audio 엘리먼트는 DOM 에 붙지 않으므로 prototype 을 감싼다. */
const INSTRUMENT = () => {
  window.__mediaLog = [];
  window.__media = null;
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function patchedPlay(...args) {
    window.__media = this;
    if (!this.__hooked) {
      this.__hooked = true;
      this.addEventListener('playing', () => window.__mediaLog.push({ ev: 'playing', t: performance.now(), dur: this.duration || 0 }));
      this.addEventListener('ended', () => window.__mediaLog.push({ ev: 'ended', t: performance.now() }));
    }
    return origPlay.apply(this, args);
  };
  // 통화 모드 검증용 가짜 음성 인식기
  window.__recLog = [];
  class FakeRecognition {
    constructor() { window.__recLog.push({ ev: 'new', t: performance.now() }); }
    start() { window.__recLog.push({ ev: 'start', t: performance.now() }); this.running = true; }
    stop() { window.__recLog.push({ ev: 'stop', t: performance.now() }); this.running = false; setTimeout(() => this.onend?.(), 20); }
    abort() { window.__recLog.push({ ev: 'abort', t: performance.now() }); this.running = false; setTimeout(() => this.onend?.(), 20); }
    fire(text) {
      this.onresult?.({
        resultIndex: 0,
        results: Object.assign([{ 0: { transcript: text }, isFinal: true }], { isFinal: true }),
      });
    }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
  window.__fakeRecLast = null;
  const OrigCtor = FakeRecognition;
  window.SpeechRecognition = class extends OrigCtor {
    constructor() { super(); window.__fakeRecLast = this; }
  };
  window.webkitSpeechRecognition = window.SpeechRecognition;
};

async function newPage({ recordCalls = true, blockApi = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ['microphone'],
  });
  await context.addInitScript(INSTRUMENT);
  const page = await context.newPage();
  const state = { consoleErrors: [], calls: [] };
  page.on('console', (msg) => { if (msg.type() === 'error') state.consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => state.consoleErrors.push(`pageerror: ${err.message}`));
  if (recordCalls) {
    page.on('response', (res) => {
      const url = res.url();
      if (!url.includes('younggo-voice-api.vercel.app')) return;
      state.calls.push({ url, status: res.status(), type: res.headers()['content-type'] || '' });
    });
  }
  if (blockApi) await page.route('**/younggo-voice-api.vercel.app/**', (route) => route.abort());
  return { context, page, state };
}

/* ───────────── 1) 성우 음성 기본 동작 (소리 테스트 + 대화 응답) ───────────── */
const A = await newPage();
await A.page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
await A.page.waitForSelector('[data-testid="tutor-voice-test"]', { timeout: 40000 });
await sleep(1500);

const soundResp = A.page.waitForResponse((r) => r.url().includes('younggo-voice-api.vercel.app/api/tts'), { timeout: 25000 }).catch(() => null);
await A.page.click('[data-testid="tutor-voice-test"]');
const soundRes = await soundResp;
check('소리 테스트 → 성우 API 요청 발생', !!soundRes, soundRes ? soundRes.url().slice(0, 90) : 'no request');
check(
  '성우 API 응답 200 audio/mpeg',
  !!soundRes && soundRes.status() === 200 && /audio\/mpeg/.test(soundRes.headers()['content-type'] || ''),
  soundRes ? `${soundRes.status()} ${soundRes.headers()['content-type']}` : '',
);

await A.page.waitForFunction(
  () => window.__media && Number.isFinite(window.__media.duration) && window.__media.duration > 1 && window.__media.currentTime > 0.4,
  null,
  { timeout: 25000 },
).catch(() => {});
const playState = await A.page.evaluate(() => {
  const el = window.__media;
  return {
    src: el ? String(el.src || '').slice(0, 12) : '',
    t: el ? Number(el.currentTime.toFixed(2)) : -1,
    dur: el && Number.isFinite(el.duration) ? Number(el.duration.toFixed(2)) : null,
    paused: el ? el.paused : null,
  };
});
check(
  'MP3 실제 재생(blob · duration>1s · currentTime 진행)',
  playState.src.startsWith('blob:') && (playState.dur || 0) > 1 && playState.t > 0.2,
  JSON.stringify(playState),
);
const badgeA = await A.page.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((s) => /성우 음성|TTS 발음 지원|브라우저 음성/.test(s.textContent || ''));
  return el ? el.textContent.trim() : '';
});
check('음성 엔진 뱃지 = 성우 음성', /성우 음성/.test(badgeA), badgeA);
await A.page.screenshot({ path: path.join(OUT, `01-sound-test-${TAG}.png`) });

// 대화 응답
await A.page.waitForFunction(() => !window.__media || window.__media.paused, null, { timeout: 25000 }).catch(() => {});
const replyResp = A.page.waitForResponse((r) => r.url().includes('younggo-voice-api.vercel.app/api/tts'), { timeout: 30000 }).catch(() => null);
await A.page.fill('[data-testid="tutor-input"]', 'I goed to school yesterday and I eated lunch with my friend.');
await A.page.keyboard.press('Enter');
const replyRes = await replyResp;
check('아바타 응답 → 성우 API 요청 발생', !!replyRes, replyRes ? decodeURIComponent(replyRes.url()).slice(0, 110) : 'no request');
check(
  '아바타 응답도 200 audio/mpeg',
  !!replyRes && replyRes.status() === 200 && /audio\/mpeg/.test(replyRes.headers()['content-type'] || ''),
  replyRes ? `${replyRes.status()} ${replyRes.headers()['content-type']}` : '',
);
await A.page.waitForFunction(
  () => window.__media && window.__media.duration > 1 && window.__media.currentTime > 0.4,
  null,
  { timeout: 25000 },
).catch(() => {});
const playState2 = await A.page.evaluate(() => {
  const el = window.__media;
  return { src: el ? String(el.src || '').slice(0, 12) : '', t: el ? Number(el.currentTime.toFixed(2)) : -1, dur: el ? Number(el.duration.toFixed(2)) : null };
});
check('아바타 응답 음성 실제 재생', playState2.src.startsWith('blob:') && playState2.t > 0.2, JSON.stringify(playState2));
const bubbles = await A.page.evaluate(() => [...document.querySelectorAll('p')].filter((p) => /Ava/.test(p.textContent || '')).length);
check('아바타 답변 말풍선 표시', bubbles > 0, `${bubbles}개`);
await A.page.screenshot({ path: path.join(OUT, `02-tutor-reply-${TAG}.png`) });

// 중지: 재생 중에 '처음부터' → 오디오가 실제로 즉시 멈추는지
await A.page.click('[data-testid="tutor-voice-test"]');
await sleep(800);
const playingBeforeStop = await A.page.evaluate(() => !!window.__media && !window.__media.paused);
await A.page.getByRole('button', { name: /처음부터/ }).click();
await sleep(700);
const afterStop = await A.page.evaluate(() => ({
  paused: window.__media ? window.__media.paused : null,
  src: window.__media ? String(window.__media.src || '') : '',
}));
check(
  '재생 중지(처음부터) → 오디오 즉시 정지',
  playingBeforeStop && afterStop.paused === true && !afterStop.src.startsWith('blob:'),
  `playing=${playingBeforeStop} paused=${afterStop.paused} src=${afterStop.src.slice(0, 12)}`,
);
check('콘솔 에러 0건', A.state.consoleErrors.length === 0, A.state.consoleErrors.slice(0, 3).join(' | '));

/* ───────────── 2) 폴백: API 차단 → 브라우저 내장 음성 ───────────── */
const B = await newPage({ blockApi: true });
await B.page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
await B.page.waitForSelector('[data-testid="tutor-voice-test"]', { timeout: 40000 });
await sleep(1200);
await B.page.click('[data-testid="tutor-voice-test"]');
await sleep(9000);
const badgeB = await B.page.evaluate(() => {
  const el = [...document.querySelectorAll('span')].find((s) => /성우 음성|TTS 발음 지원|브라우저 음성/.test(s.textContent || ''));
  return el ? el.textContent.trim() : '';
});
check('API 차단 시 브라우저 음성 자동 폴백', /브라우저 음성/.test(badgeB), badgeB);
const fatalB = B.state.consoleErrors.filter((e) => !/net::ERR_FAILED|Failed to load resource/i.test(e));
check('폴백 후 치명 오류 0건', fatalB.length === 0, fatalB.slice(0, 2).join(' | '));
await B.page.screenshot({ path: path.join(OUT, `03-fallback-${TAG}.png`) });
await B.context.close();

/* ───────────── 3) 통화 모드: 재생 중 인식 정지 + 220ms 뒤 재개 ───────────── */
const C = await newPage();
await C.page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
await C.page.waitForSelector('[data-testid="tutor-call-start"]', { timeout: 40000 });
await sleep(1200);
await C.page.click('[data-testid="tutor-call-start"]');
// 인사 재생이 끝나고 자동으로 듣기 시작할 때까지
await C.page.waitForFunction(() => (window.__recLog || []).some((e) => e.ev === 'start'), null, { timeout: 30000 }).catch(() => {});
await sleep(400);
const callLog1 = await C.page.evaluate(() => ({ media: window.__mediaLog, rec: window.__recLog }));
if (!callLog1.rec.some((e) => e.ev === 'start')) {
  console.log('[debug] rec log:', JSON.stringify(callLog1.rec));
  console.log('[debug] media log:', JSON.stringify(callLog1.media));
  console.log('[debug] notice:', await C.page.evaluate(() => document.querySelector('[data-testid="tutor-call-panel"]')?.innerText.slice(0, 300)));
}
const firstStart = callLog1.rec.find((e) => e.ev === 'start');
const lastEndedBefore = [...callLog1.media].filter((e) => e.ev === 'ended' && (!firstStart || e.t <= firstStart.t)).pop();
const gap1 = firstStart && lastEndedBefore ? Math.round(firstStart.t - lastEndedBefore.t) : -1;
check(
  '통화 인사가 끝난 뒤 자동 듣기 시작',
  !!firstStart && !!lastEndedBefore,
  `ended→start ${gap1}ms`,
);
check('다시 듣기 간격 ≈220ms', gap1 >= 100 && gap1 <= 900, `${gap1}ms`);

// 학생이 한 마디 한 뒤 → 답변 재생 동안 인식이 멈춰 있는지
await C.page.evaluate(() => window.__fakeRecLast?.fire('I went to school yesterday'));
await C.page.waitForFunction(
  () => (window.__mediaLog || []).filter((e) => e.ev === 'playing').length >= 3,
  null,
  { timeout: 30000 },
).catch(() => {});
await sleep(1500);
const callLog2 = await C.page.evaluate(() => ({ media: window.__mediaLog, rec: window.__recLog, state: document.querySelector('[data-testid="ai-tutor-panel"]')?.dataset.callState }));
const playingWindows = [];
let openAt = null;
for (const e of callLog2.media) {
  if (e.ev === 'playing') openAt = e.t;
  if (e.ev === 'ended' && openAt !== null) { playingWindows.push([openAt, e.t]); openAt = null; }
}
const startsDuringPlayback = callLog2.rec.filter(
  (e) => e.ev === 'start' && playingWindows.some(([a, b]) => e.t > a + 30 && e.t < b - 30),
);
check('성우 음성 재생 중에는 마이크 인식 시작 없음', startsDuringPlayback.length === 0, `${startsDuringPlayback.length}건`);
const replyEnded = [...callLog2.media].filter((e) => e.ev === 'ended').pop();
const resumesAfterReply = callLog2.rec.filter((e) => e.ev === 'start' && replyEnded && e.t > replyEnded.t);
const gap2 = resumesAfterReply.length ? Math.round(resumesAfterReply[0].t - replyEnded.t) : -1;
check('답변 재생이 끝난 뒤 다시 듣기 시작', resumesAfterReply.length > 0, `ended→start ${gap2}ms`);
check('답변 후 재개 간격 ≈220ms', gap2 >= 100 && gap2 <= 1500, `${gap2}ms`);
check('통화 상태 정상(멈춤 아님)', callLog2.state !== 'idle', `state=${callLog2.state}`);

// 한국어 교정 팁 → 선희(ko-KR-SunHiNeural) 음성
const koResp = C.page.waitForResponse((r) => r.url().includes('younggo-voice-api') && r.url().includes('ko-KR-SunHiNeural'), { timeout: 30000 }).catch(() => null);
await C.page.evaluate(() => window.__fakeRecLast?.fire('I goed to school yesterday and I eated lunch'));
const koRes = await koResp;
check(
  '한국어 교정 팁 = 선희(ko-KR-SunHiNeural) 음성 200',
  !!koRes && koRes.status() === 200 && /audio\/mpeg/.test(koRes.headers()['content-type'] || ''),
  koRes ? decodeURIComponent(koRes.url()).slice(0, 100) : 'no ko request',
);
await sleep(1200);
await C.page.screenshot({ path: path.join(OUT, `04-call-mode-${TAG}.png`) });
check('통화 모드 콘솔 에러 0건', C.state.consoleErrors.length === 0, C.state.consoleErrors.slice(0, 3).join(' | '));

console.log('\n성우 API 요청 로그');
for (const c of A.state.calls) console.log(` ${c.status} ${c.type} ${decodeURIComponent(c.url).slice(0, 120)}`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
await browser.close();
if (server) server.close();
process.exit(failed.length ? 1 : 0);
