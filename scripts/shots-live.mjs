/** 라이브 대표 화면 캡처 — 신규 게임 10종 + 학생 포털 + 원장 게임관리 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy';
const OUT = '/workspace/tmp/shots-20261214';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

// 공개 체험 — 신규 10종
const codes = ['GAME-008', 'GAME-010', 'GAME-011', 'GAME-012', 'GAME-013', 'GAME-014', 'GAME-015', 'GAME-016', 'GAME-017', 'GAME-018'];
for (const code of codes) {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.locator(`[data-testid="public-demo-card-${code}"]`).waitFor({ timeout: 25000 }).catch(() => {});
  await page.locator(`[data-testid="public-demo-card-${code}"]`).click({ force: true }).catch(() => {});
  await page.locator('[data-testid="demo-start"]').waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-start"]').click({ force: true, timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  if (await page.locator('[data-testid="demo-start"]').count()) {
    await page.evaluate(() => document.querySelector('[data-testid="demo-start"]')?.click());
  }
  await page.locator('[data-testid="game-timer"], [data-testid="flip-cards"], [data-testid="speak-area"], [data-testid="order-cards"], [data-testid="context-translation"]').first().waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, `trial-${code}.png`) });
}

// 공개 홈 게임 섹션
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-testid="public-demo-section"]').waitFor({ timeout: 25000 }).catch(() => {});
await page.locator('[data-testid="public-demo-section"]').scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(800);
const section = page.locator('[data-testid="public-demo-section"]');
await section.screenshot({ path: path.join(OUT, 'public-demo-18.png') }).catch(() => {});

// 학생 포털
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v2', 'student'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.goto(`${BASE}/#/student/games`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
await page.screenshot({ path: path.join(OUT, 'student-games.png'), fullPage: true });

// 원장 게임관리
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v2', 'owner'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.goto(`${BASE}/#/academy/games`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);
await page.screenshot({ path: path.join(OUT, 'academy-games.png'), fullPage: true });
const body = await page.locator('body').innerText();
console.log('academy-games text length', body.length, /카드 뒤집기/.test(body), /시간 제한 퀴즈/.test(body), /따라 말하기/.test(body));

await browser.close();
console.log('done', fs.readdirSync(OUT).join(', '));
