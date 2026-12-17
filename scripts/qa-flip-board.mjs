/**
 * qa-flip-board.mjs — 카드 뒤집기(GAME-008) 4쌍(8장) 바둑판 실플레이 검수 (로컬/라이브 공용)
 *
 * 실행:
 *   BASE=http://127.0.0.1:4188/younggo-academy OUT=/workspace/tmp/flip node scripts/qa-flip-board.mjs
 *   BASE=https://henry88587113-tech.github.io/younggo-academy OUT=/workspace/handoffs/.../captures node scripts/qa-flip-board.mjs
 *
 * 확인하는 것
 *  1) 공개 체험(#/demo) → 카드 뒤집기 카드 → 체험 시작
 *  2) 바둑판이 2×2 네 장이 아니라 4쌍 = 8장인지
 *  3) 상단에 정답 우리말('그리다' 같은 단어)이나 "이 단어의 영어 카드를 먼저 찾으면 정답!" 이 없는지
 *  4) 안내 문구·진행도(0 / 4쌍)·제한 시간 40초 이상
 *  5) 2장 뒤집기: 짝이면 초록 고정, 아니면 약 0.7초 뒤 다시 ? 로 뒤집히는지
 *  6) 4쌍을 모두 맞추면 정답 처리 → 다음 문제 → 5문항 완주
 *  7) 콘솔 오류 0건 · 스크린샷 저장
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:4188/younggo-academy';
const OUT = process.env.OUT || '/workspace/tmp/flip-qa';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const consoleErrors = [];
function log(ok, label, extra = '') {
  results.push({ ok, label, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${page.url()} :: ${m.text()}`); });
page.on('pageerror', (e) => consoleErrors.push(`${page.url()} :: PAGEERROR ${e.message}`));
page.on('requestfailed', (r) => consoleErrors.push(`${page.url()} :: REQFAIL ${r.url()} ${r.failure()?.errorText || ''}`));
page.on('response', (r) => { if (r.status() >= 400) consoleErrors.push(`${page.url()} :: HTTP${r.status()} ${r.url()}`); });

const DIALOG = '[role="dialog"]';
const cardsInfo = () => page.evaluate(() => {
  const root = document.querySelector('[data-testid="flip-cards"]');
  if (!root) return [];
  return [...root.querySelectorAll('[data-testid^="flip-card-"]')].map((el) => ({
    id: el.getAttribute('data-testid').replace('flip-card-', ''),
    kind: el.getAttribute('data-kind'),
    state: el.getAttribute('data-state'),
    text: (el.innerText || '').trim(),
  }));
});
const dialogText = () => page.evaluate(() => {
  // 데모 창 안의 게임 판 — AI 도우미 같은 다른 role=dialog 를 건너뛰고 게임 판을 읽는다.
  const stage = document.querySelector('[data-testid="game-stage"]');
  if (stage) return stage.innerText.replace(/\n+/g, ' | ');
  const d = document.querySelector('[role="dialog"]');
  return d ? d.innerText.replace(/\n+/g, ' | ') : '';
});
const clickCard = async (id) => {
  await page.evaluate((cardId) => {
    const el = document.querySelector(`[data-testid="flip-card-${cardId}"]`);
    if (el) el.click();
  }, id);
};

try {
  if (process.env.ACADEMY) {
    // 가맹점 공개 사이트(예: 메일검증 영어학원 17074 = #/a/mail-verify-17074)에서 게임 체험으로 들어간다.
    await page.goto(`${BASE}/#/a/${process.env.ACADEMY}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    const clicked = await page.evaluate(() => {
      const titles = [...document.querySelectorAll('h3')].filter((h) => (h.innerText || '').trim() === '카드 뒤집기');
      const body = titles[0]?.closest('div.p-5');
      const btn = body ? [...body.querySelectorAll('button')].find((b) => /체험/.test(b.innerText || '')) : null;
      if (!btn) return false;
      btn.click();
      return true;
    });
    log(clicked, '가맹점 사이트에서 [카드 뒤집기 · 체험] 버튼 찾음', process.env.ACADEMY);
    await page.locator('[data-testid="demo-trial-dialog"]').waitFor({ timeout: 20000 });
    await page.waitForTimeout(1500);
    // 가맹점 체험은 고른 게임으로 바로 시작하기도, 설정 화면을 거치기도 한다.
    const started = await page.locator('[data-testid="flip-cards"]').count();
    if (!started && (await page.locator('[data-testid="demo-start"]').count())) {
      await page.locator('[data-testid="demo-start"]').click({ force: true });
    }
    const title = await page.evaluate(() => {
      const d = document.querySelector('[data-testid="demo-trial-dialog"]');
      return d ? (d.innerText || '').replace(/\n+/g, ' | ').slice(0, 120) : '';
    });
    log(/카드 뒤집기/.test(title), '가맹점 체험 창이 카드 뒤집기로 열림', title.slice(0, 80));
  } else {
    await page.goto(`${BASE}/#/demo`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-testid="public-demo-card-GAME-008"]').waitFor({ timeout: 30000 });
    await page.locator('[data-testid="public-demo-card-GAME-008"]').click({ force: true });
    await page.locator('[data-testid="demo-start"]').waitFor({ timeout: 15000 });
    await page.locator('[data-testid="demo-start"]').click({ force: true });
  }
  await page.locator('[data-testid="flip-cards"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(900);

  let firstBoard = true;
  for (let q = 1; q <= 5; q += 1) {
    const cards = await cardsInfo();
    if (firstBoard) {
      log(cards.length === 8, '바둑판 카드 8장(4쌍)', `${cards.length}장`);
      const kinds = cards.reduce((a, c) => { a[c.kind] = (a[c.kind] || 0) + 1; return a; }, {});
      log(kinds.en === 4 && kinds.ko === 4, '영어 카드 4장 + 우리말 카드 4장', JSON.stringify(kinds));
      log(cards.every((c) => c.state === 'hidden' && c.text === '?'), '모두 ? 로 뒤집힌 채 시작');
      const text = await dialogText();
      log(!text.includes('이 단어의 영어 카드를 먼저 찾으면 정답'), '혼란 문구("영어 카드를 먼저 찾으면 정답") 없음');
      log(!/‘[^’]{1,20}’/.test(text), '상단에 정답 우리말("‘그리다’") 없음');
      log(/카드를 2장씩 뒤집어/.test(text) && /4쌍/.test(text), '안내 문구("카드를 2장씩 뒤집어 … (4쌍)")');
      log(/0 \/ 4쌍/.test(text), '진행도 0 / 4쌍 표시');
      const timerText = await page.locator('[data-testid="game-timer"]').innerText().catch(() => '');
      const seconds = Number((timerText.match(/\d+/) || [0])[0]);
      log(seconds >= 40, '제한 시간 40초 이상', timerText.trim());
      const cols = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="flip-cards"]');
        return el ? getComputedStyle(el).gridTemplateColumns.split(' ').length : 0;
      });
      log(cols === 4, 'PC 바둑판 4열', `${cols}열`);
      await page.screenshot({ path: path.join(OUT, 'flip-01-board.png') });
      firstBoard = false;
    }

    // ① 한 장 뒤집기
    await clickCard('en-0');
    await page.waitForTimeout(250);
    let now = await cardsInfo();
    const opened = now.filter((c) => c.state === 'open');
    log(opened.length === 1 && opened[0].text !== '?', `Q${q} 카드 1장 뒤집힘`, opened[0]?.text || '');
    if (q === 1) await page.screenshot({ path: path.join(OUT, 'flip-02-one-open.png') });

    // ② 짝이 아닌 두 장 — 잠시 보여 주고 다시 ? 로
    await clickCard('ko-1');
    await page.waitForTimeout(250);
    now = await cardsInfo();
    const wrongOpen = now.filter((c) => c.state === 'open');
    const wrongRed = now.filter((c) => c.state === 'open');
    log(wrongOpen.length === 2, `Q${q} 짝 아닌 두 장이 함께 열림`, wrongOpen.map((c) => c.text).join(' / '));
    if (q === 1) await page.screenshot({ path: path.join(OUT, 'flip-03-mismatch.png') });
    await page.waitForTimeout(900);
    now = await cardsInfo();
    log(now.every((c) => c.state === 'hidden' || c.state === 'matched'), `Q${q} 짝이 아니면 다시 ? 로 뒤집힘`);

    // ③ 네 쌍 모두 맞추기 — 셋째 쌍까지 맞춘 뒤 바둑판을 한 장 더 남겨 둔 채 찍는다
    for (let g = 0; g < 4; g += 1) {
      const before = await cardsInfo();
      if (before.find((c) => c.id === `en-${g}`)?.state === 'matched') continue;
      if (g === 3) {
        const greenCount = before.filter((c) => c.state === 'matched').length;
        if (q === 1) {
          log(greenCount === 6, 'Q1 세 쌍(6장)까지 초록 고정', `${greenCount}장`);
          const mid = await dialogText();
          log(/3 \/ 4쌍/.test(mid), 'Q1 진행도 3 / 4쌍', '');
          await page.screenshot({ path: path.join(OUT, 'flip-05-three-pairs.png') });
        }
      }
      await clickCard(`en-${g}`);
      await page.waitForTimeout(350);
      await clickCard(`ko-${g}`);
      await page.waitForTimeout(350);
      if (g === 0 && q === 1) await page.screenshot({ path: path.join(OUT, 'flip-04-first-pair.png') });
    }
    await page.waitForTimeout(500);
    const matched = (await cardsInfo()).filter((c) => c.state === 'matched');
    const text = await dialogText();
    const solved = /정답!/.test(text);
    log(solved, `Q${q} 4쌍 완성 → 정답 처리`, solved ? '' : text.slice(0, 160));
    if (q === 1 && solved) await page.screenshot({ path: path.join(OUT, 'flip-06-correct.png') });
    void matched;

    // ④ 다음 문제 / 결과 보기
    const next = page.getByTestId('game-next');
    if (await next.count()) {
      await next.click({ force: true });
      await page.waitForTimeout(700);
    }
  }

  const finalText = await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
  const done = /체험 결과|게임 끝!|게임 종료/.test(finalText);
  log(done, '5문항 완주 후 결과 화면', done ? '' : finalText.slice(0, 200));
  await page.screenshot({ path: path.join(OUT, 'flip-07-result.png') });
} catch (e) {
  log(false, '스크립트 실행', e?.message || String(e));
  await page.screenshot({ path: path.join(OUT, 'flip-error.png') }).catch(() => {});
}

await browser.close();

const uniqErrors = [...new Set(consoleErrors)];
// 알려진 것(익명 로그인 signUp 403 — localhost 에서 Firebase 키의 리퍼러 제한으로 나던 것)은 따로 표기한다.
const isSignUp = (e) => /identitytoolkit\.googleapis\.com\/v1\/accounts:signUp/.test(e);
const signUpNoise = uniqErrors.some(isSignUp);
const bare403 = (e) => {
  if (!signUpNoise) return false;
  const body = e.includes(' :: ') ? e.split(' :: ').slice(1).join(' :: ') : e;
  return /Failed to load resource: the server responded with a status of 403/.test(body) && !/https?:/.test(body);
};
// Firestore 실시간 리스너는 페이지를 닫거나 이동할 때 연결이 끊기며 ERR_ABORTED 가 남는다 — 오류가 아니다.
const firestoreTeardown = (e) => /REQFAIL https:\/\/firestore\.googleapis\.com\/.*net::ERR_ABORTED/.test(e);
const knownNoise = uniqErrors.filter((e) => isSignUp(e) || bare403(e) || firestoreTeardown(e));
const realErrors = uniqErrors.filter((e) => !isSignUp(e) && !bare403(e) && !firestoreTeardown(e));
log(realErrors.length === 0, '콘솔 오류 0건(익명 로그인 403 제외)', realErrors.slice(0, 6).join(' || '));
if (knownNoise.length) console.log(`(알려진 소음 ${knownNoise.length}건: identitytoolkit accounts:signUp 403 — 게임 화면과 무관)`);
const failed = results.filter((r) => !r.ok);
console.log(`\n=== 결과: ${results.length - failed.length}/${results.length} 통과 · 콘솔 오류 ${realErrors.length}건(+알려진 ${knownNoise.length}) ===`);
fs.writeFileSync(path.join(OUT, 'flip-result.json'), JSON.stringify({ base: BASE, results, consoleErrors: uniqErrors }, null, 2));
process.exit(failed.length ? 1 : 0);
