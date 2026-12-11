/** 최종 증빙 캡처 — 라이브 화면(충분히 기다린 뒤) */
import { chromium } from 'playwright';
const BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/audit-playon';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();

// 벌집: 시작 후 2초 (애니메이션 완료)
await page.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded' });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/final-01-honeycomb-setup.png` });
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${OUT}/final-02-honeycomb-board.png` });
for (const ch of 'ABC') { await page.locator(`[data-hc-label="${ch}"][data-done="0"]`).first().click(); await page.waitForTimeout(300); }
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/final-03-honeycomb-playing.png` });

// 단어 모드 판 (새로고침으로 초기 화면 복귀)
await page.reload({ waitUntil: 'domcontentloaded' });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.waitForTimeout(800);
await page.getByTestId('hc-lesson-word').click();
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${OUT}/final-04-honeycomb-word.png` });

// 읽기 쉐도잉
await page.goto(BASE + '#/reading', { waitUntil: 'domcontentloaded' });
await page.getByTestId('reading-player').waitFor({ timeout: 30000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/final-05-reading.png` });

// 본사 홈 (새 로고 + 새 기능 섹션)
await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${OUT}/final-06-home.png` });
const promo = page.getByTestId('home-new-reading');
if (await promo.count()) {
  await promo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/final-07-home-new-features.png` });
}

// 모바일 벌집/읽기
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR' });
const mp = await mob.newPage();
await mp.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded' });
await mp.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await mp.getByTestId('hc-start').click();
await mp.getByTestId('hc-board').waitFor({ timeout: 10000 });
await mp.waitForTimeout(2200);
await mp.screenshot({ path: `${OUT}/final-08-honeycomb-mobile.png` });
await mp.goto(BASE + '#/reading', { waitUntil: 'domcontentloaded' });
await mp.getByTestId('reading-player').waitFor({ timeout: 30000 });
await mp.waitForTimeout(1200);
await mp.screenshot({ path: `${OUT}/final-09-reading-mobile.png` });

// 로고 클로즈업 (헤더)
await page.goto(BASE + '#/intro', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const logo = page.locator('header a[aria-label="PLAYON 본사 홈"], header img').first();
await page.screenshot({ path: `${OUT}/final-10-intro-header.png`, clip: { x: 0, y: 0, width: 1280, height: 120 } });

await browser.close();
console.log('captured');
