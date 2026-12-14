/**
 * e2e-escape-missions.mjs — 플레이온 방탈출 미니게임 실플레이 검수 (로컬 dist 또는 라이브)
 *
 *   node tests/e2e-escape-missions.mjs [코스]
 *   BASE_URL=https://henry88587113-tech.github.io/younggo-academy/ node tests/e2e-escape-missions.mjs 중등
 *
 * · 화면의 검수용 API(window.playonEscape)로 미로·다음 칸·문제 상태를 읽어, 잠긴 문을 하나씩
 *   찾아가 영어 타이핑(⌨️)·문장 나열(🧩)·4지선다를 실제로 풀고, 마지막 문의 보스 미션(👑 3~5문제 연속)을
 *   진행도까지 클리어하는지 확인한다.
 * · 오답 5초 잠금·보스 오답 시 진행도 0 복귀도 한 번씩 확인하고, 콘솔 에러 0건을 본다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = process.env.SHOTS || path.resolve('shots');
fs.mkdirSync(SHOTS, { recursive: true });
const COURSES = process.argv[2] ? [process.argv[2]] : ['초등', '중등', '고등', '수능'];
const LIVE = process.env.BASE_URL || '';
const ROUTE = process.env.ROUTE || '#/escape';

const BASE_PATH = '/younggo-academy';
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain',
};
const server = LIVE ? null : http.createServer((req, res) => {
  let clean = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  if (clean.startsWith(BASE_PATH)) clean = clean.slice(BASE_PATH.length) || '/';
  let file = path.join(DIST, clean === '/' ? 'index.html' : clean);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
if (server) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = LIVE
  ? LIVE.replace(/\/+$/, '')
  : `http://127.0.0.1:${server.address().port}${BASE_PATH}`;
console.log(`대상: ${base}${ROUTE}`);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };
/** 보기 버튼 텍스트에는 번호 배지가 붙는다 ("1 apple") → 번호를 떼고 비교한다 */
const normOpt = (t) => String(t).replace(/^\s*\d+\s*/, '').replace(/\s+/g, ' ').trim();

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});

for (const course of COURSES) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, locale: 'ko-KR' });
  const page = await ctx.newPage();
  // 캔버스 깜박임 계측 — canvas.width 에 값이 다시 대입되면 캔버스가 지워진다.
  await page.addInitScript(() => {
    window.__canvasResets = 0;
    const desc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
    Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
      configurable: true,
      get() { return desc.get.call(this); },
      set(v) { window.__canvasResets += 1; desc.set.call(this, v); },
    });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/ERR_FAILED|ERR_BLOCKED|firestore|identitytoolkit|net::|Failed to load resource/i.test(text)) return;
    errors.push(text);
  });

  await page.goto(`${base}/${ROUTE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-setup"]', { timeout: 60000 }).catch(() => {});
  if (!(await page.locator('[data-testid="escape-setup"]').count())) {
    // 학생 화면(StudentEscape)은 설정 화면이 바로 나오지 않을 수 있어 본문 확인용으로 남긴다
    check(`${course}: 설정 화면 열림`, false, 'escape-setup 없음');
    await ctx.close();
    continue;
  }
  await page.click(`[data-testid="escape-course-${course}"]`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${SHOTS}/playon-setup-${course}.png` });
  await page.click('[data-testid="escape-solo-start"]');
  await page.waitForSelector('[data-testid="escape-play"]', { timeout: 20000 });
  await page.waitForTimeout(3600);
  await page.evaluate(() => { window.__canvasResets = 0; });
  await page.waitForTimeout(4000);
  const canvasResets = await page.evaluate(() => window.__canvasResets);
  check(`[${course}] 미로 캔버스 재초기화 없음`, canvasResets <= 2, `4초 동안 ${canvasResets}회`);

  const plan = await page.evaluate(() => window.playonEscape.missionPlan());
  console.log(`\n── ${course}: 미션 배치 ${plan.join(' · ')}`);
  check(`[${course}] 마지막 문이 보스`, plan[plan.length - 1] === 'boss');
  check(`[${course}] 타이핑·나열 문 포함`, plan.includes('typing') && plan.includes('order'));

  const seen = new Set();
  const progress = [];
  let nfcTested = false;
  let wrongTested = false;
  let bossWrongTested = false;
  let guard = 0;

  const answerQuiz = async () => {
    const st = await page.evaluate(() => window.playonEscape.state());
    const quiz = st.quiz;
    if (!quiz) return null;
    seen.add(quiz.type);
    if (quiz.type === 'typing') {
      const nfd = String(quiz.answer).normalize('NFD');
      if (!nfcTested && nfd !== quiz.answer) {
        nfcTested = true;
        await page.fill('[data-testid="escape-quiz-typing-input"]', nfd);
        await page.click('[data-testid="escape-quiz-submit"]');
        await page.waitForTimeout(500);
        const res = (await page.textContent('[data-testid="escape-quiz-result"]').catch(() => '')).replace(/\s+/g, ' ').trim();
        check(`[${course}] 자모 분리(NFD) 입력도 정답`, /정답/.test(res), res.slice(0, 60));
        return { ...quiz, nfdChecked: true };
      }
      await page.fill('[data-testid="escape-quiz-typing-input"]', quiz.answer);
      await page.click('[data-testid="escape-quiz-submit"]');
    } else if (quiz.type === 'order') {
      const want = String(quiz.answer).replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);
      for (const word of want) {
        const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
        const n = await chips.count();
        let picked = -1;
        for (let i = 0; i < n; i += 1) {
          const text = (await chips.nth(i).textContent()).trim().replace(/[.,!?;:]/g, '');
          if (text === word) { picked = i; break; }
        }
        if (picked < 0) return { ok: false, reason: `chip ${word} 없음` };
        await chips.nth(picked).click();
      }
      await page.click('[data-testid="escape-quiz-submit"]');
    } else {
      const opts = page.locator('[data-testid^="escape-quiz-option-"]');
      const texts = await opts.allTextContents();
      const i = texts.findIndex((t) => normOpt(t) === normOpt(quiz.answer));
      if (i < 0) return { ok: false, reason: `보기에 정답 없음 (${quiz.type} / ${JSON.stringify(texts)} / 정답 ${quiz.answer})` };
      await opts.nth(i).click();
    }
    return quiz;
  };

  while (guard < 500) {
    guard += 1;
    if (await page.locator('[data-testid="escape-quiz"]').count()) {
      const st = await page.evaluate(() => window.playonEscape.state());
      const quiz = st.quiz;
      if (!quiz) { await page.waitForTimeout(200); continue; }

      if (!wrongTested && !quiz.boss && (!LIVE || course === '중등')) {
        wrongTested = true;
        if (quiz.type === 'typing') {
          await page.fill('[data-testid="escape-quiz-typing-input"]', 'zzz-wrong');
          await page.click('[data-testid="escape-quiz-submit"]');
        } else if (quiz.type === 'order') {
          const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
          const n = await chips.count();
          for (let i = n - 1; i >= 0; i -= 1) await chips.nth(i).click();
          await page.click('[data-testid="escape-quiz-submit"]');
        } else {
          const opts = page.locator('[data-testid^="escape-quiz-option-"]');
          const texts = await opts.allTextContents();
          const i = texts.findIndex((t) => normOpt(t) !== normOpt(quiz.answer));
          await opts.nth(Math.max(0, i)).click();
        }
        await page.waitForTimeout(400);
        const res = (await page.textContent('[data-testid="escape-quiz-feedback"]').catch(() => '')).replace(/\s+/g, ' ').trim();
        check(`[${course}] 오답 처리(${quiz.type})`, /아쉬워요|5초/.test(res), res.slice(0, 50));
        await page.screenshot({ path: `${SHOTS}/playon-wrong-${course}.png` });
        await page.waitForTimeout(2600);
        const dir = await page.evaluate(() => {
          const s2 = window.playonEscape.state();
          const lvl = window.playonEscape.level();
          const next = lvl.doors.find((d) => !s2.opened.includes(d.id));
          return next ? window.playonEscape.nextStep({ x: next.x, y: next.y }) : null;
        });
        if (dir) {
          await page.keyboard.press(KEY[dir]);
          await page.waitForTimeout(200);
          const notice = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
          check(`[${course}] 오답 뒤 잠금 안내`, /초|잠겼/.test(notice), notice.slice(0, 40));
        }
        await page.waitForTimeout(5200);
        const leftover = (await page.textContent('[data-testid="escape-notice"]').catch(() => '')).trim();
        check(`[${course}] 잠금 안내가 5초 뒤 사라짐`, !/잠겼/.test(leftover), leftover.slice(0, 40));
        continue;
      }

      if (quiz.boss && course === '중등' && (quiz.streak || 0) === 2 && !bossWrongTested) {
        bossWrongTested = true;
        if (quiz.type === 'typing') {
          await page.fill('[data-testid="escape-quiz-typing-input"]', 'zzz-wrong');
          await page.click('[data-testid="escape-quiz-submit"]');
        } else if (quiz.type === 'order') {
          const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
          const n = await chips.count();
          for (let i = n - 1; i >= 0; i -= 1) await chips.nth(i).click();
          await page.click('[data-testid="escape-quiz-submit"]');
        } else {
          const opts = page.locator('[data-testid^="escape-quiz-option-"]');
          const texts = await opts.allTextContents();
          const i = texts.findIndex((t) => normOpt(t) !== normOpt(quiz.answer));
          await opts.nth(Math.max(0, i)).click();
        }
        await page.waitForTimeout(400);
        const res = (await page.textContent('[data-testid="escape-quiz-feedback"]').catch(() => '')).replace(/\s+/g, ' ').trim();
        check(`[${course}] 보스 오답 → 진행도 0`, /보스 미션 실패/.test(res), res.slice(0, 50));
        await page.screenshot({ path: `${SHOTS}/playon-boss-wrong-${course}.png` });
        await page.waitForTimeout(2600);
        await page.waitForTimeout(5300);
        const dir = await page.evaluate(() => {
          const s2 = window.playonEscape.state();
          const lvl = window.playonEscape.level();
          const next = lvl.doors.find((d) => !s2.opened.includes(d.id));
          return next ? window.playonEscape.nextStep({ x: next.x, y: next.y }) : null;
        });
        if (dir) await page.keyboard.press(KEY[dir]);
        await page.waitForTimeout(400);
        continue;
      }

      if (quiz.boss && (quiz.streak || 0) === 0) await page.screenshot({ path: `${SHOTS}/playon-boss-${course}.png` });
      if (!quiz.boss && !fs.existsSync(`${SHOTS}/playon-quiz-${quiz.type}-${course}.png`)) {
        await page.screenshot({ path: `${SHOTS}/playon-quiz-${quiz.type}-${course}.png` });
      }
      const out = await answerQuiz();
      if (!out || out.ok === false) { check(`[${course}] 문제 풀이`, false, out?.reason || '상태 없음'); break; }
      await page.waitForTimeout(400);
      const res = (await page.textContent('[data-testid="escape-quiz-feedback"]').catch(() => '')).replace(/\s+/g, ' ').trim();
      if (!out?.nfdChecked && !/정답|보스 미션 성공/.test(res)) check(`[${course}] ${quiz.type} 채점`, false, res.slice(0, 60));
      if (quiz.boss) {
        const p = await page.locator('[data-testid="escape-quiz-boss-progress"]').first().getAttribute('data-streak').catch(() => null);
        progress.push(Number(p));
        if (Number(p) === 2) await page.screenshot({ path: `${SHOTS}/playon-boss-progress-${course}.png` });
      }
      await page.waitForTimeout(quiz.boss ? 1500 : 1300);
      continue;
    }

    if (await page.locator('[data-testid="escape-result"]').count()) break;

    const state = await page.evaluate(() => window.playonEscape.state());
    const lvl = await page.evaluate(() => window.playonEscape.level());
    if (!lvl) { await page.waitForTimeout(200); continue; }
    const next = lvl.doors.find((d) => !state.opened.includes(d.id)) || lvl.exit;
    const dir = await page.evaluate((t) => window.playonEscape.nextStep(t), { x: next.x, y: next.y });
    if (dir) await page.keyboard.press(KEY[dir]);
    await page.waitForTimeout(140);
  }

  await page.waitForTimeout(1500);
  const finished = await page.locator('[data-testid="escape-result"]').count();
  check(`[${course}] 탈출 완료 화면`, finished === 1);
  check(`[${course}] 타이핑 문 실제 출제`, seen.has('typing'));
  check(`[${course}] 문장 나열 문 실제 출제`, seen.has('order'));
  check(`[${course}] 보스 미션 클리어`, progress.length > 0 && progress[progress.length - 1] === Math.max(...progress), JSON.stringify(progress));
  check(`[${course}] 콘솔 에러 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
  if (finished) {
    await page.screenshot({ path: `${SHOTS}/playon-result-${course}.png` });
    console.log('   결과:', (await page.textContent('[data-testid="escape-result"]')).replace(/\s+/g, ' ').trim().slice(0, 120));
  }
  await ctx.close();
}

await browser.close();
if (server) server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? `❌ 실패 ${failed.length}건` : '✅ 전체 통과'} · 검사 ${results.length}항목`);
process.exit(failed.length ? 1 : 0);
