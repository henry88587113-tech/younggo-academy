/**
 * qa-all-games-play.mjs — 공개 체험(#/demo)에서 18종 게임을 5문항씩 실제로 돌려 본다 (로컬/라이브 공용)
 *
 * 실행:
 *   BASE=https://henry88587113-tech.github.io/younggo-academy OUT=/workspace/tmp/all-games node scripts/qa-all-games-play.mjs
 *   CODES=GAME-001,GAME-008 로 일부만 돌릴 수 있다.
 *
 * 게임마다: 체험 시작 → 입력 형태별로 풀기(카드 뒤집기는 4쌍 모두 맞춤) → 5문항 결과 화면 →
 * 그 게임 동안 콘솔 오류가 0건인지. 정답 여부는 보지 않는다(채점은 GAME-008 실플레이 스크립트가 본다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy';
const OUT = process.env.OUT || '/workspace/tmp/all-games';
fs.mkdirSync(OUT, { recursive: true });

const CODES = (process.env.CODES || '').split(',').map((s) => s.trim()).filter(Boolean);
const results = [];
const errors = [];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
const page = await context.newPage();
let currentGame = '';
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  if (/Failed to load resource: the server responded with a status of 403/.test(t)) return; // 익명 로그인 키 제한(알려진 소음)
  errors.push(`${currentGame} :: CONSOLE ${t}`);
});
page.on('pageerror', (e) => errors.push(`${currentGame} :: PAGEERROR ${e.message}`));
page.on('requestfailed', (r) => {
  const u = r.url();
  if (/firestore\.googleapis\.com\/.*ERR_ABORTED/.test(`${u}${r.failure()?.errorText || ''}`)) return; // 리스너 종료
  errors.push(`${currentGame} :: REQFAIL ${u.slice(0, 90)} ${r.failure()?.errorText || ''}`);
});

const bodyText = () => page.evaluate(() => (document.body.innerText || '').replace(/\n+/g, ' | '));

async function step() {
  // ⓪ 다음 문제 / 결과 보기 — 바둑판이 남아 있어도(카드 완성 화면) 먼저 넘긴다
  if (await page.evaluate(() => !!document.querySelector('[data-testid="game-next"]'))) {
    await page.evaluate(() => document.querySelector('[data-testid="game-next"]')?.click());
    await page.waitForTimeout(450);
    return true;
  }
  // ① 카드 뒤집기 — 4쌍 모두 맞추기
  if (await page.evaluate(() => !!document.querySelector('[data-testid="flip-cards"]'))) {
    for (let g = 0; g < 6; g += 1) {
      const done = await page.evaluate((pair) => {
        const en = document.querySelector(`[data-testid="flip-card-en-${pair}"]`);
        return !en || en.getAttribute('data-state') === 'matched';
      }, g);
      if (done) continue;
      await page.evaluate((p) => document.querySelector(`[data-testid="flip-card-en-${p}"]`)?.click(), g);
      await page.waitForTimeout(220);
      await page.evaluate((p) => document.querySelector(`[data-testid="flip-card-ko-${p}"]`)?.click(), g);
      await page.waitForTimeout(220);
    }
    await page.waitForTimeout(400);
    return true;
  }
  // ② 어순 배열 — 단어 카드를 차례로 눌러 제출
  if (await page.evaluate(() => !!document.querySelector('[data-testid="order-cards"]'))) {
    await page.evaluate(() => {
      const zone = document.querySelector('[data-testid="order-cards"]');
      [...zone.querySelectorAll('button')].filter((b) => !b.disabled).forEach((b) => b.click());
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('[data-testid="order-submit"]')?.click());
    await page.waitForTimeout(450);
    return true;
  }
  // ③ 따라 말하기 — '정확히 말했어요'
  if (await page.evaluate(() => !!document.querySelector('[data-testid="speak-done"]'))) {
    await page.evaluate(() => document.querySelector('[data-testid="speak-done"]')?.click());
    await page.waitForTimeout(450);
    return true;
  }
  // ④ 입력형 — 아무 답이나 넣고 제출 (정답 여부는 보지 않는다)
  if (await page.evaluate(() => !!document.querySelector('[data-testid="game-input"]'))) {
    await page.locator('[data-testid="game-input"]').fill('I am a student');
    await page.waitForTimeout(120);
    await page.evaluate(() => document.querySelector('[data-testid="game-submit"]')?.click());
    await page.waitForTimeout(450);
    return true;
  }
  // ⑤ 보기형 — 첫 보기
  if (await page.evaluate(() => !!document.querySelector('[data-testid="game-option-0"]'))) {
    await page.evaluate(() => document.querySelector('[data-testid="game-option-0"]')?.click());
    await page.waitForTimeout(450);
    return true;
  }
  // ⑥ 그 밖 — 다음 문제 버튼이 없는 경우의 보기(이미 위에서 처리)
  return false;
}

try {
  await page.goto(`${BASE}/#/demo`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="public-demo-card-GAME-001"]').waitFor({ timeout: 30000 });
  const codes = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="public-demo-card-"]')].map((el) => el.getAttribute('data-testid').replace('public-demo-card-', '')));
  console.log(`공개 체험 카드 ${codes.length}개: ${codes.join(',')}`);
  const run = CODES.length ? codes.filter((c) => CODES.includes(c)) : codes;

  for (const code of run) {
    currentGame = code;
    const before = errors.length;
    let opened = false;
    for (let attempt = 0; attempt < 2 && !opened; attempt += 1) {
      await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(400);
      await page.goto(`${BASE}/#/demo`, { waitUntil: 'domcontentloaded' });
      await page.locator(`[data-testid="public-demo-card-${code}"]`).waitFor({ timeout: 25000 });
      await page.waitForTimeout(600);
      await page.locator(`[data-testid="public-demo-card-${code}"]`).scrollIntoViewIfNeeded().catch(() => {});
      await page.locator(`[data-testid="public-demo-card-${code}"]`).click({ force: true });
      opened = await page.locator('[data-testid="demo-trial-dialog"]').waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
    }
    if (opened) {
      await page.waitForTimeout(600);
      if (await page.locator('[data-testid="demo-start"]').count()) {
        await page.locator('[data-testid="demo-start"]').click({ force: true });
      }
    }
    await page.waitForTimeout(800);

    let finished = false;
    for (let i = 0; i < 30; i += 1) {
      const t = await bodyText();
      if (/체험 결과|게임 끝!|게임 종료/.test(t)) { finished = true; break; }
      const moved = await step();
      if (!moved) await page.waitForTimeout(350);
    }
    await page.screenshot({ path: path.join(OUT, `play-${code}.png`) });
    const gameErrors = errors.length - before;
    results.push({ code, opened, finished, errors: gameErrors });
    console.log(`${finished ? 'PASS' : 'FAIL'}  ${code} 5문항 완주 · 체험창 ${opened ? 'O' : 'X'} · 오류 ${gameErrors}건`);
    await page.keyboard.press('Escape').catch(() => {});
  }
} catch (e) {
  console.log('SCRIPT ERROR', e?.message || String(e));
  await page.screenshot({ path: path.join(OUT, 'play-error.png') }).catch(() => {});
}

await browser.close();
const failed = results.filter((r) => !r.finished);
const allErr = [...new Set(errors)];
console.log(`\n=== ${results.length - failed.length}/${results.length} 게임 완주 · 콘솔 오류 ${allErr.length}건 ===`);
if (allErr.length) console.log(allErr.slice(0, 20).join('\n'));
fs.writeFileSync(path.join(OUT, 'all-games-result.json'), JSON.stringify({ base: BASE, results, errors: allErr }, null, 2));
process.exit(failed.length || allErr.length ? 1 : 0);
