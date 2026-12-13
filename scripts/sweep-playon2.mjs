import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4184/younggo-academy/';
const routes = ['/intro', '/a/ACE-ENG', '/login', '/student/tutor', '/academy/ai-tutor'];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 160)));
await ctx.addInitScript(() => { try { window.localStorage.setItem('younggo_academy_demo_role_v1', 'owner'); } catch (e) {} });
for (const r of routes) {
  await page.goto(BASE + '#' + r, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4500);
  const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  console.log(`${r} → ${body.length}c · ${errs.length}err · ${body.slice(0, 110)}`);
}
await browser.close();
