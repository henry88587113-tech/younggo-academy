import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('/workspace/younggo-academy/dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://l').pathname);
  let rel = p.startsWith('/younggo-academy') ? p.slice('/younggo-academy'.length) : null;
  if (rel === null) { res.writeHead(404); res.end(); return; }
  if (!rel || rel === '/') rel = '/index.html';
  const f = path.join(root, rel);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); return; }
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(path.join(root, '404.html')));
});
await new Promise((r) => server.listen(4195, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:4195/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 950 }, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  window.__speaks = [];
  if (window.speechSynthesis) {
    const s = window.speechSynthesis;
    const o = s.speak.bind(s);
    s.speak = (u) => { window.__speaks.push(String(u.text)); try { o(u); } catch (e) {} };
  }
});
const page = await ctx.newPage();
await page.goto(BASE + '#/reading', { waitUntil: 'domcontentloaded' });
await page.getByTestId('reading-player').waitFor({ timeout: 30000 });
await page.waitForTimeout(1500);
console.log('active before', await page.locator('[data-active="1"]').getAttribute('data-line-index'));
const box = await page.locator('[data-line-index="1"]').boundingBox();
console.log('box line1', box);
await page.locator('[data-line-index="1"]').click();
await page.waitForTimeout(600);
console.log('active after', await page.locator('[data-active="1"]').getAttribute('data-line-index'));
console.log('speaks', await page.evaluate(() => window.__speaks));
const boxes = await page.evaluate(() => [...document.querySelectorAll('[data-line-index]')].map((e) => ({ i: e.getAttribute('data-line-index'), y: Math.round(e.getBoundingClientRect().top), h: Math.round(e.getBoundingClientRect().height) })));
console.log('boxes', JSON.stringify(boxes));
await browser.close();
await new Promise((r) => server.close(r));
