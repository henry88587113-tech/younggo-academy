import { chromium } from 'playwright';
const BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { localStorage.setItem('younggo_academy_demo_role_v1', 'student'); } catch (e) {} });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => logs.push(m.type() + ':' + m.text().slice(0, 200)));
for (const [g, ans] of [['GAME-003', 'am'], ['GAME-009', null]]) {
  await page.goto(`${BASE}#/student/games/${g}?level=${encodeURIComponent('초등')}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /1\s*\/\s*10/.test(document.body.innerText), { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const mainCount = await page.locator('main button').count();
  console.log(g, 'main buttons', mainCount);
  if (ans) {
    const btn = page.getByRole('button', { name: ans, exact: true });
    console.log(g, 'exact count', await btn.count());
    if (await btn.count()) await btn.first().click();
  } else {
    // listening: click first option (Korean option list)
    const opts = await page.locator('main button').evaluateAll((els) => els.map((e) => e.innerText.trim()).filter(Boolean));
    console.log(g, 'opts', JSON.stringify(opts.slice(0, 10)));
    const target = page.locator('main button').filter({ hasText: /[가-힣]{4,}/ }).first();
    console.log(g, 'target count', await target.count());
    if (await target.count()) await target.click();
  }
  await page.waitForTimeout(3500);
  const txt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log(g, 'AFTER:', txt.slice(txt.indexOf('1 / 10'), txt.indexOf('1 / 10') + 400));
  console.log(g, 'logs', logs.filter((l) => /error|Error|실패/.test(l)).slice(0, 5));
  await page.screenshot({ path: `/workspace/battlelingo/captures/audit-playon/dbg2-${g}.png` });
}
await browser.close();
