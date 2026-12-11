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
await new Promise((r) => server.listen(4193, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:4193/younggo-academy/';
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR' })).newPage();
await page.goto(BASE + '#/honeycomb', { waitUntil: 'domcontentloaded' });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: '/workspace/battlelingo/captures/audit-playon/spread-final-a.png' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.getByTestId('honeycomb-game').waitFor({ timeout: 30000 });
await page.getByTestId('hc-start').click();
await page.getByTestId('hc-board').waitFor({ timeout: 10000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: '/workspace/battlelingo/captures/audit-playon/spread-final-b.png' });
await browser.close();
await new Promise((r) => server.close(r));
console.log('ok');
