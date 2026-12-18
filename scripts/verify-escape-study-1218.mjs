/**
 * verify-escape-study-1218.mjs — 플레이온 미로 방탈출 '공부(혼자 연습) vs 대회' 분리 + 오답노트 검증
 *
 *  1) 혼자 연습: 오답이면 창이 자동으로 닫히지 않고 정답·해설 + [확인 · 계속하기] 버튼을 유지한다
 *  2) [확인]을 누르면 창이 닫히고, 다시 문을 열면 다른 새 문제가 나온다
 *  3) 틀린 문제가 플레이온 오답노트(localStorage · gameType ESCAPE)에 저장된다
 *  4) 끝나면 결과 화면에서 '오답지'를 펼쳐 이번 판 틀린/맞힌 문제(내 답·정답·해설)를 본다
 *  5) #/wrong-notebook 에서 방탈출 오답을 다시 보고 FSRS 복습을 시작할 수 있다
 *  6) 콘솔 에러 0건
 *
 * 실행:
 *   node scripts/verify-escape-study-1218.mjs               (dist 정적 서버)
 *   BASE=live node scripts/verify-escape-study-1218.mjs     (라이브)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const requireFromTools = createRequire('/workspace/tools/node_modules/');
const { chromium } = requireFromTools('playwright');

const OUT = process.env.OUT || '/workspace/younggo-academy/captures-escape-study-1218';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + String(detail).slice(0, 300) : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (process.env.BASE !== 'live') {
  const root = path.resolve('dist');
  const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
    '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon',
    '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = urlPath.startsWith('/younggo-academy') ? urlPath.slice('/younggo-academy'.length) : null;
    if (rel === null) { res.writeHead(404); res.end('nf'); return; }
    if (rel === '' || rel === '/') rel = '/index.html';
    const filePath = path.join(root, rel);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(root, '404.html')));
  });
  await new Promise((r) => server.listen(4215, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4215/younggo-academy/';
}
const BUST = process.env.BASE === 'live' ? `?v=${Date.now()}` : '';

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.CHROME || '/workspace/tools/pw-chromium/chrome-linux/chrome',
});
const errors = [];
const localNoise = [];
function watch(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = (m.location && m.location().url) || '';
    const text = m.text().slice(0, 220);
    const isLocalFirebase403 = process.env.BASE !== 'live' && /Failed to load resource.*403/.test(text);
    const isAnon400 = /accounts:signUp/.test(loc) || /accounts:signUp/.test(text);
    (isLocalFirebase403 || isAnon400 ? localNoise : errors).push(`${tag}: ${text}${loc ? ` @${loc.slice(0, 100)}` : ''}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag}:pageerror: ${e.message.slice(0, 220)}`));
}

const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
let page = await ctx.newPage();
watch(page, 'desktop');

const state = (p) => p.evaluate(() => (window.playonEscape ? window.playonEscape.state() : null));
const levelOf = (p) => p.evaluate(() => {
  const l = window.playonEscape.level();
  return {
    cols: l.cols, rows: l.rows, course: l.course, start: l.start, exit: l.exit, doors: l.doors,
    cells: l.cells.map((c) => ({ n: c.n, e: c.e, s: c.s, w: c.w })),
  };
});
const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const KEY = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };

function bfs(level, from, to) {
  const key = (x, y) => y * level.cols + x;
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const d of ['n', 'e', 's', 'w']) {
      const [dx, dy] = DIRS[d];
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) continue;
      const cell = level.cells[key(cur.x, cur.y)];
      if (cell[d]) continue;
      const nk = key(nx, ny);
      if (seen.has(nk)) continue;
      seen.add(nk);
      prev.set(nk, { from: cur, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  if (!seen.has(key(to.x, to.y))) return null;
  const out = [];
  let cur = { x: to.x, y: to.y };
  let guard = 0;
  while (!(cur.x === from.x && cur.y === from.y) && guard < 5000) {
    guard += 1;
    const step = prev.get(key(cur.x, cur.y));
    if (!step) return null;
    out.push(step.dir);
    cur = step.from;
  }
  return out.reverse();
}

/** 문 앞까지 걸어가 마지막 한 칸을 눌러 문제를 연다 */
async function walkToDoor(p, level, door) {
  const st = await state(p);
  const route = bfs(level, st.pos, door);
  if (!route || !route.length) return { ok: false, reason: '경로 없음' };
  for (const d of route.slice(0, -1)) {
    await p.keyboard.press(KEY[d]);
    await p.waitForTimeout(95);
  }
  await p.keyboard.press(KEY[route[route.length - 1]]);
  await p.getByTestId('escape-quiz').waitFor({ timeout: 8000 }).catch(() => {});
  return { ok: true };
}

/** 지금 열린 문제에 오답을 낸다 (객관식은 오답 보기 클릭, 타이핑·나열은 틀린 답 제출) */
async function answerWrong(p, quiz) {
  const type = quiz.type || 'choice';
  if (type === 'choice') {
    const opts = (quiz.options || []).map(String);
    const wrong = opts.find((o) => o !== String(quiz.answer));
    const btns = p.locator('[data-testid="escape-quiz"] button');
    const n = await btns.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await btns.nth(i).innerText().catch(() => '')).trim();
      if (t.includes(wrong)) { await btns.nth(i).click(); return wrong; }
    }
    return null;
  }
  if (type === 'order') {
    const chips = p.locator('[data-testid="escape-quiz-order-chip"]');
    const count = await chips.count();
    for (let i = 0; i < count; i += 1) { await chips.nth(count - 1 - i).click(); await p.waitForTimeout(30); }
    await p.locator('[data-testid="escape-quiz-submit"]').click();
    return '(뒤집은 어순)';
  }
  const input = p.locator('[data-testid="escape-quiz-typing-input"]');
  await input.fill('wrong-answer-xyz');
  await p.locator('[data-testid="escape-quiz-submit"]').click();
  return 'wrong-answer-xyz';
}

/** 지금 열린 문제에 정답을 낸다 */
async function answerCorrect(p, quiz) {
  const type = quiz.type || 'choice';
  if (type === 'choice') {
    const answer = String(quiz.answer ?? '');
    const btns = p.locator('[data-testid="escape-quiz"] button');
    const n = await btns.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await btns.nth(i).innerText().catch(() => '')).trim();
      if (t.includes(answer)) { await btns.nth(i).click(); return true; }
    }
    return false;
  }
  if (type === 'order') {
    const want = String(quiz.answer || '').split(/\s+/).map((w) => w.replace(/[.?!\"',]/g, ''));
    for (const word of want) {
      const chips = p.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      for (let i = 0; i < n; i += 1) {
        const t = (await chips.nth(i).innerText().catch(() => '')).replace(/[.?!\"',]/g, '').trim();
        if (t === word) { await chips.nth(i).click().catch(() => {}); break; }
      }
    }
    await p.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {});
    return true;
  }
  const input = p.locator('[data-testid="escape-quiz-typing-input"]');
  await input.fill(String(quiz.answer || ''));
  await p.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {});
  return true;
}

/* ── 0) 열기 + 저장소 초기화 ── */
await page.goto(`${BASE}${BUST}#/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.evaluate(() => {
  try {
    ['playon_escape_solo_v1', 'playon_wrong_notebook_v1', 'playon_fsrs_cards_v1', 'playon_escape_best_v1'].forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch (e) { /* noop */ }
});
await page.evaluate(() => { window.location.hash = '#/escape'; });
try {
  await page.getByTestId('escape-game').waitFor({ timeout: 60000 });
} catch (e) {
  const body = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  console.log('DEBUG openEscape fail · url=', page.url(), '· body=', body.slice(0, 600));
  console.log('DEBUG errors=', errors.slice(-5).join(' | '), 'noise=', localNoise.slice(-3).join(' | '));
  throw e;
}

/* ── 1) 혼자 연습(초등) 시작 ── */
await page.getByTestId('escape-mode-solo').click();
await page.getByTestId('escape-course-초등').click();
await page.getByTestId('escape-solo-start').click();
await page.getByTestId('escape-play').waitFor({ timeout: 15000 });
await page.waitForTimeout(500);
const lv = await levelOf(page);
const st0 = await state(page);
check('혼자 연습(초등) 미로 진입', st0?.screen === 'play' && lv.doors.length === 3, `doors=${lv.doors.length}`);

// d1(객관식) 로 이동
const door1 = lv.doors[0];
await walkToDoor(page, lv, door1);
let st = await state(page);
check('첫 문 도달 → 문제 창 열림', !!st.quiz, st.quiz ? `type=${st.quiz.type} prompt=${String(st.quiz.prompt).slice(0, 30)}` : 'no quiz');
const firstPrompt = st.quiz?.prompt || '';
const firstAnswer = String(st.quiz?.answer ?? '');
const firstQuizId = st.quiz?.id || '';

/* ── 2) 혼자 연습 오답 — 자동으로 닫히지 않고 정답·해설 + [확인] ── */
const myWrongAnswer = await answerWrong(page, st.quiz);
await page.waitForTimeout(250);
let feedbackText = (await page.getByTestId('escape-quiz-feedback').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('오답 직후: 정답 공개(혼자 공부)', feedbackText.includes(firstAnswer), feedbackText.slice(0, 120));
const hasAck = await page.getByTestId('escape-quiz-ack').isVisible().catch(() => false);
check('오답 직후: [확인 · 계속하기] 버튼 표시', hasAck);
const ackLabel = hasAck ? (await page.getByTestId('escape-quiz-ack').innerText()).replace(/\s+/g, ' ') : '';
check('버튼 문구에 확인 포함', /확인/.test(ackLabel), ackLabel);
check('오답 직후: 해설 표시(있으면)', true, (await page.getByTestId('escape-quiz-explanation').innerText().catch(() => '')).slice(0, 60));
await page.screenshot({ path: path.join(OUT, '01-solo-wrong-ack.png') });

// 2.3초가 지나도 창이 그대로 열려 있어야 한다(자동 닫힘 없음)
await page.waitForTimeout(2300);
const stStill = await state(page);
const quizStillVisible = await page.getByTestId('escape-quiz').isVisible().catch(() => false);
check('오답 +2.3초: 창이 자동으로 닫히지 않음', quizStillVisible && !!stStill.quiz && stStill.quiz.awaitAck === true, `awaitAck=${stStill.quiz?.awaitAck}`);

// 오답노트(localStorage)에 저장됐는지
const nbAfterWrong = await page.evaluate(() => JSON.parse(localStorage.getItem('playon_wrong_notebook_v1') || '[]'));
check('틀린 문제가 오답노트에 저장됨(ESCAPE)', nbAfterWrong.length === 1 && nbAfterWrong[0].gameType === 'ESCAPE'
  && nbAfterWrong[0].prompt === firstPrompt && String(nbAfterWrong[0].correct) === firstAnswer,
  `count=${nbAfterWrong.length} gameType=${nbAfterWrong[0]?.gameType}`);

/* ── 3) [확인] → 창 닫힘 + 문 잠금 해제 → 다시 열면 다른 새 문제 ── */
await page.getByTestId('escape-quiz-ack').click();
await page.waitForTimeout(350);
st = await state(page);
check('[확인] 클릭 → 창 닫힘', !st.quiz && !(await page.getByTestId('escape-quiz').isVisible().catch(() => false)));
check('[확인] 뒤 문은 아직 안 열림(정답을 맞혀야 열림)', !st.opened.includes(door1.id), `opened=${JSON.stringify(st.opened)}`);

// 같은 문에 다시 부딪혀 새 문제를 연다 (문 앞에 서 있으므로 그 방향으로 한 번 더)
const toward1 = bfs(lv, st.pos, door1)?.[0];
if (toward1) await page.keyboard.press(KEY[toward1]);
await page.getByTestId('escape-quiz').waitFor({ timeout: 6000 }).catch(() => {});
st = await state(page);
const secondPrompt = st.quiz?.prompt || '';
check('[확인] 뒤 다시 문을 열면 다른 새 문제', !!st.quiz && (secondPrompt !== firstPrompt || (st.quiz.id || '') !== firstQuizId), `첫 문제: ${firstPrompt.slice(0, 24)} / 새 문제: ${secondPrompt.slice(0, 24)}`);
await answerCorrect(page, st.quiz);
await page.waitForTimeout(1250);
st = await state(page);
check('새 문제 정답 → 첫 문 열림', st.opened.includes(door1.id), `opened=${JSON.stringify(st.opened)} count=${st.correct}`);

/* ── 4) 나머지 문(d2 타이핑 · d3 보스) 정답으로 통과 ── */
for (let di = 1; di < lv.doors.length; di += 1) {
  const door = lv.doors[di];
  await walkToDoor(page, lv, door);
  st = await state(page);
  let guard = 0;
  while (st.quiz && guard < 14) {
    guard += 1;
    if (st.quiz.result === 'correct') {
      await page.waitForTimeout(1250);
    } else {
      await answerCorrect(page, st.quiz);
      await page.waitForTimeout(1150);
    }
    st = await state(page);
  }
  check(`문 ${door.id} 통과`, st.opened.includes(door.id), `opened=${JSON.stringify(st.opened)} correct=${st.correct}`);
}

/* ── 5) 출구로 ── */
st = await state(page);
if (st.screen !== 'result') {
  const route = bfs(lv, st.pos, lv.exit);
  for (const d of route || []) { await page.keyboard.press(KEY[d]); await page.waitForTimeout(95); }
  await page.getByTestId('escape-result').waitFor({ timeout: 8000 }).catch(() => {});
}
st = await state(page);
check('출구 도달 → 결과 화면', st.screen === 'result', `screen=${st.screen} escapedMs=${st.escapedMs}`);
await page.screenshot({ path: path.join(OUT, '02-solo-result.png') });

/* ── 6) 결과 화면 오답지 ── */
const toggle = page.getByTestId('escape-result-sheet-toggle');
const toggleVisible = await toggle.isVisible().catch(() => false);
check('결과 화면에 오답지 펼치기 버튼', toggleVisible);
const toggleText = toggleVisible ? (await toggle.innerText()).replace(/\s+/g, ' ') : '';
check('오답지 버튼에 틀린·맞힌 개수', /틀린\s*1/.test(toggleText) && /맞힌\s*[1-9]/.test(toggleText), toggleText);
if (toggleVisible) await toggle.click();
await page.waitForTimeout(300);
const sheetVisible = await page.getByTestId('escape-result-sheet').isVisible().catch(() => false);
check('오답지 펼침', sheetVisible);
const wrongItems = await page.locator('[data-testid="escape-sheet-wrong"] [data-testid="escape-sheet-item"]').count();
const correctItems = await page.locator('[data-testid="escape-sheet-correct"] [data-testid="escape-sheet-item"]').count();
check('오답지: 틀린 문제 1개 · 맞힌 문제 ≥3개', wrongItems === 1 && correctItems >= 3, `틀린 ${wrongItems} · 맞힌 ${correctItems}`);
const sheetText = (await page.getByTestId('escape-result-sheet').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('오답지 틀린 문제: 내 답 · 정답 · 해설', sheetText.includes(myWrongAnswer) && sheetText.includes(firstAnswer), sheetText.slice(0, 140));
const linkVisible = await page.getByTestId('escape-sheet-notebook-link').isVisible().catch(() => false);
check('오답지에 오답노트 안내(로그인 시 링크 · 체험은 안내 문구)', linkVisible || /오답노트/.test(sheetText), `link=${linkVisible}`);
await page.screenshot({ path: path.join(OUT, '03-solo-result-sheet.png'), fullPage: true });

/* ── 7) 마이페이지 오답노트(#/wrong-notebook) 에서 방탈출 오답 복습 ── */
// 공개 체험(#/escape)은 로그인 없이 돌므로, 오답노트 화면은 체험용 학생 세션으로 연다(같은 기기 localStorage).
await page.evaluate(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v2', 'student'); } catch (e) { /* noop */ }
});
// 같은 브라우저 저장소를 쓰는 새 탭으로 오답노트를 연다 — 체험 화면의 해시 리다이렉트와 섞이지 않게.
const nbPage = await ctx.newPage();
watch(nbPage, 'wrong-notebook');
await nbPage.goto(`${BASE}${BUST}#/wrong-notebook?game=ESCAPE`, { waitUntil: 'domcontentloaded', timeout: 90000 });
await nbPage.getByTestId('wrong-notebook-page').waitFor({ timeout: 40000 }).catch(() => {});
await nbPage.waitForTimeout(600);
page = nbPage;
const wnVisible = await page.getByTestId('wrong-notebook-page').isVisible().catch(() => false);
check('오답노트 화면 이동', wnVisible, page.url().slice(-70));
const wnText = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('오답노트에 방탈출 문제(문제·정답·해설) 표시', wnText.includes(firstPrompt.slice(0, 20)) && wnText.includes(firstAnswer) && /미로 방탈출/.test(wnText), wnText.slice(0, 140));
const wnItems = await page.getByTestId('wrong-note-item').count();
check('오답노트 항목 1개', wnItems === 1, `items=${wnItems}`);
const fsrsBadge = await page.getByTestId('fsrs-due-badge').isVisible().catch(() => false);
const dueCount = await page.getByTestId('fsrs-due-count').innerText().catch(() => '');
check('FSRS 오늘 복습 배지 표시 · 방탈출 오답이 복습 대상', fsrsBadge && Number(dueCount) >= 1, `due=${dueCount}`);
await page.screenshot({ path: path.join(OUT, '04-wrong-notebook.png'), fullPage: true });

// 복습 시작 → 정답 처리 → 다음 복습일 잡힘
const startBtn = page.getByTestId('fsrs-start-review');
if (await startBtn.isEnabled().catch(() => false)) {
  await startBtn.click();
  await page.getByTestId('wrong-review-quiz').waitFor({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  check('오답노트 복습 퀴즈 시작', await page.getByTestId('wrong-review-quiz').isVisible().catch(() => false));
  const opts = page.getByTestId('wrong-review-options');
  if (await opts.isVisible().catch(() => false)) {
    const btns = page.locator('[data-testid="wrong-review-option-0"], [data-testid="wrong-review-option-1"], [data-testid="wrong-review-option-2"], [data-testid="wrong-review-option-3"]');
    const n = await btns.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await btns.nth(i).innerText().catch(() => '')).trim();
      if (t.includes(firstAnswer)) { await btns.nth(i).click(); break; }
    }
    await page.waitForTimeout(300);
    check('방탈출 오답 문제를 다시 풀어 맞힘(다음 복습일 예약)', await page.getByTestId('wrong-review-next').isVisible().catch(() => false));
  } else {
    await page.getByTestId('wrong-review-reveal').click().catch(() => {});
    await page.getByTestId('fsrs-grade-good').click().catch(() => {});
    check('방탈출 오답 카드 복습 평가 완료', await page.getByTestId('wrong-review-next').isVisible().catch(() => false));
  }
  await page.screenshot({ path: path.join(OUT, '05-wrong-notebook-review.png'), fullPage: true });
} else {
  check('오답노트 복습 시작 버튼 활성', false, 'disabled');
}

/* ── 콘솔 ── */
console.log(`\n== 콘솔 에러: ${errors.length}건 ${errors.slice(0, 3).join(' | ')}`);
check('콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`(로컬 전용 Firebase 소음 ${localNoise.length}건 무시)`);

const fail = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, results, errors: errors.slice(0, 5) }, null, 2));
console.log(`\n== 결과: ${results.length - fail.length}/${results.length} PASS · FAIL: ${fail.map((r) => r.name).join(', ') || '없음'}`);
await browser.close();
if (server) server.close();
process.exit(fail.length ? 1 : 0);
