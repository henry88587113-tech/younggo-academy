/**
 * audit-new.mjs — 신규 기능(읽기 쉐도잉) + 새 로고 + 게스트 기본값 검증 (로컬/라이브 공용)
 * 사용: BASE=local node scripts/audit-new.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const OUT = '/workspace/battlelingo/captures/audit-playon';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (process.env.BASE === 'local') {
  const root = path.resolve('dist');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = urlPath.startsWith('/younggo-academy') ? urlPath.slice('/younggo-academy'.length) : null;
    if (rel === null) { res.writeHead(404); res.end('nf'); return; }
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
  await new Promise((r) => server.listen(4199, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4199/younggo-academy/';
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  // TTS/STT 계측: 실제 음성 대신 호출 여부와 종료 시점을 기록한다.
  window.__speaks = [];
  if (window.speechSynthesis) {
    const synth = window.speechSynthesis;
    const orig = synth.speak.bind(synth);
    synth.speak = (u) => {
      window.__speaks.push({ text: u.text, rate: u.rate });
      setTimeout(() => { try { u.onend && u.onend(new Event('end')); } catch (e) {} }, 260);
      try { orig(u); } catch (e) {}
    };

  }
  // 가짜 음성 인식 (마이크 채점 흐름 검증)
  class FakeRecognition {
    constructor() { this.lang = 'en-US'; }
    start() {
      const said = window.__fakeSpeech || '';
      setTimeout(() => {
        try {
          this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: said }], { isFinal: true })] });
          this.onend?.();
        } catch (e) {}
      }, 400);
    }
    stop() { try { this.onend?.(); } catch (e) {} }
    abort() {}
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
});
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('c:' + m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('p:' + e.message.slice(0, 160)));

// ---------- 1. 게스트 기본값: 공개 홈에서 본사 접근 차단 ----------
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.getByText('외우기 싫어하는 학생들').first().waitFor({ timeout: 60000 });
await page.waitForTimeout(2000);
const badgeText = await page.locator('button:has-text("LIVE DEMO"), button:has-text("DEMO")').first().innerText().catch(() => '');
check('공개 홈 렌더(새 로고 배포 후)', /PLAYON/.test(await page.title()));
await page.screenshot({ path: path.join(OUT, 'new-01-home.png'), fullPage: false });

// 데모 배지 → 역할 목록이 바로 열리지 않고 PIN 을 요구해야 한다
await page.locator('button:has-text("LIVE DEMO"), button:has-text("DEMO")').first().click();
await page.waitForTimeout(600);
const pinFormSeen = await page.getByTestId('hq-pin-input').count();
const roleListLeaked = await page.locator('text=본사 슈퍼관리자').count();
check('데모 배지: PIN 없이 역할 전환 차단', pinFormSeen > 0 && roleListLeaked === 0, `pinForm=${pinFormSeen} roleList=${roleListLeaked}`);
await page.screenshot({ path: path.join(OUT, 'new-02-demo-pin.png') });

// 잘못된 번호 → 거부
await page.getByTestId('hq-pin-input').fill('12345678');
await page.getByTestId('hq-pin-submit').click();
await page.waitForTimeout(1200);
const pinErr = await page.getByTestId('hq-pin-error').innerText().catch(() => '');
check('데모 배지: 잘못된 번호 거부', /올바르지/.test(pinErr), pinErr);

// 본사 PIN(HQ_PIN) → 역할 전환 열림 + 본사 세션
await page.getByTestId('hq-pin-input').fill((process.env.HQ_PIN || ''));
await page.getByTestId('hq-pin-submit').click();
await page.waitForTimeout(1500);
const roleList = await page.locator('text=학원 원장').count();
check('데모 배지: PIN 입력 후 역할 목록 열림', roleList > 0);

// 새 컨텍스트(새 방문자)는 본사 화면이 열리지 않아야 한다
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
const p2 = await ctx2.newPage();
await p2.goto(BASE + '#/hq/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
await p2.waitForTimeout(4000);
const blocked = await p2.getByText('본사 관리자 접속').count();
const hqDash = await p2.getByText('Dashboard').count();
check('새 방문자: #/hq/dashboard 차단(PIN 화면)', blocked > 0 && hqDash === 0, `pin=${blocked} dash=${hqDash}`);
await p2.screenshot({ path: path.join(OUT, 'new-03-guest-hq-blocked.png') });
await ctx2.close();

// ---------- 2. 새 로고 노출 ----------
const logoOk = await page.evaluate(async () => {
  const img = document.querySelector('img[src*="playon-logo"], img[src*="playon-mark"]');
  if (!img) return { ok: false };
  if (!img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; setTimeout(r, 3000); });
  return { ok: img.naturalWidth > 0, src: img.getAttribute('src'), w: img.naturalWidth };
});
check('새 로고 이미지 로드', logoOk.ok, `${logoOk.src} ${logoOk.w}px`);
const favicon = await page.evaluate(async () => {
  const link = document.querySelector('link[rel="icon"]');
  if (!link) return { ok: false };
  const img = new Image();
  img.src = link.href;
  await new Promise((r) => { img.onload = r; img.onerror = r; setTimeout(r, 3000); });
  return { ok: img.naturalWidth > 0, href: link.getAttribute('href'), w: img.naturalWidth };
});
check('파비콘 로드', favicon.ok, `${favicon.href} ${favicon.w}px`);
const mark = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('img')].map((i) => ({ src: i.currentSrc || i.src, w: i.naturalWidth }));
  return imgs.filter((i) => /playon/.test(i.src));
});
check('본사 헤더 로고가 새 마크 사용', mark.some((m) => /playon-(mark|logo)/.test(m.src) && m.w > 0), JSON.stringify(mark.slice(0, 3)));

// ---------- 3. 공개 읽기 쉐도잉(#/reading) ----------
await page.goto(BASE + '#/reading?academy=에이스%20영어학원&code=ACE-ENG', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.getByTestId('reading-player').waitFor({ timeout: 30000 });
await page.waitForTimeout(1200);
check('읽기 쉐도잉(공개) 화면 열림', await page.getByTestId('reading-stage').count() > 0);
const stageText = await page.getByTestId('reading-stage').innerText();
check('읽기 쉐도잉: 첫 문장 + 한국어 힌트', /Hi! Are you new here\?/.test(stageText) && /하이! 아 유 뉴 히어\?/.test(stageText), stageText.replace(/\s+/g, ' ').slice(0, 80));
await page.screenshot({ path: path.join(OUT, 'new-04-reading-public.png') });

// 문장 2(둘째 줄) 클릭 → 그 줄부터 재생
await page.locator('[data-line-index="1"]').click();
await page.waitForTimeout(900);
const speaks1 = await page.evaluate(() => window.__speaks.map((s) => s.text));
const hintNow = await page.getByTestId('reading-hint').innerText().catch(() => '');
check('읽기 쉐도잉: 문장 클릭 시 해당 줄부터 재생(TTS)', speaks1.some((t) => t.includes('My name is Emma')) && /예스, 아이 앰/.test(hintNow), JSON.stringify(speaks1.slice(-1)));

// 자동 재생: 일시정지 상태면 재생을 눌러 다음 줄로 넘어가는지
const label = await page.getByTestId('reading-play').getAttribute('aria-label');
if (label === '재생') await page.getByTestId('reading-play').click();
await page.waitForTimeout(4200);
const speaks2 = await page.evaluate(() => window.__speaks.map((s) => s.text));
check('읽기 쉐도잉: 자동 재생으로 다음 줄 진행', speaks2.length > speaks1.length && new Set(speaks2.slice(-3)).size > 1, JSON.stringify(speaks2.slice(-3)));

// 속도 0.75x
await page.getByTestId('reading-speed').getByText('0.75x').click();
await page.waitForTimeout(900);
const rates = await page.evaluate(() => window.__speaks.slice(-3).map((s) => s.rate));
check('읽기 쉐도잉: 0.75x 속도 반영', rates.includes(0.75), JSON.stringify(rates));
await page.getByTestId('reading-play').click();

// 힌트 OFF → 영어만
await page.getByTestId('reading-hint-toggle').click();
await page.waitForTimeout(500);
const hintGone = await page.getByTestId('reading-hint').count();
check('읽기 쉐도잉: 힌트 OFF 시 한국어 힌트 숨김', hintGone === 0);
await page.screenshot({ path: path.join(OUT, 'new-05-reading-hint-off.png') });
await page.getByTestId('reading-hint-toggle').click();

// 코스 변경(수능) + 지문 선택
await page.getByTestId('reading-course-수능').click();
await page.waitForTimeout(600);
await page.getByTestId('reading-piece-picker').click();
await page.waitForTimeout(400);
await page.getByText('Why Cities Need Trees').first().click();
await page.waitForTimeout(800);
const sunText = await page.getByTestId('reading-stage').innerText();
check('읽기 쉐도잉: 수능 코스 지문 전환', /Cities Need Trees|concrete/.test(sunText), sunText.replace(/\s+/g, ' ').slice(0, 90));

// 따라 말하기 채점 (가짜 인식기로 70% 이상 문장 발화)
await page.getByTestId('reading-course-초등').click();
await page.waitForTimeout(500);
await page.evaluate(() => { window.__fakeSpeech = 'Hi are you new here'; });
await page.getByTestId('reading-mic').click();
await page.waitForTimeout(1600);
const scoreText = await page.getByTestId('reading-score').innerText().catch(() => '');
check('읽기 쉐도잉: 따라 말하기 채점/피드백', /\d+점/.test(scoreText), scoreText.replace(/\s+/g, ' '));
await page.screenshot({ path: path.join(OUT, 'new-06-reading-score.png') });

// 모바일 화면
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', deviceScaleFactor: 2 });
const mp = await mob.newPage();
await mp.goto(BASE + '#/reading', { waitUntil: 'domcontentloaded', timeout: 60000 });
await mp.getByTestId('reading-player').waitFor({ timeout: 30000 });
await mp.waitForTimeout(1000);
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('읽기 쉐도잉(모바일 390px): 가로 넘침 없음', overflow <= 1, `overflow=${overflow}`);
await mp.screenshot({ path: path.join(OUT, 'new-07-reading-mobile.png'), fullPage: false });
await mob.close();

// ---------- 4. 학생 포털 읽기 메뉴 ----------
const studentCtx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR' });
await studentCtx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v2', 'student'); } catch (e) {}
});
const sp = await studentCtx.newPage();
await sp.goto(BASE + '#/student/reading', { waitUntil: 'domcontentloaded', timeout: 90000 });
await sp.getByTestId('reading-player').waitFor({ timeout: 45000 }).catch(() => {});
check('학생 포털: 읽기 쉐도잉 메뉴/화면', await sp.getByTestId('reading-player').count() > 0);
await sp.screenshot({ path: path.join(OUT, 'new-08-student-reading.png') });
await sp.goto(BASE + '#/student/home', { waitUntil: 'domcontentloaded' });
await sp.waitForTimeout(3500);
check('학생 홈: 읽기 쉐도잉 카드', await sp.getByTestId('student-reading-card').count() > 0);
await sp.screenshot({ path: path.join(OUT, 'new-09-student-home.png') });
await studentCtx.close();

// ---------- 5. 모범 가맹점 CTA ----------
const p3 = await ctx.newPage();
await p3.goto(BASE + '#/a/ACE-ENG', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p3.waitForTimeout(3500);
const cta = await p3.getByTestId('academy-reading-cta').count();
check('모범 가맹점: 읽기 쉐도잉 체험 버튼', cta > 0);
if (cta) {
  await p3.getByTestId('academy-reading-cta').first().click();
  await p3.getByTestId('reading-player').waitFor({ timeout: 30000 }).catch(() => {});
  check('모범 가맹점 CTA → 읽기 쉐도잉 열림', await p3.getByTestId('reading-player').count() > 0, p3.url().split('#')[1]);
  await p3.screenshot({ path: path.join(OUT, 'new-10-academy-reading.png') });
}

check('콘솔 오류 없음', errs.filter((e) => !/favicon|signUp|status of 400|402/.test(e)).length === 0, errs.slice(0, 3).join(' | '));

await browser.close();
if (server) await new Promise((r) => server.close(r));
fs.writeFileSync(path.join(OUT, 'new-report.json'), JSON.stringify({ base: BASE, results, errs }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
