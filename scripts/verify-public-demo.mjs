/**
 * verify-public-demo.mjs — 로그인 없는 8종 게임 체험 + 본사 홈 문구 실브라우저 검증
 *
 *  · 본사 홈(#/) 390px 모바일 · 1440px 데스크톱
 *  · GAME-001 타이핑 5문항 완주, GAME-004 문장 배열 5문항 완주
 *  · 가맹점 공개 페이지(#/a/ACE-ENG) '1판 체험' 완주
 *  · Firestore 쓰기(GameSession/QuestionResult 등) 0건 확인
 *  · 콘솔 에러 0건 확인
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8099/younggo-academy/';
const OUT = '/workspace/battlelingo/captures';
const PREFIX = process.env.SHOT_PREFIX || 'playon-public-demo';
fs.mkdirSync(OUT, { recursive: true });

const COPY = '당신들이 사용하는 교재도';
const GAMES = ['GAME-001', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005', 'GAME-006', 'GAME-007', 'GAME-009'];

const results = [];
function log(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + detail : ''}`);
}

function watch(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on('pageerror', (err) => bucket.pageErrors.push(String(err).slice(0, 300)));
  page.on('request', (req) => {
    const url = req.url();
    if (!url.includes('firestore.googleapis.com') && !url.includes('identitytoolkit')) return;
    const method = req.method();
    if (method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE') {
      bucket.writes.push(`${method} ${url.replace('https://firestore.googleapis.com/v1/projects/playon-academy/databases/(default)/documents', '')}`);
    }
  });
}

async function answerTyping(page, wrong = 'zzz') {
  const dialog = page.locator('[data-testid="demo-trial-dialog"]');
  const input = dialog.locator('input[placeholder="영어 단어를 입력하세요"], input[placeholder="영어 문장을 입력하세요"]').first();
  await input.fill(wrong);
  await dialog.getByRole('button', { name: '정답 제출' }).click();
  await page.waitForTimeout(220);
  const correct = await page.getByText('정답!', { exact: true }).first().isVisible().catch(() => false);
  await dialog.getByRole('button', { name: /다음 문제|결과 보기/ }).first().click();
  await page.waitForTimeout(220);
  return correct;
}

async function answerOrder(page) {
  // 단어 카드를 앞에서부터 눌러 문장을 만든 뒤 제출 (정답 여부와 무관하게 완주)
  for (let k = 0; k < 4; k += 1) {
    const btn = page.locator('[data-testid="demo-trial-dialog"] button[class*="rounded-lg"][class*="border"]:not([disabled])').first();
    if ((await btn.count()) === 0) break;
    await btn.click();
    await page.waitForTimeout(80);
  }
  await page.locator('[data-testid="demo-trial-dialog"]').getByRole('button', { name: '정답 제출' }).click();
  await page.waitForTimeout(220);
  const correct = await page.getByText('정답!', { exact: true }).first().isVisible().catch(() => false);
  await page.locator('[data-testid="demo-trial-dialog"]').getByRole('button', { name: /다음 문제|결과 보기/ }).first().click();
  await page.waitForTimeout(220);
  return correct;
}

async function playRound(page, kind, tag) {
  let correctCount = 0;
  for (let i = 1; i <= 5; i += 1) {
    const counter = await page.locator('text=/^[1-5] \\/ 5$/').first().textContent().catch(() => '');
    if (kind === 'typing') correctCount += (await answerTyping(page)) ? 1 : 0;
    else correctCount += (await answerOrder(page)) ? 1 : 0;
    if (i < 5 && counter && !counter.includes(`${i} / 5`)) {
      // 진행 표시가 어긋나면 즉시 실패로 남긴다
      log(`${tag}: 진행 표시 ${i}/5`, false, `화면 표시 ${counter}`);
    }
  }
  await page.waitForTimeout(300);
  const resultVisible = await page.locator('[data-testid="demo-result"]').isVisible().catch(() => false);
  const scoreText = await page.locator('[data-testid="demo-correct-count"]').textContent().catch(() => '');
  const shown = parseInt(String(scoreText).replace(/[^0-9]/g, '').slice(0, 1) || '-1', 10);
  log(`${tag}: 결과 화면 도달`, resultVisible, `점수 표시 "${String(scoreText).trim()}"`);
  log(`${tag}: 채점 일치(정답 피드백 ${correctCount}건 = 결과 ${shown}점)`, shown === correctCount);
  return { resultVisible, correctCount, shown };
}

const browser = await chromium.launch();

/* ---------------- 1) 모바일 390px — 본사 홈 ---------------- */
{
  const bucket = { consoleErrors: [], pageErrors: [], writes: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  watch(page, bucket);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="hero-textbook-copy"]', { timeout: 40000 });
  await page.waitForTimeout(600);

  const hero = page.locator('[data-testid="hero-textbook-copy"]');
  log('모바일: 히어로 문구 "당신들이 사용하는 교재도 … 게임으로 가능"', (await hero.isVisible()) && (await hero.innerText()).includes(COPY), (await hero.innerText().catch(() => '')).replace(/\n/g, ' '));
  const heroBox = await hero.boundingBox();
  log('모바일: 히어로 문구가 첫 화면 안(스크롤 전)', !!heroBox && heroBox.y < 844, heroBox ? `y=${Math.round(heroBox.y)}` : 'no box');

  const section = page.locator('#public-demo');
  log('모바일: 8종 게임 체험 구간 존재', await section.isVisible());
  for (const code of GAMES) {
    const card = page.locator(`[data-testid="public-demo-card-${code}"]`);
    if (!(await card.count())) log(`모바일: 게임 카드 ${code}`, false);
  }
  log('모바일: 게임 카드 8개', (await page.locator('[data-testid^="public-demo-card-"]').count()) === 8);

  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-home.png`, fullPage: false });
  await page.locator('#public-demo').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-section.png`, fullPage: false });

  // GAME-001 타이핑 5문항 완주
  await page.locator('[data-testid="public-demo-card-GAME-001"]').click();
  await page.waitForTimeout(400);
  log('모바일: 체험 창 열림(GAME-001)', await page.locator('[data-testid="demo-trial-dialog"]').isVisible());
  await page.locator('[data-testid="demo-level-중등"]').click();
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-setup.png` });
  await page.locator('[data-testid="demo-start"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-game001.png` });
  const w0 = bucket.writes.length;
  const g1 = await playRound(page, 'typing', '모바일 GAME-001');
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-game001-result.png` });
  const w1 = bucket.writes.length;
  log('모바일 GAME-001: 체험 중 Firestore 쓰기 0건', w1 === w0, `쓰기 ${w1 - w0}건`);

  // GAME-004 문장 배열 5문항 완주
  await page.getByRole('button', { name: /다른 게임 해 보기/ }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-game-GAME-004"]').click();
  await page.locator('[data-testid="demo-start"]').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-game004.png` });
  const w2 = bucket.writes.length;
  const g4 = await playRound(page, 'order', '모바일 GAME-004');
  await page.screenshot({ path: `${OUT}/${PREFIX}-mobile-game004-result.png` });
  const w3 = bucket.writes.length;
  log('모바일 GAME-004: 체험 중 Firestore 쓰기 0건', w3 === w2, `쓰기 ${w3 - w2}건`);

  // 결과 창 닫기
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  log('모바일: 콘솔 에러 0건', bucket.consoleErrors.length === 0, bucket.consoleErrors.slice(0, 3).join(' | '));
  log('모바일: 페이지 예외 0건', bucket.pageErrors.length === 0, bucket.pageErrors.slice(0, 2).join(' | '));
  if (bucket.writes.length) console.log('  쓰기 후보:', bucket.writes.slice(0, 8));
  await ctx.close();
}

/* ---------------- 2) 데스크톱 1440px — 본사 홈 ---------------- */
{
  const bucket = { consoleErrors: [], pageErrors: [], writes: [] };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page, bucket);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="hero-textbook-copy"]', { timeout: 40000 });
  await page.waitForTimeout(600);
  const hero = page.locator('[data-testid="hero-textbook-copy"]');
  log('데스크톱: 히어로 문구 노출', (await hero.isVisible()) && (await hero.innerText()).includes(COPY));
  const hb = await hero.boundingBox();
  log('데스크톱: 히어로 문구 첫 화면 안', !!hb && hb.y < 900, hb ? `y=${Math.round(hb.y)}` : 'no box');
  await page.screenshot({ path: `${OUT}/${PREFIX}-desktop-home.png` });

  await page.locator('[data-testid="public-demo-card-GAME-001"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${PREFIX}-desktop-setup.png` });
  await page.locator('[data-testid="demo-start"]').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${PREFIX}-desktop-game001.png` });
  const w0 = bucket.writes.length;
  const r = await playRound(page, 'typing', '데스크톱 GAME-001');
  const w1 = bucket.writes.length;
  await page.screenshot({ path: `${OUT}/${PREFIX}-desktop-game001-result.png` });
  log('데스크톱 GAME-001: Firestore 쓰기 0건', w1 === w0, `쓰기 ${w1 - w0}건`);
  log('데스크톱: 콘솔 에러 0건', bucket.consoleErrors.length === 0, bucket.consoleErrors.slice(0, 3).join(' | '));
  await ctx.close();
}

/* ---------------- 3) 가맹점 공개 페이지 #/a/ACE-ENG ---------------- */
{
  const bucket = { consoleErrors: [], pageErrors: [], writes: [] };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  watch(page, bucket);
  await page.goto(`${BASE}#/a/ACE-ENG`, { waitUntil: 'load' });
  await page.waitForTimeout(4000);
  const bodyText = await page.locator('body').innerText().catch(() => '');
  const found = /ACE|에이스/.test(bodyText);
  log('가맹점: ACE-ENG 공개 페이지 로드', found, found ? '' : bodyText.slice(0, 80).replace(/\n/g, ' '));

  const btn = page.locator('[data-testid="academy-demo-GAME-004"]');
  if (await btn.count()) {
    await btn.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${PREFIX}-academy-games.png` });
    await btn.first().click();
    await page.waitForTimeout(500);
    const dialogOpen = await page.locator('[data-testid="demo-trial-dialog"]').isVisible();
    log('가맹점: 게임 카드 "1판 체험" → 체험 창', dialogOpen);
    if (dialogOpen) {
      const title = await page.locator('[data-testid="demo-trial-dialog"]').innerText();
      log('가맹점: 고른 게임(GAME-004)로 시작', /문장 어순 배열|GAME-004|5문항/.test(title));
      await page.locator('[data-testid="demo-start"]').click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/${PREFIX}-academy-game004.png` });
      const w0 = bucket.writes.length;
      const r = await playRound(page, 'order', '가맹점 GAME-004');
      await page.screenshot({ path: `${OUT}/${PREFIX}-academy-game004-result.png` });
      const w1 = bucket.writes.length;
      log('가맹점 GAME-004: Firestore 쓰기 0건(상담 신청 전)', w1 - w0 === 0 || bucket.writes.every((w) => w.includes('ContactInquiry')), `쓰기 ${w1 - w0}건`);
    }
  } else {
    log('가맹점: "1판 체험" 버튼 존재', false, '버튼을 찾지 못함');
  }
  log('가맹점: 콘솔 에러 0건', bucket.consoleErrors.length === 0, bucket.consoleErrors.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
if (failed.length) {
  console.log('실패 항목:');
  failed.forEach((f) => console.log(' -', f.name, f.detail));
}
console.log(failed.length === 0 ? 'ALL_OK' : 'HAS_FAIL');
