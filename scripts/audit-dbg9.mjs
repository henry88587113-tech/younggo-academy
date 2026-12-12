import { chromium } from 'playwright';
const BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR' });
const page = await ctx.newPage();
await page.goto(BASE + '#/honeycomb?x=' + Date.now(), { waitUntil: 'domcontentloaded' });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const board = document.querySelector('[data-testid="hc-board"]');
  const cell = document.querySelector('[data-hc-label="A"][data-done="0"]') || document.querySelector('[data-hc-label]');
  const b = board.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  return {
    board: { w: Math.round(b.width), h: Math.round(b.height) },
    cell: { w: Math.round(c.width), h: Math.round(c.height), pct: +(c.width / b.width * 100).toFixed(1) },
    label: cell.getAttribute('data-hc-label'),
    cells: document.querySelectorAll('[data-hc-label]').length,
    blanks: [...board.querySelectorAll('span[aria-hidden="true"]')].length,
    asset: [...document.querySelectorAll('script[src]')].map((s) => s.src.split('/').pop())[0],
  };
});
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: '/workspace/battlelingo/captures/audit-playon/live-board-check.png' });
await browser.close();
