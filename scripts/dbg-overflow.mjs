import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const DIST = '/workspace/younggo-academy/dist';
const PORT = 4888;
const BASE = `http://127.0.0.1:${PORT}/younggo-academy`;
const server = spawn('node', ['/workspace/younggo-academy/scripts/serve-ghpages.mjs', String(PORT), DIST], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => localStorage.setItem('younggo_academy_demo_role_v1', 'hq'));
const page = await ctx.newPage();
await page.goto(`${BASE}/#/hq/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const wide = await page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && r.width > 20) {
      out.push({
        tag: el.tagName,
        cls: (el.className || '').toString().slice(0, 90),
        right: Math.round(r.right),
        w: Math.round(r.width),
        text: (el.innerText || '').slice(0, 40).replace(/\n/g, ' '),
      });
    }
  });
  return { vw, out: out.slice(0, 12) };
});
console.log(JSON.stringify(wide, null, 1));
await browser.close();
server.kill('SIGKILL');
