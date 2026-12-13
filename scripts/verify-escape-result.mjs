/**
 * verify-escape-result.mjs — 방탈출 점수 표기(정답 100 · 오답 −25)와 결과 화면 검증
 *   초등 미로(문 3개)를 실제로 끝까지 풀어 결과 화면의 계산식을 확인한다.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4199/younggo-academy/';
const OUT = process.env.OUT || '/workspace/handoffs/🔧-플레이온-크로스-테스트-지적사항-8건-일괄-수정-및-배포/captures';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote', '--renderer-process-limit=1'],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(`${BASE}#/escape`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="escape-course-초등"]');
await page.click('[data-testid="escape-course-초등"]');
await page.click('[data-testid="escape-solo-start"]');
await page.waitForFunction(() => window.playonEscape && window.playonEscape.state().screen === 'play', null, { timeout: 20000 });
await sleep(500);

// 문 3개: 첫 문은 일부러 오답, 나머지는 정답 → 점수 계산 확인
async function walkTo(target) {
  await page.evaluate(async (t) => {
    const st = window.playonEscape;
    for (let i = 0; i < 600; i += 1) {
      const cur = st.state();
      if (cur.quiz) return;
      const dir = st.nextStep(t);
      if (!dir) return;
      st.move(dir);
      await new Promise((r) => setTimeout(r, 45));
    }
  }, target);
  await sleep(400);
}

const state = await page.evaluate(() => window.playonEscape.state());
const doors = await page.evaluate(() => window.playonEscape.level().doors);
let answered = 0;
for (const door of doors) {
  await walkTo({ x: door.x, y: door.y });
  const quiz = await page.evaluate(() => window.playonEscape.state().quiz);
  if (!quiz) continue;
  const wantWrong = answered === 0;
  const idx = quiz.options.findIndex((o) => (wantWrong ? o !== quiz.answer : o === quiz.answer));
  await page.click(`[data-testid="escape-quiz-option-${idx}"]`);
  await sleep(wantWrong ? 1200 : 1500);
  answered += 1;
  if (wantWrong) {
    // 5초 잠금이 풀린 뒤 같은 문에서 다시 도전
    await sleep(4800);
    await walkTo({ x: door.x, y: door.y });
    const again = await page.evaluate(() => window.playonEscape.state().quiz);
    if (again) {
      const rightIdx = again.options.findIndex((o) => o === again.answer);
      await page.click(`[data-testid="escape-quiz-option-${rightIdx}"]`);
      await sleep(1600);
    }
  }
}

// 탈출구로 이동
const exit = await page.evaluate(() => window.playonEscape.level().exit);
await walkTo({ x: exit.x, y: exit.y });
await sleep(1200);
const result = await page.evaluate(() => ({
  screen: window.playonEscape?.state?.().screen,
  detail: document.querySelector('[data-testid="escape-result-detail"]')?.innerText || '',
  score: document.querySelector('[data-testid="escape-result-score"]')?.innerText || '',
  doors: document.querySelector('[data-testid="escape-result-doors"]')?.innerText || '',
  intro: document.querySelector('[data-testid="escape-result"]')?.innerText?.split('\n').slice(0, 6).join(' / ') || '',
}));
console.log(JSON.stringify(result, null, 1));
await page.screenshot({ path: `${OUT}/11-escape-result.png` });
console.log('pageerrors:', errors.length);
await browser.close();
