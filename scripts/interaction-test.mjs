import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const DIST = '/workspace/younggo-academy/dist';
const PORT = 4777;
const BASE = `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = '/workspace/tmp/younggo-shots';

const server = spawn('node', ['/workspace/younggo-academy/scripts/serve-ghpages.mjs', String(PORT), DIST], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

function report(label) {
  console.log(`--- ${label}: url=${page.url().replace(BASE, '')} errors=${errors.length ? JSON.stringify(errors) : 'NONE'}`);
  errors.length = 0;
}

// 1) 로그아웃 상태에서 이메일 로그인
await page.goto(`${BASE}/#/login`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v1', 'guest'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.fill('input#email', 'owner@ace-english.kr');
await page.fill('input#password', 'demo1234');
await page.click('button[type=submit]');
await page.waitForTimeout(2500);
report('login as owner');

// 2) DEMO 배지로 학생 전환
await page.locator('button', { hasText: 'DEMO' }).last().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/interaction-demo-menu.png` });
const studentBtn = page.locator('button', { hasText: '박주은 학생' }).first();
await studentBtn.click();
await page.waitForTimeout(2500);
report('switch to student');

// 3) 게임 플레이 (GAME-006 단어 뜻 객관식)
await page.goto(`${BASE}/#/student/games/GAME-006`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
console.log('game page:', (await page.evaluate(() => document.body.innerText)).slice(-260).replace(/\n+/g, ' | '));
await page.screenshot({ path: `${OUT}/interaction-game-start.png` });

for (let i = 0; i < 30; i += 1) {
  const bodyText = await page.evaluate(() => document.body.innerText);
  if (bodyText.includes('게임 종료')) break;
  const option = page.locator('button.rounded-xl:not([disabled])').first();
  if (await option.count()) {
    await option.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  const next = page.locator('button', { hasText: /다음 문제|결과 보기/ }).first();
  if (await next.count()) {
    await next.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
  }
}
await page.waitForTimeout(1200);
console.log('after play:', (await page.evaluate(() => document.body.innerText)).slice(-400).replace(/\n+/g, ' | '));
await page.screenshot({ path: `${OUT}/interaction-game-end.png` });
report('game play');

// 4) 홈페이지 템플릿 변경 저장
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v1', 'owner'));
await page.goto(`${BASE}/#/academy/website`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const kidsCard = page.locator('button, div[role=button], div').filter({ hasText: /^KIDS/ }).first();
await page.screenshot({ path: `${OUT}/interaction-website-before.png` });
const before = await page.evaluate(() => document.body.innerText.includes('TEMPLATE-02'));
console.log('kids visible:', before);
// 저장 버튼
const saveBtn = page.locator('button', { hasText: '저장' }).first();
if (await saveBtn.count()) {
  await saveBtn.click();
  await page.waitForTimeout(1500);
  console.log('after save toast/text:', (await page.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\n+/g, ' | '));
}
report('website save');

await browser.close();
server.kill('SIGKILL');
