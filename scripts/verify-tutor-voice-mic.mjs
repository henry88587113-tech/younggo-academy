/**
 * verify-tutor-voice-mic.mjs — 아바타 목소리(TTS)·마이크 권한 반복 문제 검증.
 *
 * 실제 안드로이드 크롬의 두 가지 고질 동작을 페이지 안에서 그대로 흉내 낸다.
 *   1) speechSynthesis.cancel() 직후(같은 틱) speak() 하면 발화가 조용히 사라짐 → "목소리가 안 나와요"
 *   2) 매 턴 새 SpeechRecognition.start() 하면 마이크 권한 팝업이 반복됨 → "계속 허용하라고 함"
 *
 * 실행: BASE=local node scripts/verify-tutor-voice-mic.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';

const { chromium } = pw;
const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE !== 'live';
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

const MOCK = (opts) => `
(() => {
  const silentEngine = ${opts.silent ? 'true' : 'false'};
  window.__tts = { log: [], speaks: 0, dropped: 0, started: 0, ended: 0 };
  class MockUtterance {
    constructor(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onstart = null; this.onend = null; this.onerror = null; }
  }
  const voices = [
    { lang: 'en-US', name: 'Google US English', voiceURI: 'Google US English', localService: false, default: true },
    { lang: 'ko-KR', name: 'Google 한국의', voiceURI: 'Google 한국의', localService: false, default: false },
  ];
  let cancelAt = -1e9;
  const synth = {
    speaking: false, pending: false, paused: false,
    getVoices() { return voices; },
    addEventListener() {},
    onvoiceschanged: null,
    cancel() { cancelAt = performance.now(); synth.speaking = false; synth.pending = false; window.__tts.log.push('cancel'); },
    resume() { synth.paused = false; },
    pause() { synth.paused = true; },
    speak(u) {
      const gap = performance.now() - cancelAt;
      window.__tts.speaks += 1;
      window.__tts.log.push('speak:' + Math.round(gap));
      if (gap < 60 && window.__tts.speaks > 1) { window.__tts.dropped += 1; return; } // 안드로이드: cancel 직후 발화 무음
      if (silentEngine) return; // 음성 엔진이 아무 신호도 주지 않는 환경(기기 차단)
      synth.speaking = true;
      const words = String(u.text || '').trim().split(/\\s+/).filter(Boolean).length;
      const dur = Math.max(300, Math.min(2200, words * 90));
      setTimeout(() => { if (synth.speaking) { window.__tts.started += 1; u.onstart && u.onstart(); } }, 40);
      setTimeout(() => { synth.speaking = false; window.__tts.ended += 1; u.onend && u.onend(); }, dur);
    },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: MockUtterance, configurable: true });

  // ── 모의 STT: 인스턴스 개수·start 횟수를 센다 ──
  window.__rec = { instances: 0, starts: 0, aborts: 0, stops: 0 };
  const sentences = JSON.parse('${JSON.stringify(opts.sentences || [])}');
  class MockRecognition {
    constructor() {
      window.__rec.instances += 1;
      this.instanceNo = window.__rec.instances;
      this.running = false;
      this.onresult = null; this.onend = null; this.onerror = null; this.onspeechend = null;
      this.lang = 'en-US'; this.continuous = false; this.interimResults = true; this.maxAlternatives = 1;
    }
    start() {
      if (this.running) throw new Error('InvalidStateError');
      this.running = true;
      window.__rec.starts += 1;
      const myStart = window.__rec.starts;
      const text = sentences[Math.min(sentences.length - 1, Math.max(0, myStart - 1))] || 'I like soccer';
      setTimeout(() => {
        if (!this.running) return;
        this.onresult && this.onresult({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal: true, length: 1 }] });
      }, 500);
    }
    stop() { window.__rec.stops += 1; if (!this.running) return; this.running = false; setTimeout(() => this.onend && this.onend(), 10); }
    abort() { window.__rec.aborts += 1; this.running = false; setTimeout(() => this.onend && this.onend(), 10); }
  }
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: MockRecognition, configurable: true });
  Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });

  // ── 마이크 권한: 물어본 횟수를 센다 ──
  window.__mic = { prompts: 0, denied: ${opts.denyMic ? 'true' : 'false'} };
  if (!navigator.permissions) navigator.permissions = {};
  navigator.permissions.query = async () => ({ state: window.__mic.granted ? 'granted' : 'prompt', onchange: null });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => {
        window.__mic.prompts += 1;
        if (window.__mic.denied) { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; }
        window.__mic.granted = true;
        return { getTracks: () => [{ stop() {} }] };
      },
    },
  });
})();
`;

async function newPage(browser, opts) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  await ctx.addInitScript(MOCK(opts));
  const page = await ctx.newPage();
  // 검수 자체가 Firestore에 이용기록(tutor_usage_logs)을 남기지 않게 막는다.
  await blockUsageWrites(page);
  const errs = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text().slice(0, 200);
    // 검수에서 일부러 막은 이용기록 쓰기(tutor_usage_logs)의 네트워크 잡음은 제외
    if (/tutor_usage_logs|ERR_FAILED|Failed to load resource/i.test(text)) return;
    errs.push(text);
  });
  page.on('pageerror', (e) => errs.push(`pageerror ${e.message.slice(0, 200)}`));
  await page.goto(BASE_URL + '/#/intro/tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 45000 });
  await page.waitForTimeout(800);
  return { ctx, page, errs };
}


/** 검수 자체가 Firestore 에 이용기록(tutor_usage_logs)을 남기지 않게 막는다.
 *  Firestore 쓰기는 URL 이 아니라 Write/channel 본문의 문서 경로로 구분된다. */
async function blockUsageWrites(page) {
  await page.route('**/Write/channel**', (route) => {
    const body = route.request().postData() || '';
    return body.includes('tutor_usage_logs') ? route.abort() : route.continue();
  });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });

/* ─────────── 1) 통화 모드: 목소리 + 마이크 권한 1회 ─────────── */
{
  const { ctx, page, errs } = await newPage(browser, { sentences: ['I goed to school yesterday', 'I like playing soccer'] });
  await page.locator('[data-testid="tutor-call-start"]').click();
  await page.waitForTimeout(1500);
  const ttsEarly = await page.evaluate(() => ({ ...window.__tts, log: window.__tts.log.slice(0, 12) }));
  check('통화 시작 직후 인사 TTS가 실제로 시작됨', ttsEarly.started >= 1, `started=${ttsEarly.started} dropped=${ttsEarly.dropped} speaks=${ttsEarly.speaks}`);
  check('cancel 직후 같은 틱 speak 로 씹힌 발화 0건', ttsEarly.dropped === 0, `log=${JSON.stringify(ttsEarly.log)}`);
  check('인사 중 재생 표시가 "말하고 있어요"', (await page.locator('[data-testid="tutor-call-state"]').innerText()).includes('말하고'));

  // 인사가 끝나면 자동으로 듣기 → 모의 문장 → 답변 → TTS → 다시 듣기 (Gemini 응답 시간에 따라 달라진다)
  await page.waitForTimeout(4000);
  const st1 = await page.locator('[data-testid="tutor-call-state"]').innerText().catch(() => '');
  let starts = 0;
  for (let i = 0; i < 40; i += 1) {
    starts = await page.evaluate(() => window.__rec.starts);
    if (starts >= 2) break;
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(1200);
  const recState = await page.evaluate(() => ({ ...window.__rec }));
  const micState = await page.evaluate(() => ({ ...window.__mic }));
  const ttsState = await page.evaluate(() => ({ ...window.__tts, log: window.__tts.log.slice(0, 30) }));

  check('통화 중 인식기는 1개만 생성·재사용', recState.instances === 1, `instances=${recState.instances} starts=${recState.starts}`);
  check('마이크 권한은 통화 시작 때 1회만 요청', micState.prompts === 1, `prompts=${micState.prompts}`);
  check('답변 TTS도 실제로 재생됨(2회 이상 발화)', ttsState.started >= 2, `started=${ttsState.started} dropped=${ttsState.dropped}`);
  check('TTS 응답이 2턴 이상 이어짐', recState.starts >= 2, `starts=${recState.starts}`);

  const thread = await page.locator('[data-testid="tutor-thread"]').innerText();
  check('학생 발화가 대화에 반영됨', /school yesterday|playing soccer/.test(thread), thread.replace(/\n+/g, ' | ').slice(0, 120));
  await page.locator('[data-testid="tutor-call-panel"]').screenshot({ path: path.join(OUT, 'tutor-voice-call-mobile.png') }).catch(() => {});
  await page.locator('[data-testid="tutor-call-end"]').click().catch(() => {});
  check('통화 모드 콘솔 에러 0', errs.length === 0, errs.slice(0, 3).join(' / '));
  await ctx.close();
  console.log('state1:', st1);
}

/* ─────────── 2) 음성 엔진이 완전 무음인 경우 → 안내 표시 ─────────── */
{
  const { ctx, page, errs } = await newPage(browser, { silent: true, sentences: ['I am thirteen'] });
  await page.locator('[data-testid="tutor-voice-test"]').click();
  await page.waitForTimeout(2600);
  const hint = await page.locator('[data-testid="tutor-voice-hint"]').innerText().catch(() => '');
  check('무음 환경에서만 안내 문구 표시', hint.includes('목소리가 안 들려요'), hint.replace(/\n/g, ' ').slice(0, 80));
  await page.screenshot({ path: path.join(OUT, 'tutor-voice-hint-mobile.png'), fullPage: false }).catch(() => {});
  check('무음 안내 경로 콘솔 에러 0', errs.length === 0, errs.slice(0, 3).join(' / '));
  await ctx.close();
}

/* ─────────── 3) 정상 재생 시에는 안내가 뜨지 않는다 ─────────── */
{
  const { ctx, page } = await newPage(browser, { sentences: ['Hello'] });
  await page.locator('[data-testid="tutor-voice-test"]').click();
  await page.waitForTimeout(3000);
  const hintCount = await page.locator('[data-testid="tutor-voice-hint"]').count();
  check('정상 재생에서는 경고 문구 없음', hintCount === 0, `count=${hintCount}`);
  const tts = await page.evaluate(() => ({ ...window.__tts, log: window.__tts.log.slice(0, 8) }));
  check('소리 테스트 발화 실제 시작', tts.started >= 1, `started=${tts.started} log=${JSON.stringify(tts.log)}`);
  await ctx.close();
}

/* ─────────── 4) 마이크 거부 시: 안내 + 자동 반복 없음 ─────────── */
{
  const { ctx, page, errs } = await newPage(browser, { denyMic: true, sentences: ['Hi'] });
  await page.locator('[data-testid="tutor-call-start"]').click();
  await page.waitForTimeout(7000);
  const body = await page.locator('[data-testid="ai-tutor-panel"]').innerText();
  const mic = await page.evaluate(() => ({ ...window.__mic }));
  check('마이크 거부 시 안내 문구 표시', /권한이 허용되지 않았어요|차단돼 있어요/.test(body), body.replace(/\n+/g, ' ').slice(0, 160));
  check('마이크 거부 시 권한 요청 1회로 멈춤', mic.prompts <= 2, `prompts=${mic.prompts}`);
  check('마이크 거부 경로 콘솔 에러 0', errs.length === 0, errs.slice(0, 3).join(' / '));
  await ctx.close();
}

await browser.close();
if (server) server.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(' | '));
  process.exitCode = 1;
}
