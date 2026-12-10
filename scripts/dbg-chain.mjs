import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const DIST = '/workspace/younggo-academy/dist';
const PORT = 4889;
const BASE = `http://127.0.0.1:${PORT}/younggo-academy`;
const server = spawn('node', ['/workspace/younggo-academy/scripts/serve-ghpages.mjs', String(PORT), DIST], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => localStorage.setItem('younggo_academy_demo_role_v1', 'hq'));
const page = await ctx.newPage();
await page.goto(`${BASE}/#/hq/dashboard`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const chain = await page.evaluate(() => {
  const out = [];
  let el = Array.from(document.querySelectorAll('div')).find((d) => (d.innerText||'').startsWith('최근 7일 학습 현황'));
  while (el && el !== document.documentElement) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el); out.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 80), x: Math.round(r.x), w: Math.round(r.width), pad: cs.padding, display: cs.display, gtc: cs.gridTemplateColumns });
    el = el.parentElement;
  }
  out.push({ body: document.body.getBoundingClientRect().width, scrollW: document.documentElement.scrollWidth });
  return out;
});
console.log(JSON.stringify(chain, null, 1));
await browser.close();
server.kill('SIGKILL');
