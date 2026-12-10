/**
 * reset-demo-data.mjs — 플레이온 데모 데이터를 시드 상태로 되돌린다.
 *
 * 화면 우하단 DEMO 배지 → '데모 데이터 초기화' 와 같은 동작을 실제 브라우저로 실행한다.
 * (Firestore 모드에서는 컬렉션을 모두 비우고 시드를 다시 주입한다)
 *
 * 사용: node scripts/reset-demo-data.mjs            (라이브)
 *       BASE=local node scripts/reset-demo-data.mjs (로컬 dist)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
let server = null;
let BASE_URL = LIVE;

if (LOCAL) {
  const root = path.resolve('dist');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    let rel = p.replace('/younggo-academy', '');
    if (rel === '' || rel === '/') rel = '/index.html';
    const f = path.join(root, rel);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    } else {
      res.writeHead(404);
      res.end('nf');
    }
  });
  await new Promise((r) => server.listen(4196, '127.0.0.1', r));
  BASE_URL = 'http://127.0.0.1:4196/younggo-academy/';
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.getByRole('button', { name: /가맹점 신청/ }).first().waitFor({ timeout: 60000 });
await page.waitForTimeout(2000);

await page.getByRole('button', { name: /LIVE DEMO|^DEMO$/ }).last().click();
await page.getByRole('button', { name: /데모 데이터 초기화/ }).click();
// 초기화는 페이지를 새로고침하며 시드를 다시 주입한다.
await page.waitForTimeout(60000);

await page.goto(`${BASE_URL}#/hq/franchise-inquiries`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(9000);
const text = await page.locator('body').innerText();
const leftover = (text.match(/실서버검증/g) || []).length;
console.log(`실서버검증 흔적: ${leftover}건 · 콘솔 에러 ${errors.length}건`);
console.log((text.match(/전체\n\d+[\s\S]{0,60}/) || [''])[0].replace(/\n/g, ' '));
fs.mkdirSync('/workspace/browser', { recursive: true });
await page.screenshot({ path: '/workspace/browser/v8-reset-check.png' });
await browser.close();
if (server) await new Promise((r) => server.close(r));
process.exit(leftover === 0 ? 0 : 1);
