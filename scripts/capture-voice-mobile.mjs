/**
 * capture-voice-mobile.mjs — 성우 음성 적용 화면의 대표 스크린샷(폰 크기 + 데스크톱).
 * LIVE=1 이면 실제 GitHub Pages, 아니면 로컬 dist.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import pw from '/workspace/tools/pw/node_modules/playwright/index.js';

const { chromium } = pw;
const OUT = process.env.OUT || '/workspace/reports/playon-voice-api';
const LIVE = process.env.LIVE === '1';
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/#/intro/tutor';
if (!LIVE) {
  const root = path.resolve('dist');
  server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    let f = path.join(root, u.replace('/younggo-academy', '') || '/index.html');
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  BASE = `http://127.0.0.1:${server.address().port}/younggo-academy/#/intro/tutor`;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });

// 폰(갤럭시 S 급) 화면
const mobile = await browser.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p1 = await mobile.newPage();
await p1.goto(BASE, { waitUntil: 'domcontentloaded' });
await p1.waitForSelector('[data-testid="tutor-voice-test"]', { timeout: 40000 });
await sleep(1500);
await p1.click('[data-testid="tutor-voice-test"]');
await sleep(1200);
await p1.screenshot({ path: path.join(OUT, 'mobile-01-sound-test.png'), fullPage: false });
await p1.fill('[data-testid="tutor-input"]', 'I goed to school yesterday');
await p1.keyboard.press('Enter');
await sleep(4500);
await p1.evaluate(() => document.querySelector('[data-testid="tutor-voice-test"]')?.scrollIntoView({ block: 'center' }));
await p1.screenshot({ path: path.join(OUT, 'mobile-02-tutor-reply.png') });

// 데스크톱 — 대화 2턴 + 뱃지
const desk = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const p2 = await desk.newPage();
await p2.goto(BASE, { waitUntil: 'domcontentloaded' });
await p2.waitForSelector('[data-testid="tutor-input"]', { timeout: 40000 });
await sleep(1500);
await p2.fill('[data-testid="tutor-input"]', 'I goed to school yesterday and I eated lunch with my friend.');
await p2.keyboard.press('Enter');
await sleep(4500);
await p2.screenshot({ path: path.join(OUT, 'desktop-01-tutor-voice.png') });

console.log('saved:', fs.readdirSync(OUT).join(', '));
await browser.close();
if (server) server.close();
