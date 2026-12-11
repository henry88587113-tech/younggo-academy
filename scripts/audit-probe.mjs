import { chromium } from 'playwright';
const LIVE = 'https://henry88587113-tech.github.io/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
const t0 = Date.now();
await page.goto(LIVE, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(6000);
const t1 = Date.now();
const body = await page.locator('body').innerText();
const mode = await page.evaluate(async () => {
  try {
    const m = await import('/younggo-academy/assets/__none__');
    return 'x';
  } catch (e) { return 'na'; }
});
console.log(JSON.stringify({ load_ms: t1 - t0, bodyHead: body.slice(0, 400), errs, mode }, null, 2));
await page.screenshot({ path: '/workspace/battlelingo/captures/audit-playon/probe-home.png' });
await browser.close();
