/**
 * verify-slow-firestore.mjs — "처음엔 내장 엔진, 새로고침하면 Gemini 연결" 현상 재현·수정 검증.
 *
 * 재현: 페이지가 뜰 때 Firestore 를 9초간 막아 앱이 로컬(데모) 모드로 내려앉게 한다.
 *       (느린 모바일 회선에서 8초 부팅 제한에 걸리는 상황과 같다)
 * 기대: 연결이 풀리면 화면이 스스로 Gemini 연결 상태로 바뀐다. (새로고침 필요 없음)
 *
 * 실행: BASE=live node scripts/verify-slow-firestore.mjs
 */
import { chromium } from 'playwright';

const BASE = (process.env.BASE || '').startsWith('http')
  ? process.env.BASE
  : process.env.BASE === 'live'
    ? 'https://henry88587113-tech.github.io/younggo-academy/'
    : 'http://127.0.0.1:4185/younggo-academy/';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' });
const page = await ctx.newPage();

const t0 = Date.now();
const BLOCK_MS = 9000;
let blocked = 0;
await page.route('**://firestore.googleapis.com/**', (route) => {
  if (Date.now() - t0 < BLOCK_MS) { blocked += 1; return route.abort(); }
  return route.continue();
});
await page.route('**/Write/channel**', (route) => {
  const body = route.request().postData() || '';
  return body.includes('tutor_usage_logs') ? route.abort() : route.continue();
});

const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));

await page.goto(BASE + '#/intro/tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 60000 });

const first = await page.locator('[data-testid="tutor-engine-status"]').innerText();
console.log(`처음 상태(${Math.round((Date.now() - t0) / 1000)}s, 차단 ${blocked}건): ${first.split('\n')[0]}`);

let recovered = '';
for (let i = 0; i < 30; i += 1) {
  await page.waitForTimeout(1000);
  const now = await page.locator('[data-testid="tutor-engine-status"]').innerText();
  if (/실시간 Gemini 연결됨/.test(now)) { recovered = now.split('\n')[0]; break; }
}
console.log(`회복(${Math.round((Date.now() - t0) / 1000)}s): ${recovered || 'FAIL — 여전히 내장 엔진'}`);
console.log('pageerror:', errs.slice(0, 2).join(' / ') || '(none)');
await browser.close();
if (!recovered) process.exitCode = 1;
