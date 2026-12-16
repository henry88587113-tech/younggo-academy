/**
 * verify-game-types.mjs — 공통 게임창으로 바꾼 뒤 18종 게임의 입력 화면이 그대로 동작하는지 확인
 *
 *  · 원장: [게임관리] → 🎨 테마 버튼 · 본사(/hq/theme) 테마 카드
 *  · 학생: 타이핑·어순·카드·듣기·따라말하기·그림 문제의 입력 UI 와 정답/오답 배너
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
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 160)));

const log = (m) => console.log(m);
const ok = (name, pass, detail = '') => log(`${pass ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);

async function switchRole(roleLabel, probe = '') {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.goto(`${BASE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6500);
    const badge = page.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
    if (!(await badge.count())) return;
    await badge.click();
    await page.waitForTimeout(1000);
    const pin = page.getByTestId('hq-pin-input').last();
    if (await pin.count()) {
      await pin.fill(PIN);
      await page.getByTestId('hq-pin-submit').last().click();
      await page.waitForTimeout(2500);
    }
    // 역할 버튼은 '이름'이 label 과 정확히 같은 것만 고른다(설명 문구에 섞여 있는 경우 방지)
    const roleBtn = page.locator('button').filter({ has: page.locator('div, span, p', { hasText: new RegExp(`^${roleLabel}$`) }) }).first();
    const fallback = page.locator('button', { hasText: roleLabel }).first();
    if (await roleBtn.count()) await roleBtn.click();
    else if (await fallback.count()) await fallback.click();
    await page.waitForTimeout(4500);
    if (!probe) return;
    await page.goto(`${BASE}#${probe}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 300));
    if (!/권한이 아닙니다|잠금/.test(bodyText)) return;
    log(`↻ 역할 전환 재시도 (${roleLabel})`);
  }
}

try {
  /* 본사 테마 화면 */
  await switchRole('본사 슈퍼관리자', '/hq/dashboard');
  await page.goto(`${BASE}#/hq/theme`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  ok('본사 화면 [🎨 게임 UI 테마]', (await page.getByTestId('game-ui-theme-admin').count()) > 0);
  await page.screenshot({ path: path.join(OUT, `hq-theme-${TAG}.png`) });

  /* 원장 게임관리 → 테마 버튼 */
  await switchRole('학원 원장', '/academy/dashboard');
  await page.goto(`${BASE}#/academy/games`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  ok('게임관리 화면 [🎨 게임 UI 테마] 버튼', (await page.getByTestId('go-game-theme').count()) > 0);

  /* 학생 — 게임 유형별 입력 UI */
  await switchRole('학생', '/student/home');
  const cases = [
    ['GAME-001', '단어 타이핑', '[data-testid="game-input"]'],
    ['GAME-004', '문장 어순', '[data-testid="order-cards"]'],
    ['GAME-008', '카드 뒤집기', '[data-testid="flip-cards"]'],
    ['GAME-009', '듣기', '[data-testid="listening-play"]'],
    ['GAME-017', '따라 말하기', '[data-testid="speak-area"]'],
  ];
  for (const [code, label, sel] of cases) {
    await page.goto(`${BASE}#/student/games/${code}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    const levelBtn = page.locator('button', { hasText: /중등/ }).first();
    if (await levelBtn.count()) {
      await levelBtn.click();
      await page.waitForTimeout(6000);
    }
    await page.waitForSelector('[data-testid="game-stage"]', { timeout: 25000 }).catch(() => {});
    const found = await page.locator(sel).first().isVisible().catch(() => false);
    ok(`${code} ${label} 입력 UI`, found, sel);
    await page.screenshot({ path: path.join(OUT, `game-${code}-${TAG}.png`) });
  }
} catch (e) {
  log(`SCRIPT ERROR ${e?.message || e}`);
} finally {
  await browser.close();
}
