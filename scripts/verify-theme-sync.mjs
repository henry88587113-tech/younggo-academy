/**
 * verify-theme-sync.mjs — 게임 UI 테마가 다른 기기(브라우저)에도 실시간 반영되는지 확인
 *
 *  A 브라우저: 원장 역할로 테마 C 저장 (Firestore `_meta/game_ui_theme`)
 *  B 브라우저: 처음 여는 새 창(저장된 값 없음) → html[data-game-theme] 이 C 로 내려오는지
 *  A 브라우저: 테마 A 복구 → B 브라우저 새로고침 → A 로 돌아오는지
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
const args = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'];

const browser = await chromium.launch({ executablePath: fs.existsSync(SHELL) ? SHELL : undefined, args });
const owner = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR' })).newPage();
const other = await (await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'ko-KR' })).newPage();
owner.setDefaultTimeout(45000);
other.setDefaultTimeout(45000);
owner.on('dialog', (d) => d.accept().catch(() => {}));

const log = (m) => console.log(m);
const themeOf = (p) => p.evaluate(() => document.documentElement.getAttribute('data-game-theme'));

try {
  await owner.goto(`${BASE}`, { waitUntil: 'domcontentloaded' });
  await owner.waitForTimeout(7000);
  const badge = owner.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
  if (await badge.count()) {
    await badge.click();
    await owner.waitForTimeout(900);
    const pin = owner.getByTestId('hq-pin-input').last();
    if (await pin.count()) {
      await pin.fill(PIN);
      await owner.getByTestId('hq-pin-submit').last().click();
      await owner.waitForTimeout(2200);
    }
    const roleBtn = owner.locator('button', { hasText: '학원 원장' }).first();
    if (await roleBtn.count()) { await roleBtn.click(); await owner.waitForTimeout(3000); }
  }

  await owner.goto(`${BASE}#/academy/theme`, { waitUntil: 'domcontentloaded' });
  await owner.waitForTimeout(5000);
  await owner.getByTestId('theme-option-C').click();
  await owner.getByTestId('theme-save-btn').click();
  await owner.waitForTimeout(3000);
  const savedMsg = await owner.getByTestId('theme-saved-msg').innerText().catch(() => '');
  log(`${(await themeOf(owner)) === 'C' ? 'PASS' : 'FAIL'} · 원장 브라우저: 테마 C 저장 (${savedMsg.slice(0, 60)})`);

  // 새 창(저장된 값 없음) — 서버 값을 받아 C 로 바뀌는지
  await other.goto(`${BASE}#/student/games`, { waitUntil: 'domcontentloaded' });
  await other.waitForTimeout(9000);
  const otherTheme = await themeOf(other);
  log(`${otherTheme === 'C' ? 'PASS' : 'FAIL'} · 다른 기기(새 창)에 테마 C 반영 (data-game-theme=${otherTheme})`);
  await other.screenshot({ path: path.join(OUT, `sync-other-device-C-${TAG}.png`) });

  // A 로 복구 → 다른 기기 새로고침하면 A
  await owner.getByTestId('theme-option-A').click();
  await owner.getByTestId('theme-save-btn').click();
  await owner.waitForTimeout(3000);
  await other.reload({ waitUntil: 'domcontentloaded' });
  await other.waitForTimeout(8000);
  const otherTheme2 = await themeOf(other);
  log(`${otherTheme2 === 'A' ? 'PASS' : 'FAIL'} · 테마 A 복구가 다른 기기에도 반영 (data-game-theme=${otherTheme2})`);
} catch (e) {
  log(`SCRIPT ERROR ${e?.message || e}`);
} finally {
  await browser.close();
}
