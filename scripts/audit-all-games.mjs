/**
 * audit-all-games.mjs — 18종 게임 전수 플레이 검수 (로컬/라이브 공용).
 *
 * 실행:
 *   BASE=http://127.0.0.1:4176/younggo-academy node scripts/audit-all-games.mjs
 *   BASE=https://henry88587113-tech.github.io/younggo-academy node scripts/audit-all-games.mjs
 *
 * 하는 일
 *  1) 공개 홈(#/)의 로그인 없는 게임 체험 카드 18개를 모두 열어 5문항을 끝까지 플레이
 *  2) 학생 포털(#/student/games)에서 18종 카드가 모두 보이는지 확인
 *  3) 콘솔 오류·페이지 오류 0건 확인 + 대표 스크린샷 저장
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4176/younggo-academy';
const OUT = process.env.OUT || '/workspace/tmp/audit-games-20261214';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const consoleErrors = [];

function log(ok, label, extra = '') {
  results.push({ ok, label, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(`${page.url()} :: ${msg.text()}`);
});
page.on('pageerror', (err) => consoleErrors.push(`${page.url()} :: PAGEERROR ${err.message}`));

/** dialog 안에서 조건에 맞는 버튼을 DOM click 으로 누른다 (오버레이 hit-test 우회) */
async function clickInDialog(mode) {
  return page.evaluate((kind) => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return { ok: false, reason: 'no-dialog' };
    const all = [...dlg.querySelectorAll('button')];
    const byText = (re) => all.find((b) => re.test((b.innerText || '').trim()) && !b.disabled);
    if (kind === 'next') {
      const b = byText(/^(다음 문제|결과 보기)$/);
      if (b) { b.click(); return { ok: true }; }
      return { ok: false, reason: 'no-next' };
    }
    if (kind === 'start') {
      const b = all.find((x) => x.getAttribute('data-testid') === 'demo-start');
      if (b) { b.click(); return { ok: true }; }
      return { ok: false, reason: 'no-start' };
    }
    if (kind === 'card') {
      const cards = all.filter((x) => (x.getAttribute('data-testid') || '').startsWith('flip-card-'));
      const faceDown = cards.find((x) => ((x.innerText || '').includes('?') || (x.innerText || '').includes('🂠')) && !x.disabled);
      if (faceDown) { faceDown.click(); return { ok: true }; }
      const anyCard = cards.find((x) => !x.disabled);
      if (anyCard) { anyCard.click(); return { ok: true }; }
      return { ok: false, reason: 'no-card' };
    }
    if (kind === 'order') {
      const zone = dlg.querySelector('[data-testid="order-cards"]');
      if (!zone) return { ok: false, reason: 'no-order' };
      const card = [...zone.querySelectorAll('button')].find((x) => !x.disabled);
      if (card) { card.click(); return { ok: true }; }
      const submit = byText(/^정답 제출$/);
      if (submit) { submit.click(); return { ok: true, submitted: true }; }
      return { ok: false, reason: 'no-order-card' };
    }
    if (kind === 'speak') {
      const b = all.find((x) => x.getAttribute('data-testid') === 'speak-done');
      if (b) { b.click(); return { ok: true }; }
      return { ok: false, reason: 'no-speak' };
    }
    if (kind === 'typing') {
      const input = dlg.querySelector('input');
      const submit = byText(/^정답 제출$/);
      if (input && submit) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, 'I am a student');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(() => submit.click(), 60);
        return { ok: true };
      }
      return { ok: false, reason: 'no-input' };
    }
    if (kind === 'choice') {
      const b = all.find((x) => {
        const cls = x.className || '';
        return cls.includes('rounded-xl') && cls.includes('border-2') && !x.disabled;
      });
      if (b) { b.click(); return { ok: true, text: (b.innerText || '').trim().slice(0, 20) }; }
      return { ok: false, reason: 'no-choice' };
    }
    return { ok: false, reason: 'unknown' };
  }, mode);
}

async function dialogText() {
  return page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return dlg ? dlg.innerText : '';
  });
}

async function finishRound() {
  const seen = new Set();
  for (let i = 0; i < 60; i += 1) {
    const text = await dialogText();
    if (!text) return { done: false, reason: 'dialog closed' };
    if (text.includes('게임 종료!') || text.includes('체험 결과')) return { done: true, text };

    if (/다음 문제|결과 보기/.test(text)) {
      const r = await clickInDialog('next');
      await page.waitForTimeout(320);
      if (r.ok) continue;
    }
    if (await page.evaluate(() => !!document.querySelector('[data-testid="flip-cards"]'))) {
      // 카드 뒤집기(4쌍=8장) — testid 의 짝 번호(en-0/ko-0)로 네 쌍을 모두 맞춘다
      for (let g = 0; g < 6; g += 1) {
        const done = await page.evaluate((pair) => {
          const en = document.querySelector(`[data-testid="flip-card-en-${pair}"]`);
          const ko = document.querySelector(`[data-testid="flip-card-ko-${pair}"]`);
          if (!en || !ko || en.getAttribute('data-state') === 'matched') return true;
          return false;
        }, g);
        if (done) continue;
        await page.evaluate((pair) => document.querySelector(`[data-testid="flip-card-en-${pair}"]`)?.click(), g);
        await page.waitForTimeout(320);
        await page.evaluate((pair) => document.querySelector(`[data-testid="flip-card-ko-${pair}"]`)?.click(), g);
        await page.waitForTimeout(320);
      }
      await page.waitForTimeout(500);
      continue;
    }
    if (text.includes('우리말과 같은 뜻의 영어 문장을 만드세요') || (await page.evaluate(() => !!document.querySelector('[role="dialog"] [data-testid="order-cards"]')))) {
      await clickInDialog('order');
      await page.waitForTimeout(220);
      continue;
    }
    if (await page.evaluate(() => !!document.querySelector('[role="dialog"] [data-testid="speak-area"]'))) {
      await clickInDialog('speak');
      await page.waitForTimeout(250);
      continue;
    }
    if (await page.evaluate(() => !!document.querySelector('[role="dialog"] input'))) {
      const input = page.locator('[role="dialog"] input').first();
      await input.fill('I am a student').catch(() => {});
      await page.waitForTimeout(120);
      const submit = page.locator('[role="dialog"] button:has-text("정답 제출")').first();
      if (await submit.count()) {
        await submit.click({ timeout: 3000, force: true }).catch(() => {});
        await page.waitForTimeout(350);
        continue;
      }
    }
    const r = await clickInDialog('choice');
    await page.waitForTimeout(320);
    if (process.env.DEBUG) console.log('DBG iter', i, JSON.stringify(text.replace(/\n+/g, ' | ').slice(0, 140)), JSON.stringify(r));
    if (!r.ok) {
      const key = `${i}:${r.reason}`;
      if (seen.has(key)) return { done: false, reason: `${r.reason} @ ${text.slice(0, 80)}` };
      seen.add(key);
      await page.waitForTimeout(300);
    }
  }
  return { done: false, reason: 'loop limit' };
}

/* ---------------- 1) 공개 홈 체험 ---------------- */
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-testid="public-demo-card-GAME-001"]').waitFor({ timeout: 25000 }).catch(() => {});
await page.waitForTimeout(1200);
const cards = page.locator('[data-testid^="public-demo-card-"]');
const cardCount = await cards.count();
log(cardCount === 18, '공개 홈 체험 게임 카드 18개', `${cardCount}개`);

const codes = [];
for (let i = 0; i < cardCount; i += 1) {
  const id = await cards.nth(i).getAttribute('data-testid');
  codes.push(id.replace('public-demo-card-', ''));
}
log(codes.join(',') === 'GAME-001,GAME-002,GAME-003,GAME-004,GAME-005,GAME-006,GAME-007,GAME-008,GAME-009,GAME-010,GAME-011,GAME-012,GAME-013,GAME-014,GAME-015,GAME-016,GAME-017,GAME-018', '카드 순서 001~018', codes.join(','));

// CODES=GAME-001,GAME-002 로 일부만 검수할 수 있다 (라이브 검수를 나눠 돌릴 때)
const only = (process.env.CODES || '').split(',').map((s) => s.trim()).filter(Boolean);
const runCodes = only.length ? codes.filter((c) => only.includes(c)) : codes;

for (const code of runCodes) {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.locator(`[data-testid="public-demo-card-${code}"]`).waitFor({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.locator(`[data-testid="public-demo-card-${code}"]`).click({ timeout: 6000, force: true }).catch(() => {});
  await page.waitForTimeout(700);
  const opened = await page.evaluate(() => !!document.querySelector('[data-testid="demo-trial-dialog"]'));
  if (!opened) {
    log(false, `체험 ${code}`, '체험창이 열리지 않음');
    continue;
  }
  if (process.env.DEBUG) console.log('DBG dialog:', (await dialogText()).replace(/\n+/g, ' | ').slice(0, 200));
  await clickInDialog('start');
  await page.waitForTimeout(900);
  if (process.env.CAPTURE) {
    await page.screenshot({ path: path.join(OUT, `play-${code}.png`) });
  }
  if (process.env.DEBUG) console.log('DBG start-state:', (await dialogText()).replace(/\n+/g, ' | ').slice(0, 200));
  const outcome = await finishRound();
  if (['GAME-008', 'GAME-010', 'GAME-011', 'GAME-012', 'GAME-017', 'GAME-016'].includes(code)) {
    await page.screenshot({ path: path.join(OUT, `trial-${code}.png`) });
  }
  log(outcome.done, `공개 체험 ${code} 5문항 완주`, outcome.done ? '' : outcome.reason);
  // 닫기
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(300);
}

/* ---------------- 2) 학생 포털 ---------------- */
if (process.env.SKIP_STUDENT === '1') {
  await browser.close();
  const failedEarly = results.filter((r) => !r.ok);
  console.log(`\n=== 결과: ${results.length - failedEarly.length}/${results.length} 통과 · 콘솔 오류 ${consoleErrors.length}건 (학생 포털 단계 생략) ===`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 25).join('\n'));
  fs.writeFileSync(path.join(OUT, 'audit-result.json'), JSON.stringify({ base: BASE, results, consoleErrors }, null, 2));
  process.exit(failedEarly.length ? 1 : 0);
}
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(400);
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v2', 'student'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.goto(`${BASE}/#/student/games`, { waitUntil: 'domcontentloaded' });
await page.locator('h3').first().waitFor({ timeout: 25000 }).catch(() => {});
await page.waitForTimeout(2500);
const gameNames = await page.evaluate(() =>
  [...document.querySelectorAll('h3')].map((h) => h.innerText.trim()).filter(Boolean)
);
const uniqueGames = [...new Set(gameNames)];
log(uniqueGames.length >= 18, '학생 포털 게임 카드 18종', `${uniqueGames.length}종: ${uniqueGames.join(', ')}`);
await page.screenshot({ path: path.join(OUT, 'student-games.png'), fullPage: true });

/* ---------------- 3) 학생 포털에서 신규 게임 실행 ---------------- */
for (const code of ['GAME-008', 'GAME-012', 'GAME-017']) {
  await page.goto(`${BASE}/#/student/games/${code}`, { waitUntil: 'domcontentloaded' });
  await page.locator('button:has-text("초등")').first().waitFor({ timeout: 20000 }).catch(() => {});
  const levelBtn = page.locator('button:has-text("초등")').first();
  if (await levelBtn.count()) await levelBtn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.locator('[data-testid="flip-cards"], [data-testid="speak-area"], [data-testid="order-cards"], [data-testid="game-timer"]').first().waitFor({ timeout: 20000 }).catch(() => {});
  const started = await page.evaluate(() => !!document.querySelector('[data-testid="flip-cards"], [data-testid="speak-area"], [data-testid="order-cards"], [data-testid="game-timer"]'));
  const bodyText = (await page.locator('body').innerText()).slice(0, 3000);
  await page.screenshot({ path: path.join(OUT, `student-play-${code}.png`) });
  log(started || /1 \/ \d+/.test(bodyText), `학생 포털 ${code} 실행`, started ? '' : bodyText.slice(0, 200));
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n=== 결과: ${results.length - failed.length}/${results.length} 통과 · 콘솔 오류 ${consoleErrors.length}건 ===`);
if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 25).join('\n'));
fs.writeFileSync(path.join(OUT, 'audit-result.json'), JSON.stringify({ base: BASE, results, consoleErrors }, null, 2));
process.exit(failed.length ? 1 : 0);
