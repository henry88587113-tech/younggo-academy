/**
 * verify-escape-ranking-1218.mjs — 플레이온 '🔑 방탈랭킹' 탭 · 방탈출 전용 기록 저장 검증
 *
 *  1) 학생 포털(#/student/escape)에서 초등 미로를 끝까지 탈출(초등 문 3개 + 보스) → 결과 화면에 '방탈랭킹 저장 완료' 표시
 *  2) 학생 랭킹(#/student/ranking)의 🔑 방탈랭킹 탭: 내 순위 카드 + Top 20 표(최단 탈출 시간·최고 점수·탈출 횟수),
 *     코스 필터(초등 → 수능 빈 상태), 기존 학원 전체 탭 무결성
 *  3) 원장 학원 랭킹(#/academy/ranking)의 🔑 방탈랭킹 탭: 같은 완주 기록이 코스별 표에 보임(최단 시간 빠른 순),
 *     코스 필터, 기존 학원 전체 탭 무결성
 *  4) 콘솔 에러 0건
 *
 * 실행:
 *   node scripts/verify-escape-ranking-1218.mjs              (dist 정적 서버 · 로컬 데모 DB)
 *   BASE=live node scripts/verify-escape-ranking-1218.mjs    (라이브)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const requireFromTools = createRequire('/workspace/tools/node_modules/');
const { chromium } = requireFromTools('playwright');

const LIVE = process.env.BASE === 'live';
const OUT = process.env.OUT || `/workspace/younggo-academy/captures-escape-ranking-1218${LIVE ? '-live' : '-local'}`;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + detail : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (!LIVE) {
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
  await new Promise((r) => server.listen(4216, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4216/younggo-academy/';
}
const BUST = LIVE ? `?v=${Date.now()}` : '';
const url = (hash) => `${BASE}${BUST}#${hash}`;

const CHROME_CANDIDATES = [
  process.env.CHROME,
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  '/workspace/tools/pw-chromium/chrome-linux/chrome',
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: CHROME || undefined,
});

const errors = [];
function watch(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text().slice(0, 220);
    // 로컬 정적 서버에서만 나는 Firebase 403(승인 도메인 아님)은 라이브에서는 0건이어야 한다.
    if (!LIVE && /Failed to load resource.*403/.test(text)) return;
    errors.push(`${tag}:c:${text}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag}:p:${e.message.slice(0, 220)}`));
}

async function newRoleCtx(viewport = { width: 1280, height: 900 }) {
  return browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
}
async function setRole(page, role) {
  // 공개 홈(#/)은 역할에 따라 리다이렉트하지 않으므로 거기서 역할 키만 바꾼다
  await page.goto(url('/'), { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate((r) => { try { localStorage.setItem('younggo_academy_demo_role_v2', r); } catch (e) { /* noop */ } }, role);
}

/* ---------------- 방탈출 완주 풀이 도우미 ---------------- */
async function walkTo(page, target) {
  await page.evaluate(async (t) => {
    const api = window.playonEscape;
    for (let i = 0; i < 1200; i += 1) {
      const cur = api.state();
      if (cur.screen !== 'play' || cur.quiz) return;
      if (cur.pos.x === t.x && cur.pos.y === t.y) return;
      const dir = api.nextStep(t);
      if (!dir) return;
      api.move(dir, true);
      await new Promise((r) => setTimeout(r, 35));
    }
  }, target);
  await page.waitForTimeout(220);
}

async function answerOnce(page, q) {
  if (q.type === 'typing') {
    await page.locator('[data-testid="escape-quiz-typing-input"]').fill(String(q.answer));
    await page.locator('[data-testid="escape-quiz-submit"]').click();
  } else if (q.type === 'order') {
    // 칩은 문장부호가 없는 단어 토큰이다 (정답 문장에는 마침표·물음표가 붙는다)
    const clean = (w) => String(w).replace(/^["'(']+|[.,!?;:"')]+$/g, '').trim();
    const words = String(q.answer).trim().split(/\s+/).map(clean).filter(Boolean);
    for (const w of words) {
      const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
      const texts = await chips.allInnerTexts();
      const idx = texts.findIndex((t) => clean(t) === w);
      if (idx < 0) break;
      await chips.nth(idx).click();
      await page.waitForTimeout(60);
    }
    await page.locator('[data-testid="escape-quiz-submit"]').click();
  } else {
    const opts = q.options || [];
    let idx = opts.findIndex((o) => String(o) === String(q.answer));
    if (idx < 0) idx = 0;
    await page.locator(`[data-testid="escape-quiz-option-${idx}"]`).click();
  }
  await page.waitForFunction(() => {
    const qq = window.playonEscape?.state?.().quiz;
    return !qq || qq.result === 'correct' || qq.result === 'wrong';
  }, null, { timeout: 6000 }).catch(() => {});
}

/** 열려 있는 퀴즈를 모두 정답으로 푼다(보스 미션이면 다음 문제가 이어서 나온다) */
async function solveOpenQuiz(page) {
  let answers = 0;
  for (let tick = 0; tick < 300; tick += 1) {
    const q = await page.evaluate(() => window.playonEscape?.state?.().quiz || null);
    if (!q) return { ok: true, answers };
    if (q.result === 'wrong') return { ok: false, answers, wrong: true };
    if (q.result === 'correct') { await page.waitForTimeout(100); continue; }
    await answerOnce(page, q);
    answers += 1;
    await page.waitForTimeout(140);
  }
  return { ok: false, answers, timeout: true };
}

async function completeElementary(page) {
  await page.goto(url('/student/escape'), { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByTestId('escape-game').waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    try { localStorage.removeItem('playon_escape_solo_v1'); sessionStorage.clear(); } catch (e) { /* noop */ }
  });
  await page.getByTestId('escape-mode-solo').click();
  await page.getByTestId('escape-course-초등').click();
  await page.getByTestId('escape-solo-start').click();
  await page.waitForFunction(() => window.playonEscape && window.playonEscape.state().screen === 'play', null, { timeout: 20000 });
  await page.waitForTimeout(500);

  const lvl = await page.evaluate(() => {
    const l = window.playonEscape.level();
    return { doors: l.doors, exit: l.exit, course: l.course, doorTotal: l.doorTotal };
  });
  let solvedAnswers = 0;
  for (const door of lvl.doors) {
    await walkTo(page, { x: door.x, y: door.y });
    const q = await page.evaluate(() => window.playonEscape.state().quiz);
    if (q) {
      const res = await solveOpenQuiz(page);
      solvedAnswers += res.answers;
    }
    await page.waitForFunction(() => !window.playonEscape.state().quiz, null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(180);
  }
  const opened = await page.evaluate(() => window.playonEscape.state().opened);
  await walkTo(page, { x: lvl.exit.x, y: lvl.exit.y });
  // 문이 모두 열린 상태에서 출구로 들어가면 결과 화면
  await page.waitForFunction(() => window.playonEscape?.state?.().screen === 'result', null, { timeout: 20000 }).catch(() => {});
  return { lvl, opened, solvedAnswers };
}

/* ============ 1. 학생: 방탈출 완주 → 방탈랭킹 저장 ============ */
const stuCtx = await newRoleCtx();
const stuPage = await stuCtx.newPage();
watch(stuPage, 'student-escape');
await setRole(stuPage, 'student');
const run = await completeElementary(stuPage);
const st = await stuPage.evaluate(() => window.playonEscape.state());
check('학생 포털 방탈출(초등) 완주 → 결과 화면', st.screen === 'result', `opened=${run.opened.length}/${run.lvl.doorTotal} · 정답 ${run.solvedAnswers}문제`);
check('초등 문 3개 모두 열고 탈출', run.opened.length === run.lvl.doorTotal, `opened=${run.opened.join(',')}`);

const saveEl = stuPage.getByTestId('escape-result-rank-save');
await saveEl.waitFor({ timeout: 30000 }).catch(() => {});
// 저장은 서버 함수(로그인 확인 · EscapeRecord 쓰기)라 몇 초 걸릴 수 있다 → saved 가 될 때까지 기다린다
await stuPage.waitForFunction(() => {
  const el = document.querySelector('[data-testid="escape-result-rank-save"]');
  return el && el.getAttribute('data-status') === 'saved';
}, null, { timeout: 45000 }).catch(() => {});
const saveStatus = await saveEl.getAttribute('data-status').catch(() => 'missing');
const saveText = (await saveEl.innerText().catch(() => '')).replace(/\s+/g, ' ');
const resultTime = (await stuPage.getByTestId('escape-result-time').innerText().catch(() => '')).trim();
const resultScore = (await stuPage.getByTestId('escape-result-score').innerText().catch(() => '')).trim();
check('결과 화면: 🔑 방탈랭킹 저장 완료 표시', saveStatus === 'saved', `status=${saveStatus} · ${saveText}`);
check('결과 화면: 저장 문구에 순위·최단 시간·탈출 횟수', /방탈랭킹 저장 완료/.test(saveText) && /위/.test(saveText) && /최단/.test(saveText) && /탈출 \d+회/.test(saveText), saveText);
await stuPage.screenshot({ path: path.join(OUT, '01-student-escape-result-saved-desktop.png') });

/* ============ 2. 학생 랭킹: 🔑 방탈랭킹 탭 ============ */
await stuPage.goto(url('/student/ranking'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await stuPage.getByTestId('ranking-scope-ESCAPE').waitFor({ timeout: 60000 });
const tabText = (await stuPage.getByTestId('ranking-scope-ESCAPE').innerText()).replace(/\s+/g, ' ').trim();
check('학생 랭킹: 🔑 방탈랭킹 탭 표시', /🔑\s*방탈랭킹/.test(tabText), tabText);
await stuPage.getByTestId('ranking-scope-ESCAPE').click();
try {
  await stuPage.getByTestId('escape-ranking-table').waitFor({ timeout: 45000 });
} catch (e) {
  const body = (await stuPage.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  console.log('DEBUG student escape table url=', stuPage.url(), '· body=', body.slice(-400));
  console.log('DEBUG errors=', errors.slice(-5).join(' | '));
  throw e;
}
await stuPage.waitForTimeout(300);

const stuMyCard = (await stuPage.getByTestId('ranking-my-card').innerText().catch(() => '')).replace(/\s+/g, ' ');
check('학생 방탈랭킹: 내 순위 카드(최단 탈출 시간·최고 점수·탈출 횟수)',
  /나의 방탈 순위/.test(stuMyCard) && /1위/.test(stuMyCard) && /최단 탈출 시간/.test(stuMyCard) && /최고 점수/.test(stuMyCard) && /탈출 \d+회/.test(stuMyCard),
  stuMyCard.slice(0, 200));

const stuRow = await stuPage.locator('[data-testid="escape-ranking-row"][data-student-id="stu_demo_jueun"]').first().innerText().catch(() => '');
const stuRowText = stuRow.replace(/\s+/g, ' ');
check('학생 방탈랭킹: 표에 박주은(나) 행 · 최단 시간·점수·탈출 횟수', /박주은/.test(stuRowText) && /\(나\)/.test(stuRowText) && /\d+회/.test(stuRowText) && /\d+점/.test(stuRowText) && /\d+\.\d+초/.test(stuRowText), stuRowText);
check('학생 방탈랭킹: 결과 화면의 점수와 표 점수가 일치', stuRowText.includes(resultScore.replace(/\s+/g, '')), `결과=${resultScore} · 표=${stuRowText}`);
await stuPage.screenshot({ path: path.join(OUT, '02-student-ranking-escape-desktop.png') });

// 코스 필터: 초등 → 행 있음 / 수능 → 빈 상태
await stuPage.getByTestId('ranking-escape-course').click();
await stuPage.getByRole('option', { name: '초등 코스' }).click();
await stuPage.waitForTimeout(600);
const stuElemRow = await stuPage.locator('[data-testid="escape-ranking-row"][data-student-id="stu_demo_jueun"]').count();
check('학생 방탈랭킹: 코스 필터 「초등 코스」 → 박주은 기록 유지', stuElemRow > 0, `rows=${stuElemRow}`);

await stuPage.getByTestId('ranking-escape-course').click();
await stuPage.getByRole('option', { name: '수능 코스' }).click();
await stuPage.waitForTimeout(700);
const stuEmpty = await stuPage.getByTestId('escape-ranking-empty').count();
check('학생 방탈랭킹: 코스 필터 「수능 코스」 → 완주 기록 없음(빈 상태)', stuEmpty > 0, `empty=${stuEmpty}`);
await stuPage.screenshot({ path: path.join(OUT, '03-student-ranking-escape-course-suneung-empty.png') });

await stuPage.getByTestId('ranking-escape-course').click();
await stuPage.getByRole('option', { name: '전체 코스' }).click();
await stuPage.waitForTimeout(600);

// 기존 학원 전체 탭 무결성 (일반 누적 랭킹 — 방탈출 점수가 섞이지 않음)
await stuPage.getByTestId('ranking-scope-ACADEMY').click();
await stuPage.waitForTimeout(900);
const stuAcademyText = (await stuPage.locator('main, body').first().innerText()).replace(/\s+/g, ' ');
check('학생 랭킹: 기존 「학원 전체」 탭 정상(방탈출 기록이 일반 랭킹에 섞이지 않음)',
  !/방탈출 랭킹/.test(stuAcademyText) && (/Top 20/.test(stuAcademyText) || /랭킹 데이터가 없습니다/.test(stuAcademyText)),
  stuAcademyText.slice(0, 140));

/* ============ 3. 원장 학원 랭킹: 🔑 방탈랭킹 탭 ============ */
// 로컬 데모 DB 는 브라우저 컨텍스트(localStorage)마다 따로라, 같은 컨텍스트에서 역할만 원장으로 바꿔
// 학생이 남긴 기록을 그대로 본다 (라이브 Firestore 는 기기와 무관하게 같은 기록).
await stuPage.evaluate(() => { try { localStorage.setItem('younggo_academy_demo_role_v2', 'owner'); } catch (e) { /* noop */ } });
// (init script 없이 localStorage 로만 역할을 바꾼다 — 새 페이지도 이 값을 그대로 읽는다)
const ownerPage = await stuCtx.newPage();
watch(ownerPage, 'academy-ranking');
await ownerPage.goto(url('/academy/ranking'), { waitUntil: 'domcontentloaded', timeout: 90000 });
try {
  await ownerPage.getByTestId('ranking-scope-ESCAPE').waitFor({ timeout: 60000 });
} catch (e) {
  const body = (await ownerPage.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  console.log('DEBUG owner url=', ownerPage.url(), '· body=', body.slice(0, 500));
  console.log('DEBUG errors=', errors.slice(-5).join(' | '));
  throw e;
}
const acadTabText = (await ownerPage.getByTestId('ranking-scope-ESCAPE').innerText()).replace(/\s+/g, ' ').trim();
check('학원 랭킹: 🔑 방탈랭킹 탭 표시', /🔑\s*방탈랭킹/.test(acadTabText), acadTabText);
await ownerPage.getByTestId('ranking-scope-ESCAPE').click();
await ownerPage.getByTestId('escape-ranking-table').waitFor({ timeout: 20000 });
await ownerPage.waitForTimeout(400);

const acadHeader = (await ownerPage.locator('table[data-testid="escape-ranking-table"] thead').innerText()).replace(/\s+/g, ' ');
check('학원 방탈랭킹: 표 머리글(순위·학생·최단 탈출 시간·최고 점수·탈출 횟수)',
  /최단 탈출 시간/.test(acadHeader) && /최고 점수/.test(acadHeader) && /탈출 횟수/.test(acadHeader), acadHeader);
const acadRow = (await ownerPage.locator('[data-testid="escape-ranking-row"][data-student-id="stu_demo_jueun"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
check('학원 방탈랭킹: 박주은 행 표시(최단 시간·점수·탈출 횟수)', /박주은/.test(acadRow) && /\d+회/.test(acadRow) && /\d+점/.test(acadRow) && /\d+\.\d+초/.test(acadRow), acadRow);
const acadTitle = (await ownerPage.locator('h1').first().innerText()).trim();
check('학원 랭킹 페이지 헤더 유지', /랭킹/.test(acadTitle), acadTitle);
await ownerPage.screenshot({ path: path.join(OUT, '04-academy-ranking-escape-desktop.png') });

await ownerPage.getByTestId('ranking-escape-course').click();
await ownerPage.getByRole('option', { name: '초등 코스' }).click();
await ownerPage.waitForTimeout(700);
const acadElemRow = await ownerPage.locator('[data-testid="escape-ranking-row"][data-student-id="stu_demo_jueun"]').count();
const acadTitle2 = (await ownerPage.locator('[data-testid="ranking-escape-course"]').innerText().catch(() => '')).trim();
check('학원 방탈랭킹: 코스 필터 「초등 코스」 → 박주은 기록 유지', acadElemRow > 0, `rows=${acadElemRow} · select=${acadTitle2}`);

// 기존 학원 전체 탭 무결성
await ownerPage.getByTestId('ranking-scope-ACADEMY').click();
await ownerPage.waitForTimeout(1200);
const acadAllText = (await ownerPage.locator('body').innerText()).replace(/\s+/g, ' ');
check('학원 랭킹: 기존 「학원 전체」 탭 정상(일반 누적 랭킹 — 방탈출 열 없음)',
  /학원 전체 랭킹|랭킹 데이터가 없습니다|선택한 기간/.test(acadAllText) && !/방탈출 랭킹/.test(acadAllText) && !/최단 탈출 시간/.test(acadAllText),
  acadAllText.slice(0, 120));
await ownerPage.screenshot({ path: path.join(OUT, '05-academy-ranking-academy-tab.png') });

/* ============ 4. 모바일(375px) 화면 ============ */
const mPage = await stuCtx.newPage();
await mPage.setViewportSize({ width: 375, height: 812 });
watch(mPage, 'mobile-owner');
await mPage.goto(url('/academy/ranking'), { waitUntil: 'domcontentloaded', timeout: 90000 });
try {
  await mPage.getByTestId('ranking-scope-ESCAPE').waitFor({ timeout: 60000 });
} catch (e) {
  const body = (await mPage.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  console.log('DEBUG mobile owner url=', mPage.url(), '· body=', body.slice(0, 400));
  throw e;
}
await mPage.getByTestId('ranking-scope-ESCAPE').click();
await mPage.getByTestId('escape-ranking-table').waitFor({ timeout: 20000 });
await mPage.waitForTimeout(400);
const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('모바일(375px) 학원 방탈랭킹: 가로 넘침 없음', overflow <= 2, `overflow=${overflow}px`);
await mPage.screenshot({ path: path.join(OUT, '06-academy-ranking-escape-mobile-375.png'), fullPage: false });

const mStu = await stuCtx.newPage();
await mStu.setViewportSize({ width: 375, height: 812 });
watch(mStu, 'mobile-student');
await setRole(mStu, 'student');
await mStu.goto(url('/student/ranking'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await mStu.getByTestId('ranking-scope-ESCAPE').waitFor({ timeout: 60000 });
await mStu.getByTestId('ranking-scope-ESCAPE').click();
await mStu.getByTestId('escape-ranking-table').waitFor({ timeout: 20000 });
await mStu.waitForTimeout(400);
const mStuOverflow = await mStu.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('모바일(375px) 학생 방탈랭킹: 가로 넘침 없음', mStuOverflow <= 2, `overflow=${mStuOverflow}px`);
await mStu.screenshot({ path: path.join(OUT, '07-student-ranking-escape-mobile-375.png'), fullPage: false });

/* ============ 5. 콘솔 에러 0건 ============ */
check('콘솔 에러 0건', errors.length === 0, `${errors.length}건${errors.length ? ' · ' + errors.slice(0, 3).join(' | ') : ''}`);

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n===== 결과: PASS ${pass}/${results.length} · FAIL ${fail} =====`);
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
if (server) server.close();
process.exit(fail ? 1 : 0);
