/**
 * shots-phone-game.mjs — 폰 화면(390×844)에서 게임창·오답노트가 어떻게 보이는지 스크린샷
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/').replace(/\/?$/, '/');
const OUT = process.env.OUT || '/workspace/handoffs/🎨-플레이온-a-b-c-테마-기본-a-게임-ui-오답노트-사용법-구현/captures-live';
const PIN = process.env.HQ_PIN || '88587113';
const TAG = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
fs.mkdirSync(OUT, { recursive: true });
const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', isMobile: true, hasTouch: true, deviceScaleFactor: 2,
});
const page = await ctx.newPage();
page.setDefaultTimeout(45000);
page.on('dialog', (d) => d.accept().catch(() => {}));

async function switchRole(label, probe) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.goto(`${BASE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6500);
    const badge = page.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
    if (!(await badge.count())) return;
    await badge.click();
    await page.waitForTimeout(1000);
    const pin = page.getByTestId('hq-pin-input').last();
    if (await pin.count()) {
      await pin.fill(PIN);
      await page.getByTestId('hq-pin-submit').last().click();
      await page.waitForTimeout(2500);
    }
    const btn = page.locator('button').filter({ has: page.locator('div, span, p', { hasText: new RegExp(`^${label}$`) }) }).first();
    const fb = page.locator('button', { hasText: label }).first();
    if (await btn.count()) await btn.click();
    else if (await fb.count()) await fb.click();
    await page.waitForTimeout(4500);
    if (!probe) return;
    await page.goto(`${BASE}#${probe}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const t = await page.evaluate(() => document.body.innerText.slice(0, 200));
    if (!/권한이 아닙니다|잠금/.test(t)) return;
  }
}

try {
  await switchRole('학생', '/student/home');
  await page.goto(`${BASE}#/student/games/GAME-006`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const lv = page.locator('button', { hasText: /초등/ }).first();
  if (await lv.count()) { await lv.click(); await page.waitForTimeout(6000); }
  await page.waitForSelector('[data-testid="game-stage"]', { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `phone-game-A-${TAG}.png`) });

  // 폰 오답노트(오답이 있을 때만) — 없으면 빈 화면 캡처
  await page.goto(`${BASE}#/wrong-notebook`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(OUT, `phone-wrong-notebook-${TAG}.png`) });

  // B 테마로 바꿔 폰 게임창 다시
  await switchRole('학원 원장', '/academy/dashboard');
  await page.goto(`${BASE}#/academy/theme`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.getByTestId('theme-option-B').click();
  await page.getByTestId('theme-save-btn').click();
  await page.waitForTimeout(2500);
  await switchRole('학생', '/student/home');
  await page.goto(`${BASE}#/student/games/GAME-006`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const lv2 = page.locator('button', { hasText: /초등/ }).first();
  if (await lv2.count()) { await lv2.click(); await page.waitForTimeout(6000); }
  await page.waitForSelector('[data-testid="game-stage"]', { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `phone-game-B-${TAG}.png`) });

  // 테마 A 복구
  await switchRole('학원 원장', '/academy/dashboard');
  await page.goto(`${BASE}#/academy/theme`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.getByTestId('theme-option-A').click();
  await page.getByTestId('theme-save-btn').click();
  await page.waitForTimeout(2500);
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-game-theme'));
  console.log(`${theme === 'A' ? 'PASS' : 'FAIL'} · 폰 검증 후 테마 A 복구 (${theme})`);
} catch (e) {
  console.log('SCRIPT ERROR', e?.message || e);
} finally {
  await browser.close();
}
