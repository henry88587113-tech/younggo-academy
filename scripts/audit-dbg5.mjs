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
await new Promise((r) => server.listen(4197, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:4197/younggo-academy/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 950 }, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  window.__speaks = [];
  if (window.speechSynthesis) {
    const s = window.speechSynthesis;
    const orig = s.speak.bind(s);
    s.speak = (u) => { window.__speaks.push({ text: u.text, rate: u.rate }); try { orig(u); } catch (e) {} };
    s.getVoices = () => [{ name: 'Test English', lang: 'en-US', default: true }];
  }
});
const page = await ctx.newPage();
page.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 160)));
// 홈 → 해시 이동 → 읽기 (audit-new 와 동일 순서)
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.goto(BASE + '#/reading?academy=x', { waitUntil: 'domcontentloaded' });
await page.getByTestId('reading-player').waitFor({ timeout: 30000 });
await page.waitForTimeout(800);
const loc = page.getByText('Yes, I am. My name is Emma.').first();
console.log('count', await page.getByText('Yes, I am. My name is Emma.').count());
await loc.click();
await page.waitForTimeout(900);
console.log('speaks after line click', JSON.stringify(await page.evaluate(() => window.__speaks)));
console.log('play label', await page.getByTestId('reading-play').getAttribute('aria-label'));
await browser.close();
await new Promise((r) => server.close(r));
