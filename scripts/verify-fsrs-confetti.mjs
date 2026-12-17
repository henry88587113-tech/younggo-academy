/**
 * verify-fsrs-confetti.mjs — 로컬(dist) 검증
 *  ① 오답노트 FSRS 복습 배지 · 4버튼 평가 · 다음 복습일 갱신
 *  ② 게임 고득점/기기 신기록 폭죽 <canvas>
 *  ③ 콘솔 에러 0
 */
import playwright from '/workspace/tools/node_modules/playwright/index.js';
const { chromium } = playwright;
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:4190/younggo-academy/').replace(/\/?$/, '/');
const OUT = process.env.OUT || '/workspace/younggo-academy/captures-fsrs-1217';
fs.mkdirSync(OUT, { recursive: true });
const TAG = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
});
const ctx = await browser.newContext({ viewport: { width: 1000, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 200)}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 200)}`));
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url().slice(0, 160)}`); });

const log = (m) => console.log(m);
const ok = (name, pass, detail = '') => log(`${pass ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);

const now = Date.now();
const WRONG_ITEMS = [
  {
    key: 'GAME-006::apple::사과', gameType: 'GAME-006', prompt: 'apple', userAnswer: '배',
    correct: '사과', explanation: 'apple = 사과', emoji: '🎯', image: '',
    choices: ['사과', '배', '포도', '귤'], createdAt: now - 86400000 * 3, lastAt: now - 86400000 * 3, wrongCount: 1,
  },
  {
    key: 'GAME-006::banana::바나나', gameType: 'GAME-006', prompt: 'banana', userAnswer: '사과',
    correct: '바나나', explanation: 'banana = 바나나', emoji: '🎯', image: '',
    choices: ['사과', '바나나', '수박', '딸기'], createdAt: now - 86400000 * 2, lastAt: now - 86400000 * 2, wrongCount: 2,
  },
  {
    // 보기가 없는 항목 → 플래시카드(4버튼) 경로
    key: 'GAME-002::library::도서관', gameType: 'GAME-002', prompt: '도서관', userAnswer: '(무응답)',
    correct: 'library', explanation: 'library = 도서관', emoji: '🔤', image: '',
    choices: [], createdAt: now - 86400000, lastAt: now - 86400000, wrongCount: 1,
  },
];

await ctx.addInitScript(([items]) => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v2', 'student');
    localStorage.setItem('playon_wrong_notebook_v1', JSON.stringify(items));
    localStorage.removeItem('playon_fsrs_cards_v1');
    localStorage.removeItem('playon_game_best_v1');
  } catch (e) { /* noop */ }
}, [WRONG_ITEMS]);

/* ─── ① 오답노트 FSRS ───────────────────────────────────────── */
await page.goto(`${BASE}#/wrong-notebook`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="fsrs-due-badge"]', { timeout: 40000 });
await page.waitForTimeout(1500);
const dueText = (await page.getByTestId('fsrs-due-count').innerText().catch(() => '')).trim();
ok('FSRS 배지 — 오늘 복습할 문제 수', dueText === '3', `배지=${dueText}`);
await page.screenshot({ path: path.join(OUT, `fsrs-01-list-${TAG}.png`), fullPage: true });

await page.getByTestId('fsrs-start-review').click();
await page.waitForSelector('[data-testid="wrong-review-quiz"]', { timeout: 20000 });
await page.waitForTimeout(600);

const first = { correct: '', prompt: '' };
const promptsSeen = [];
for (let step = 0; step < 3; step += 1) {
  const prompt = (await page.getByTestId('wrong-review-prompt').innerText()).trim();
  promptsSeen.push(prompt);
  const choices = page.locator('[data-testid^="wrong-review-option-"]');
  const hasChoices = (await choices.count()) > 0;
  if (hasChoices) {
    const texts = await choices.allInnerTexts();
    const answer = WRONG_ITEMS.find((it) => it.prompt === prompt)?.correct || '';
    const idx = texts.findIndex((t) => t.includes(answer));
    await choices.nth(idx >= 0 ? idx : 0).click();
    await page.waitForSelector('[data-testid="fsrs-next-review"]', { timeout: 15000 });
    const nextLine = (await page.getByTestId('fsrs-next-review').innerText()).trim();
    if (!first.correct) {
      first.correct = `${prompt} → ${nextLine}`;
      ok('MCQ 정답 자동 평가 뒤 다음 복습일 표시', /일 뒤|오늘|지금/.test(nextLine), nextLine);
      await page.screenshot({ path: path.join(OUT, `fsrs-02-mcq-graded-${TAG}.png`), fullPage: true });
    }
  } else {
    await page.getByTestId('wrong-review-reveal').click();
    await page.waitForSelector('[data-testid="fsrs-grade-buttons"]', { timeout: 15000 });
    const grades = await page.locator('button[data-testid^="fsrs-grade-"]').allInnerTexts();
    ok('플래시카드 4버튼(다시/어려움/좋음/쉬움)', grades.length === 4, grades.join(' | ').replace(/\n/g, ' '));
    await page.screenshot({ path: path.join(OUT, `fsrs-03-4buttons-${TAG}.png`), fullPage: true });
    await page.getByTestId('fsrs-grade-good').click();
    await page.waitForSelector('[data-testid="fsrs-next-review"]', { timeout: 15000 });
    const nextLine = (await page.getByTestId('fsrs-next-review').innerText()).trim();
    ok('좋음 평가 뒤 다음 복습일 표시', /일 뒤/.test(nextLine), nextLine);
    await page.screenshot({ path: path.join(OUT, `fsrs-04-flash-good-${TAG}.png`), fullPage: true });
  }
  await page.getByTestId('wrong-review-next').click();
  await page.waitForTimeout(700);
  if (await page.getByTestId('wrong-review-done').count()) break;
}
const doneVisible = (await page.getByTestId('wrong-review-done').count()) > 0;
ok('복습 결과 화면 도달', doneVisible);
if (doneVisible) {
  const nextPanel = (await page.getByTestId('fsrs-done-next').innerText().catch(() => '')).replace(/\n/g, ' ');
  ok('결과 화면 — 가장 빠른 다음 복습', nextPanel.length > 0, nextPanel);
  await page.screenshot({ path: path.join(OUT, `fsrs-05-done-${TAG}.png`), fullPage: true });
}
const fsrsStore = await page.evaluate(() => localStorage.getItem('playon_fsrs_cards_v1'));
ok('FSRS 카드 localStorage 저장', !!fsrsStore && /"reps"/.test(fsrsStore), (fsrsStore || '').slice(0, 130));
const remain = await page.evaluate(() => JSON.parse(localStorage.getItem('playon_wrong_notebook_v1') || '[]').length);
ok('복습 뒤 오답노트 유지(졸업 전)', remain === 3, `남은 항목 ${remain}`);

await page.getByText('오답노트로 돌아가기').click();
await page.waitForSelector('[data-testid="fsrs-due-badge"]', { timeout: 15000 });
await page.waitForTimeout(800);
const dueAfter = (await page.getByTestId('fsrs-due-count').innerText().catch(() => '')).trim();
const nextLabel = (await page.getByTestId('fsrs-next-label').innerText().catch(() => '')).trim();
ok('복습 뒤 배지 0개 + 다음 복습일 안내', dueAfter === '0' && /다음 복습/.test(nextLabel), `배지=${dueAfter} · ${nextLabel}`);
await page.screenshot({ path: path.join(OUT, `fsrs-06-list-after-${TAG}.png`), fullPage: true });

/* ─── ② 게임 폭죽 ─────────────────────────────────────────── */
// 이전 기록을 0%로 심어 두면 다음 판은 무조건 '신기록' → 폭죽
await page.evaluate(() => {
  localStorage.setItem('playon_game_best_v1', JSON.stringify({
    'GAME-006::중등': { accuracy: 0, correct: 0, total: 10, at: Date.now() - 1000 },
  }));
});
await page.goto(`${BASE}#/student/games/GAME-006`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);
const levelBtn = page.locator('button', { hasText: /중등/ }).first();
if (await levelBtn.count()) {
  await levelBtn.click();
  await page.waitForTimeout(6000);
}
await page.waitForSelector('[data-testid="game-stage"]', { timeout: 30000 }).catch(() => {});
ok('게임 시작(단어 뜻 객관식)', (await page.locator('[data-testid="game-stage"]').count()) > 0);

for (let i = 0; i < 14; i += 1) {
  if (await page.getByTestId('game-result').count()) break;
  const opt = page.locator('[data-testid="game-stage"] button').filter({ hasText: /.*/ });
  // 보기 버튼(.gopt) 중 첫 번째를 고른다
  const choice = page.locator('button.gopt, [data-testid^="game-option-"]').first();
  if (await choice.count()) {
    await choice.click().catch(() => {});
  } else {
    const any = page.locator('[data-testid="game-stage"] button:visible').first();
    if (await any.count()) await any.click().catch(() => {});
  }
  await page.waitForTimeout(700);
  const next = page.locator('button:visible').filter({ hasText: /다음 문제|결과 보기/ }).first();
  if (await next.count()) { await next.click().catch(() => {}); await page.waitForTimeout(900); }
}
const resultShown = (await page.getByTestId('game-result').count()) > 0;
ok('게임 결과 화면 도달', resultShown);
const canvas = await page.evaluate(() => document.querySelectorAll('canvas').length);
const resultText = (await page.getByTestId('game-result').innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 400);
const bestStore = await page.evaluate(() => localStorage.getItem('playon_game_best_v1'));
log(`RESULT TEXT: ${resultText}`);
log(`BEST STORE: ${bestStore}`);
const badge = (await page.getByTestId('game-best-badge').innerText().catch(() => '')).trim();
ok('폭죽 <canvas> 생성', canvas > 0, `canvas ${canvas}개`);
ok('기기 신기록 배지', badge.length > 0, badge);
await page.screenshot({ path: path.join(OUT, `confetti-01-game-result-${TAG}.png`) });

/* ─── ③ 콘솔 에러 ─────────────────────────────────────────── */
log(`콘솔 에러 ${errors.length}건`);
errors.slice(0, 8).forEach((e) => log('  ' + e));
ok('콘솔 에러 0건', errors.length === 0);

fs.writeFileSync(path.join(OUT, `result-${TAG}.json`), JSON.stringify({ dueText, dueAfter, nextLabel, promptsSeen, canvas, badge, errors }, null, 2));
await browser.close();
