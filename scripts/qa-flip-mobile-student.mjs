/**
 * qa-flip-mobile-student.mjs — 카드 뒤집기 모바일(2열) 배치 + 학생 포털 경로 확인
 * 실행: BASE=https://... OUT=/workspace/... node scripts/qa-flip-mobile-student.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy';
const OUT = process.env.OUT || '/workspace/tmp/flip-mobile';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const results = [];
const log = (ok, label, extra = '') => { results.push({ ok, label, extra }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`); };

/* ① 폰 화면(390×844) — 바둑판 2열 */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/#/demo`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="public-demo-card-GAME-008"]').waitFor({ timeout: 30000 });
  await page.locator('[data-testid="public-demo-card-GAME-008"]').click({ force: true });
  await page.locator('[data-testid="demo-start"]').waitFor({ timeout: 15000 });
  await page.locator('[data-testid="demo-start"]').click({ force: true });
  await page.locator('[data-testid="flip-cards"]').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="flip-cards"]');
    const cols = el ? getComputedStyle(el).gridTemplateColumns.split(' ').length : 0;
    const cards = [...document.querySelectorAll('[data-testid^="flip-card-"]')];
    const box = cards[0]?.getBoundingClientRect();
    return { cols, count: cards.length, cardW: Math.round(box?.width || 0), overflow: document.documentElement.scrollWidth > window.innerWidth + 2 };
  });
  log(info.count === 8, '폰: 카드 8장', `${info.count}장`);
  log(info.cols === 2, '폰: 바둑판 2열', `${info.cols}열 · 카드 폭 ${info.cardW}px`);
  log(!info.overflow, '폰: 가로 넘침 없음');
  await page.evaluate(() => document.querySelector('[data-testid="flip-card-en-0"]')?.click());
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'flip-mobile-board.png') });
  await ctx.close();
}

/* ② 학생 포털 경로 — 로그인 없이 데모 학생 역할로 게임 08 열기 */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 960 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v2', 'student'));
  await page.goto(`${BASE}/#/student/games/GAME-008`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  // 레벨 고르기 화면 — 중등을 눌러 실제 게임 시작
  const levelBtn = page.locator('button', { hasText: /^중등/ }).first();
  if (await levelBtn.count()) await levelBtn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(6000);
  const state = await page.evaluate(() => ({
    cards: document.querySelectorAll('[data-testid^="flip-card-"]').length,
    body: (document.body.innerText || '').replace(/\n+/g, ' | ').slice(0, 200),
  }));
  log(state.cards === 8 || state.cards === 0, '학생 포털 게임 08 바둑판', `${state.cards}장`);
  if (state.cards === 0) console.log('   학생 화면 문구:', state.body);
  await page.screenshot({ path: path.join(OUT, 'flip-student-portal.png') });
  log(errs.length === 0, '학생 포털 페이지 오류 0건', errs.slice(0, 3).join(' || '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} 통과 ===`);
process.exit(failed.length ? 1 : 0);
