/**
 * audit-honeycomb.mjs — 벌집 알파벳 1:1 대결 실제 클릭 검수 (로컬/라이브)
 * BASE=local node scripts/audit-honeycomb.mjs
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
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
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
  await new Promise((r) => server.listen(4198, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4198/younggo-academy/';
}

const browser = await chromium.launch();
const patchSpeech = () => {
  window.__speaks = [];
  if (window.speechSynthesis) {
    const s = window.speechSynthesis;
    const orig = s.speak.bind(s);
    s.speak = (u) => { window.__speaks.push(String(u.text)); try { orig(u); } catch (e) {} };
  }
};
const newCtx = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, locale: 'ko-KR', ...opts });
  await ctx.addInitScript(patchSpeech);
  return ctx;
};

const ctx = await newCtx();
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('c:' + m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('p:' + e.message.slice(0, 160)));

await page.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.waitForTimeout(800);
check('벌집 게임(공개) 화면 열림', await page.getByTestId('hc-mode-solo').count() > 0);
await page.screenshot({ path: path.join(OUT, 'hc-01-setup.png') });

// 혼자 연습 A~J
await page.getByTestId('hc-lesson-A-J').click();
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
const cellCount = await page.locator('[data-hc-label]').count();
check('판에 벌집 조각 배치', cellCount === 10, `cells=${cellCount}`);
await page.screenshot({ path: path.join(OUT, 'hc-02-board.png') });

// 일부러 틀린 칸(B) → 실수 카운트
await page.locator('[data-hc-label="B"][data-done="0"]').first().click();
await page.waitForTimeout(300);
const bodyAfterWrong = await page.locator('body').innerText();
check('틀린 칸: 진행 없이 실수 기록', /실수\s*1/.test(bodyAfterWrong), bodyAfterWrong.match(/실수[^\n]{0,20}/)?.[0] || '');

// A~J 순서대로
for (const ch of 'ABCDEFGHIJ') {
  const cell = page.locator(`[data-hc-label="${ch}"][data-done="0"]`).first();
  await cell.click();
  await page.waitForTimeout(160);
}
const speaks = await page.evaluate(() => window.__speaks);
check('칸을 누를 때마다 발음(TTS) 재생', ['A', 'B', 'C', 'J'].every((c) => speaks.includes(c)) && speaks.length >= 10, JSON.stringify(speaks.slice(0, 10)));
const resultSeen = await page.getByTestId('hc-result').waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
check('완주 후 결과(기록) 화면', resultSeen);
if (resultSeen) {
  const txt = await page.getByTestId('hc-result').innerText();
  check('결과: 시간·실수·정확도 표시', /\d{2}:\d{2}/.test(txt) && /실수\s*1/.test(txt) && /정확도/.test(txt), txt.replace(/\s+/g, ' ').slice(0, 80));
  await page.screenshot({ path: path.join(OUT, 'hc-03-result.png') });
}

// 단어 완성 — 결과 화면에서 모드 바꾸기
await page.getByTestId('honeycomb-game').getByRole('button', { name: /모드 바꾸기/ }).click();
await page.waitForTimeout(500);
await page.getByTestId('hc-lesson-word').click();
await page.getByText('사과').first().click().catch(() => {});
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(400);
check('단어 완성: 그림/뜻 표시', /사과/.test(await page.getByTestId('honeycomb-game').innerText()));
for (const ch of 'APPLE') {
  await page.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click();
  await page.waitForTimeout(180);
}
await page.waitForTimeout(900);
const speaks2 = await page.evaluate(() => window.__speaks);
check('단어 완성 시 단어 발음("APPLE")', speaks2.some((t) => /apple/i.test(t)), JSON.stringify(speaks2.slice(-3)));
await page.screenshot({ path: path.join(OUT, 'hc-04-word.png') });

// 한 폰 2인
await page.getByTestId('honeycomb-game').getByRole('button', { name: /모드 바꾸기/ }).click();
await page.waitForTimeout(400);
await page.getByTestId('hc-mode-duo').click();
await page.getByTestId('hc-lesson-A-J').click();
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
for (const ch of 'ABCDEFGHIJ') { await page.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click(); await page.waitForTimeout(120); }
await page.waitForTimeout(900);
const duoNext = await page.getByTestId('hc-duo-next').count();
check('한 폰 2인: 1P 완료 후 2P 차례 버튼', duoNext > 0);
if (duoNext) {
  await page.getByTestId('hc-duo-next').click();
  await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
  for (const ch of 'ABCDEFGHIJ') { await page.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click(); await page.waitForTimeout(160); }
  await page.waitForTimeout(900);
  const duoText = await page.getByTestId('hc-result').innerText();
  check('한 폰 2인: 승자 표시', /승리|무승부/.test(duoText), duoText.replace(/\s+/g, ' ').slice(-60));
  await page.screenshot({ path: path.join(OUT, 'hc-05-duo.png') });
}

// 모바일
const mob = await newCtx({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const mp = await mob.newPage();
await mp.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded', timeout: 60000 });
await mp.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await mp.waitForTimeout(600);
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('벌집(모바일 390px): 가로 넘침 없음', overflow <= 1, `overflow=${overflow}`);
await mp.getByTestId('hc-start').click();
await mp.getByTestId('hc-board').waitFor({ timeout: 10000 });
await mp.waitForTimeout(400);
const mobOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('벌집 판(모바일): 가로 넘침 없음', mobOverflow <= 1, `overflow=${mobOverflow}`);
await mp.screenshot({ path: path.join(OUT, 'hc-06-mobile.png') });
await mob.close();

// 온라인 1:1 (두 컨텍스트)
const hostCtx = await newCtx();
const host = await hostCtx.newPage();
await host.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded', timeout: 90000 });
await host.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await host.getByTestId('hc-name').fill('호스트');
await host.getByTestId('hc-mode-online').click();
await host.getByTestId('hc-lesson-A-J').click();
await host.getByTestId('hc-create-room').click();
const codeSeen = await host.getByTestId('hc-room-code').waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
const code = codeSeen ? (await host.getByTestId('hc-room-code').innerText()).trim() : '';
check('온라인: 방 코드 생성', codeSeen && code.length === 4, code);
await host.screenshot({ path: path.join(OUT, 'hc-07-room.png') });

let guestOk = false;
if (code) {
  const guestCtx = await newCtx();
  const guest = await guestCtx.newPage();
  await guest.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await guest.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
  await guest.getByTestId('hc-name').fill('친구');
  await guest.getByTestId('hc-mode-online').click();
  await guest.getByTestId('hc-join-code').fill(code);
  await guest.getByTestId('hc-join-room').click();
  guestOk = await guest.getByTestId('hc-lobby').waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  check('온라인: 친구가 코드로 입장', guestOk);
  if (guestOk) {
    // 호스트 화면에 친구 이름이 뜨고 시작 버튼이 열린다
    let started = false;
    for (let i = 0; i < 12; i += 1) {
      if (await host.getByTestId('hc-room-start').count()) { started = true; break; }
      await host.waitForTimeout(1000);
    }
    check('온라인: 호스트 화면에 친구 입장 반영', started);
    if (started) {
      await host.getByTestId('hc-room-start').click();
      await host.getByTestId('hc-board').waitFor({ timeout: 15000 });
      // 게스트도 자동 시작
      const guestStarted = await guest.getByTestId('hc-board').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
      check('온라인: 친구 화면도 같은 판으로 시작', guestStarted);
      // 호스트 먼저 완주
      for (const ch of 'ABCDEFGHIJ') { await host.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click(); await host.waitForTimeout(90); }
      await host.waitForTimeout(1200);
      // 게스트 완주 (조금 느리게)
      if (guestStarted) {
        for (const ch of 'ABCDEFGHIJ') { await guest.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click(); await guest.waitForTimeout(200); }
        await guest.waitForTimeout(1500);
      }
      await host.waitForTimeout(3500);
      const hostResult = await host.getByTestId('hc-online-result').innerText().catch(() => '');
      const guestResult = await guest.getByTestId('hc-online-result').innerText().catch(() => '');
      check('온라인: 두 사람 기록 비교/승자 표시', /승리|무승부/.test(hostResult) && /승리|무승부/.test(guestResult), hostResult.replace(/\s+/g, ' ').slice(0, 90));
      await host.screenshot({ path: path.join(OUT, 'hc-08-online-host.png') });
      await guest.screenshot({ path: path.join(OUT, 'hc-09-online-guest.png') });
    }
  }
  await guestCtx.close();
}
await hostCtx.close();

// 가맹점 CTA
const p3 = await ctx.newPage();
await p3.goto(BASE + '#/a/ACE-ENG', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p3.waitForTimeout(3500);
check('모범 가맹점: 벌집 대결 CTA', await p3.getByTestId('academy-honeycomb-cta').count() > 0);
if (await p3.getByTestId('academy-honeycomb-cta').count()) {
  await p3.getByTestId('academy-honeycomb-cta').first().click();
  await p3.getByTestId('honeycomb-game').waitFor({ timeout: 30000 }).catch(() => {});
  check('가맹점 CTA → 벌집 게임 열림', await p3.getByTestId('honeycomb-game').count() > 0, p3.url().split('#')[1]);
}
// 홈·소개서 홍보 노출
await p3.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
await p3.waitForTimeout(2500);
check('본사 홈: 새 기능 2종 배너', await p3.getByTestId('home-new-reading').count() > 0 && await p3.getByTestId('home-new-honeycomb').count() > 0);
await p3.getByTestId('home-new-honeycomb').scrollIntoViewIfNeeded().catch(() => {});
await p3.screenshot({ path: path.join(OUT, 'hc-10-home-promo.png'), fullPage: false });
await p3.goto(BASE + '#/intro', { waitUntil: 'domcontentloaded' });
await p3.waitForTimeout(2500);
check('소개서: 새 기능 홍보 노출', /읽기 쉐도잉/.test(await p3.locator('body').innerText()) && /벌집/.test(await p3.locator('body').innerText()));

check('콘솔 오류 없음', errs.filter((e) => !/favicon|signUp|status of 400|402/.test(e)).length === 0, errs.slice(0, 3).join(' | '));

await browser.close();
if (server) await new Promise((r) => server.close(r));
fs.writeFileSync(path.join(OUT, 'honeycomb-report.json'), JSON.stringify({ base: BASE, results, errs }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
