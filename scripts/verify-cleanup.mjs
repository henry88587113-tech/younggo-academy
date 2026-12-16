/**
 * verify-cleanup.mjs — 검증하며 남은 테스트 자료 정리 확인
 *
 *  · 그림책 검증을 중간에 멈춘 실행이 남긴 세트(검수용 그림책 세트 …)를 지운다.
 *  · 학원 서버(학생 오답노트)에 테스트 오답이 남아 있지 않은지 확인한다.
 *  · 게임 UI 테마가 기본 A 로 돌아와 있는지 확인한다.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/').replace(/\/?$/, '/');
const OUT = process.env.OUT || '/workspace/handoffs/🎨-플레이온-a-b-c-테마-기본-a-게임-ui-오답노트-사용법-구현/captures-live';
const PIN = process.env.HQ_PIN || '88587113';
const TAG = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
fs.mkdirSync(OUT, { recursive: true });
const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
});
const ctx = await browser.newContext({ viewport: { width: 1360, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.setDefaultTimeout(45000);
page.on('dialog', (d) => d.accept().catch(() => {}));

const log = (m) => console.log(m);
const appUrl = (hash = '') => `${BASE}${hash}`;

try {
  await page.goto(appUrl(''), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const badge = page.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
  if (await badge.count()) {
    await badge.click();
    await page.waitForTimeout(900);
    const pin = page.getByTestId('hq-pin-input').last();
    if (await pin.count()) {
      await pin.fill(PIN);
      await page.getByTestId('hq-pin-submit').last().click();
      await page.waitForTimeout(2200);
    }
    const roleBtn = page.locator('button', { hasText: '학원 원장' }).first();
    if (await roleBtn.count()) { await roleBtn.click(); await page.waitForTimeout(3000); }
  }

  /* 1) 남은 그림책 테스트 세트 삭제 */
  await page.goto(appUrl('#/academy/question-upload'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.getByTestId('question-tab-picture').click().catch(() => {});
  await page.waitForTimeout(1500);
  const leftovers = page.locator('[data-testid="picture-set-list"] li', { hasText: '검수용 그림책 세트' });
  const count = await leftovers.count();
  log(`남은 그림책 테스트 세트: ${count}건`);
  for (let i = 0; i < count; i += 1) {
    const row = page.locator('[data-testid="picture-set-list"] li', { hasText: '검수용 그림책 세트' }).first();
    await row.locator('button', { hasText: '삭제' }).click();
    await page.waitForTimeout(2500);
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.getByTestId('question-tab-picture').click().catch(() => {});
  await page.waitForTimeout(1200);
  const remain = await page.locator('[data-testid="picture-set-list"] li', { hasText: '검수용 그림책 세트' }).count();
  log(`${remain === 0 ? 'PASS' : 'FAIL'} · 그림책 테스트 세트 정리 (남은 ${remain}건)`);

  /* 2) 학원 서버 학생 오답노트 비어 있는지 */
  await page.goto(appUrl('#/academy/wrong-notebook'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const students = await page.locator('[data-testid^="wrong-student-"]').count();
  log(`${students === 0 ? 'PASS' : 'FAIL'} · 학생 오답노트에 남은 테스트 기록 (${students}명)`);

  /* 3) 테마가 A 로 복구되어 있는지 */
  await page.goto(appUrl('#/academy/theme'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-game-theme'));
  const current = await page.getByTestId('current-game-theme').innerText().catch(() => '');
  log(`${theme === 'A' ? 'PASS' : 'FAIL'} · 게임 UI 테마 기본값 A (${theme} · ${current})`);
  await page.screenshot({ path: path.join(OUT, `cleanup-final-${TAG}.png`) });

  /* 4) 관제탑 v2 살아 있는지 */
  const mon = await page.request.get(`${BASE}monitor/`);
  const monBody = await mon.text();
  log(`${monBody.includes('bmn-monitor-v2') ? 'PASS' : 'FAIL'} · /monitor/ v2 관제탑 유지 (HTTP ${mon.status()})`);
  const moved = await page.request.get(`${BASE}monitor-moved/`);
  log(`${moved.status() === 200 ? 'PASS' : 'FAIL'} · /monitor-moved/ 이사 안내 (HTTP ${moved.status()})`);
} catch (e) {
  log(`SCRIPT ERROR ${e?.message || e}`);
  try { await page.screenshot({ path: path.join(OUT, `cleanup-error-${TAG}.png`) }); } catch (e2) { /* noop */ }
} finally {
  await browser.close();
}
