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
await new Promise((r) => server.listen(4196, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:4196/younggo-academy/';
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 950 }, locale: 'ko-KR' })).newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
for (const route of ['#/intro', '#/', '#/a/ACE-ENG']) {
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const t = await page.locator('body').innerText();
  console.log(route, 'len', t.length, '| 벌집:', t.includes('벌집'), '| 쉐도잉:', t.includes('쉐도잉'), '| 카드:', t.includes('가사 싱크'));
  await page.screenshot({ path: `/workspace/battlelingo/captures/audit-playon/dbg-intro-${route.replace(/[#/]/g, '')}.png`, fullPage: false });
}
await browser.close();
await new Promise((r) => server.close(r));
