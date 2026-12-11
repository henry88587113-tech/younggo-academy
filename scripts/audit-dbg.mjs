import { chromium } from 'playwright';
const BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { localStorage.setItem('younggo_academy_demo_role_v1', 'student'); } catch (e) {} });
const page = await ctx.newPage();
for (const g of ['GAME-003', 'GAME-009']) {
  await page.goto(`${BASE}#/student/games/${g}?level=${encodeURIComponent('초등')}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /1\s*\/\s*10/.test(document.body.innerText), { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].map((b) => ({
      t: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      aria: b.getAttribute('aria-label') || '',
      cls: b.className.slice(0, 60),
    }));
    return { url: location.hash, btns: btns.slice(0, 24) };
  });
  console.log(g, JSON.stringify(info, null, 1));
  await page.screenshot({ path: `/workspace/battlelingo/captures/audit-playon/dbg-${g}.png` });
}
await browser.close();
