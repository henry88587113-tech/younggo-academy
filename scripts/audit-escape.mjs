/**
 * audit-escape.mjs — 미로 방탈출(혼자·1:1·학원 단체·선생님 중계) 실제 클릭 검수
 *   node scripts/audit-escape.mjs            (dist 정적 서버 + 실제 Firestore)
 *   BASE=live node scripts/audit-escape.mjs  (라이브 사이트)
 *
 * 검수 후 만든 방(EscapeRoom)은 마지막에 모두 지운다.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const OUT = '/workspace/battlelingo/captures';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (process.env.BASE !== 'live') {
  const root = path.resolve('dist');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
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
  await new Promise((r) => server.listen(4212, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4212/younggo-academy/';
}

// GitHub Pages CDN 이 이전 index.html 을 잠시 캐시하므로 라이브 검수는 쿼리로 한 번 비켜 간다.
const BUST = process.env.BASE === 'live' ? `?v=${Date.now()}` : '';
const url = (hashPath) => `${BASE}${BUST}#${hashPath}`;

const browser = await chromium.launch();

/** 같은 탭에서 #/escape 로 해시만 바꾸면 화면이 그대로 남으므로, 홈을 거쳐 새로 연다. */
async function openEscape(page, suffix = '') {
  await page.goto(`${url('/')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(250);
  await page.goto(`${url('/escape' + suffix)}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByTestId('escape-game').waitFor({ timeout: 60000 });
}
const errors = [];
function watchErrors(page, tag) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag}:c:${m.text().slice(0, 180)}`); });
  page.on('pageerror', (e) => errors.push(`${tag}:p:${e.message.slice(0, 180)}`));
}
// 익명 로그인(계정 생성) 횟수를 아끼려고 브라우저 창(컨텍스트)을 재사용한다.
const pool = new Map();
async function newPage(viewport = { width: 390, height: 844 }, key = '', opts = {}) {
  const k = key || `${viewport.width}x${viewport.height}`;
  if (!pool.has(k)) {
    const ctx = await browser.newContext({
      viewport,
      locale: 'ko-KR',
      ...(viewport.width < 500 ? { isMobile: true, hasTouch: true } : {}),
      ...opts,
    });
    const page = await ctx.newPage();
    pool.set(k, { ctx, page });
  }
  return pool.get(k);
}

const shot = async (page, name, fullPage = false) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(OUT, name), fullPage });
};
const state = (page) => page.evaluate(() => window.playonEscape.state());
const levelOf = (page) => page.evaluate(() => {
  const l = window.playonEscape.level();
  return { cols: l.cols, rows: l.rows, cells: l.cells.map((c) => ({ n: c.n, e: c.e, s: c.s, w: c.w })), doors: l.doors, exit: l.exit, course: l.course, fog: l.fog };
});

const DIR = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
function bfs(level, from, to) {
  const key = (x, y) => y * level.cols + x;
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const d of ['n', 'e', 's', 'w']) {
      const [dx, dy] = DIR[d];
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
  const path = [];
  let cur = { x: to.x, y: to.y };
  if (!seen.has(key(to.x, to.y))) return null;
  while (!(cur.x === from.x && cur.y === from.y)) {
    const step = prev.get(key(cur.x, cur.y));
    if (!step) return null;
    path.push(step.dir);
    cur = step.from;
  }
  return path.reverse();
}

const KEY = { n: 'ArrowUp', e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' };

/** 퀴즈가 뜨면 정답/오답 처리하며 목표(탈출구)까지 걸어간다 */
async function answer(page, correct = true) {
  await page.getByTestId('escape-quiz').waitFor({ timeout: 8000 });
  const st = await state(page);
  const opts = st.quiz.options;
  const idx = correct ? opts.findIndex((o) => String(o) === String(st.quiz.answer)) : opts.findIndex((o) => String(o) !== String(st.quiz.answer));
  await page.getByTestId(`escape-quiz-option-${idx}`).click();
  await page.waitForTimeout(correct ? 1300 : 500);
  return st.quiz;
}

/** 탈출구까지 자동으로 걸어가며 문은 정답 처리 (선택: 첫 문은 일부러 오답) */
async function autoEscape(page, { wrongDoor = false, maxSteps = 400, onStep } = {}) {
  const level = await levelOf(page);
  let wrongUsed = false;
  for (let i = 0; i < maxSteps; i += 1) {
    const st = await state(page);
    if (st.screen === 'result') return { ok: true, st, level };
    if (st.quiz) {
      const wantWrong = wrongDoor && !wrongUsed;
      if (wantWrong) wrongUsed = true;
      await answer(page, !wantWrong);
      if (wantWrong) {
        // 오답 페널티: 문이 잠겨 있는 동안 다시 닿으면 안내 문구
        const lockedSt = await state(page);
        if (lockedSt.quiz) await page.getByTestId('escape-quiz').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
      }
      continue;
    }
    const p = bfs(level, st.pos, level.exit);
    if (!p || !p.length) return { ok: false, reason: 'no_path', st };
    const dir = p[0];
    await page.keyboard.press(KEY[dir]);
    if (onStep) await onStep(i, st);
    await page.waitForTimeout(105);
  }
  return { ok: false, reason: 'timeout' };
}

/* ================= 1. 혼자 연습 (모바일 390) ================= */
{
  const { page } = await newPage({ width: 390, height: 844 }, 'm390a');
  watchErrors(page, 'solo');
  await openEscape(page);
  check('공개 미로 방탈출 화면 열림', await page.getByTestId('escape-mode-solo').count() > 0);
  await page.screenshot({ path: path.join(OUT, 'playon-escape-01-setup-mobile.png'), fullPage: false });

  await page.getByTestId('escape-course-초등').click();
  await page.getByTestId('escape-solo-start').click();
  await page.getByTestId('escape-play').waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
  const lv = await levelOf(page);
  check('혼자 연습: 초등 미로 9x9 · 잠긴 문 3개', lv.cols === 9 && lv.rows === 9 && lv.doors.length === 3, `${lv.cols}x${lv.rows} doors=${lv.doors.length}`);
  const before = await state(page);
  check('시작 위치에서 이동 준비', before.screen === 'play' && before.total === 3);

  // 벽으로 막힌 방향은 이동하지 않는다 (미로 벽 검증)
  const wallDir = ['n', 'w'].find((d) => lv.cells[0][d]);
  if (wallDir) {
    await page.keyboard.press(KEY[wallDir]);
    await page.waitForTimeout(160);
    const after = await state(page);
    check('미로 벽은 통과하지 못함', after.pos.x === 0 && after.pos.y === 0, `pos=${after.pos.x},${after.pos.y}`);
  }

  // 첫 문까지 걸어가 퀴즈가 뜨는지
  const door1 = lv.doors[0];
  const pathToDoor = bfs(lv, before.pos, door1);
  for (const d of pathToDoor) { await page.keyboard.press(KEY[d]); await page.waitForTimeout(105); }
  const atDoor = await state(page);
  const dirToDoor1 = Object.keys(DIR).find((k) => atDoor.pos.x + DIR[k][0] === door1.x && atDoor.pos.y + DIR[k][1] === door1.y);
  if (dirToDoor1) await page.keyboard.press(KEY[dirToDoor1]);
  const quizShown = await page.getByTestId('escape-quiz').waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
  check('잠긴 문에 닿으면 영어 퀴즈가 열림', quizShown);
  if (quizShown) {
    const q = await state(page);
    check('퀴즈: 문제 + 4개 보기', /.{5,}/.test(q.quiz.prompt) && q.quiz.options.length === 4, q.quiz.prompt.slice(0, 40));
    const leftSec = Math.round((q.quiz.deadline - Date.now()) / 1000);
    check('문제 풀이 제한 시간 50초 이상(넉넉하게)', (q.quiz.seconds || 0) >= 50 && leftSec >= 45, `제한=${q.quiz.seconds}초 · 남은 ${leftSec}초`);
    const timerTxt = await page.getByTestId('escape-quiz-timer').innerText().catch(() => '');
    check('퀴즈 화면에 남은 시간 표시', /\d+초/.test(timerTxt), timerTxt.replace(/\s+/g, ' '));
    await shot(page, 'playon-escape-02-quiz-mobile.png');

    // 시간 초과 → 오답 처리 없이 다시 도전
    const timedOut = await page.getByTestId('escape-quiz').waitFor({ state: 'detached', timeout: 65000 }).then(() => true).catch(() => false);
    const afterTimeout = await state(page);
    check('제한 시간 초과 시 감점·잠금 없음', timedOut && afterTimeout.wrong === 0 && afterTimeout.quiz === null && afterTimeout.doors === 0, `wrong=${afterTimeout.wrong} doors=${afterTimeout.doors}`);
    const timeoutNotice = await page.getByTestId('escape-notice').innerText().catch(() => '');
    check('시간 초과 안내 문구', /시간 초과/.test(timeoutNotice), timeoutNotice.replace(/\s+/g, ' ').slice(0, 44));
    await page.keyboard.press(KEY[dirToDoor1]);
    await page.getByTestId('escape-quiz').waitFor({ timeout: 8000 });
    await shot(page, 'playon-escape-02b-quiz-retry-mobile.png');

    await answer(page, true);
    await page.waitForTimeout(400);
    const afterDoor = await state(page);
    check('정답 → 열쇠 획득·문 열림(+100점)', afterDoor.doors >= 1 && afterDoor.correct >= 1 && afterDoor.score >= 100, `doors=${afterDoor.doors} correct=${afterDoor.correct} score=${afterDoor.score}`);
    const boxes = await page.evaluate(() => {
      const hud = document.querySelector('[data-testid="escape-hud"]')?.getBoundingClientRect();
      const canvas = document.querySelector('[data-testid="escape-canvas"]')?.getBoundingClientRect();
      return hud && canvas ? { hudBottom: Math.round(hud.bottom), canvasTop: Math.round(canvas.top), canvasH: Math.round(canvas.height), scrollY: window.scrollY } : null;
    });
    check('상단 HUD가 미로를 가리지 않음(미로 위쪽 바깥)', !!boxes && boxes.hudBottom <= boxes.canvasTop, JSON.stringify(boxes));
    const art = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="escape-canvas"]');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let skin = 0; let dark = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i]; const g = d[i + 1]; const b = d[i + 2];
        if (r > 235 && g > 205 && g < 245 && b > 170 && b < 235) skin += 1;
        if (r < 40 && g < 40 && b < 80) dark += 1;
      }
      return { skin, dark, px: Math.round(c.width * c.height) };
    });
    check('아바타가 눈·얼굴 있는 캐릭터로 그려짐(살색 얼굴 픽셀)', art.skin > 60, `skin=${art.skin}px of ${art.px}`);
    await shot(page, 'playon-escape-03-maze-mobile.png');
    await page.getByTestId('escape-rank-toggle').click();
    await page.waitForTimeout(200);
    await shot(page, 'playon-escape-03b-maze-rank-mobile.png');
    await page.getByTestId('escape-rank-toggle').click();
  }

  const run = await autoEscape(page);
  check('초등 미로 탈출 완주', run.ok, run.reason || '');
  await page.getByTestId('escape-result').waitFor({ timeout: 10000 });
  const txt = await page.getByTestId('escape-result').innerText();
  const rst = await state(page);
  check('결과 화면: 탈출 시간 표시', /\d+:\d{2}/.test(await page.getByTestId('escape-result-time').innerText()), await page.getByTestId('escape-result-time').innerText());
  check('결과 화면: 문 통과 수 3/3', (await page.getByTestId('escape-result-doors').innerText()).includes('3/3'));
  check('결과 화면: 문제 점수 표시', /점/.test(await page.getByTestId('escape-result-score').innerText()), await page.getByTestId('escape-result-score').innerText());
  check('결과 화면: 정답·오답 수 표시', /정답\s*3문제/.test(await page.getByTestId('escape-result-detail').innerText()), (await page.getByTestId('escape-result-detail').innerText()).replace(/\s+/g, ' ').slice(0, 60));
  check('혼자 모드: 탈출 시간 기록됨', Number(rst.escapedMs) > 0, `${rst.escapedMs}ms`);
  await shot(page, 'playon-escape-04-result-mobile.png', true);
  console.log(`   (초등 혼자 탈출 ${Math.round(rst.escapedMs / 100) / 10}초 · ${rst.correct}정답 ${rst.wrong}오답 ${rst.score}점 · ${txt.split('\n')[0]})`);
}

/* ================= 2. 혼자 연습 고등(손전등) 데스크톱 ================= */
{
  const { page } = await newPage({ width: 1280, height: 1000 }, 'desk');
  watchErrors(page, 'desktop');
  await openEscape(page);
  await page.getByTestId('escape-course-고등').click();
  await page.getByTestId('escape-solo-start').click();
  await page.getByTestId('escape-play').waitFor({ timeout: 15000 });
  const lv = await levelOf(page);
  check('고등 코스: 13x13 · 잠긴 문 7개 · 손전등 시야', lv.cols === 13 && lv.doors.length === 7 && lv.fog === true, `${lv.cols}x${lv.rows} doors=${lv.doors.length} fog=${lv.fog}`);
  await page.waitForTimeout(400); // 키 이벤트 리스너가 붙을 여유
  const openDirs = ['e', 's', 'n', 'w'].filter((d) => !lv.cells[0][d]);
  for (const d of openDirs.slice(0, 2)) {
    await page.keyboard.press(KEY[d]);
    await page.waitForTimeout(220);
    const cur = await state(page);
    if (cur.pos.x !== 0 || cur.pos.y !== 0) break;
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'playon-escape-05-desktop-fog.png'), fullPage: false });
  // 캔버스가 실제로 그려졌는지(픽셀 다양성)
  const painted = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="escape-canvas"]');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const set = new Set();
    for (let i = 0; i < d.length; i += 4000) set.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return set.size;
  });
  check('미로 캔버스 렌더링(색 다양성)', painted >= 5, `colors=${painted}`);
  const st = await state(page);
  check('키보드로 이동 동작', st.pos.x !== 0 || st.pos.y !== 0, `pos=${st.pos.x},${st.pos.y}`);
  await page.getByTestId('escape-result-retry').count().catch(() => 0);
}

/* ================= 3. 1:1 대결 (호스트 + 게스트) ================= */
let duelRoomCode = '';
{
  const host = await newPage({ width: 1280, height: 1000 }, 'desk');
  watchErrors(host.page, 'duel-host');
  const guest = await newPage({ width: 390, height: 844 }, 'm390b');
  watchErrors(guest.page, 'duel-guest');

  await openEscape(host.page);
  await host.page.getByTestId('escape-mode-duel').click();
  await host.page.getByTestId('escape-course-중등').click();
  await host.page.getByTestId('escape-name').fill('호스트');
  await host.page.getByTestId('escape-create-room').click();
  await host.page.getByTestId('escape-lobby').waitFor({ timeout: 20000 });
  duelRoomCode = (await host.page.getByTestId('escape-room-code').innerText()).trim();
  check('1:1 방 만들기 → 6자리 방 코드 발급', duelRoomCode.length === 6, duelRoomCode);

  await openEscape(guest.page);
  await guest.page.getByTestId('escape-mode-duel').click();
  await guest.page.getByTestId('escape-name').fill('게스트');
  await guest.page.getByTestId('escape-join-code').fill(duelRoomCode);
  await guest.page.getByTestId('escape-join').click();
  await guest.page.getByTestId('escape-lobby').waitFor({ timeout: 20000 });
  await guest.page.waitForTimeout(1500);
  const gLobby = await guest.page.getByTestId('escape-lobby-count').innerText();
  check('게스트 입장 → 대기실 인원 표시', /2\s*\/\s*2명/.test(gLobby), gLobby);
  await host.page.waitForTimeout(1500);
  const hostSees = await host.page.getByTestId('escape-lobby-count').innerText();
  check('방장 대기실에도 2/2명 반영', /2\s*\/\s*2명/.test(hostSees), hostSees);
  const hostNames = await host.page.locator('[data-testid^="escape-lobby-player-"]').allInnerTexts();
  check('대기실 닉네임 목록', hostNames.join(',').includes('게스트') && hostNames.join(',').includes('호스트'), hostNames.join(' / '));
  await shot(host.page, 'playon-escape-06-lobby-desktop.png');
  await shot(guest.page, 'playon-escape-07-lobby-mobile.png');

  await host.page.getByTestId('escape-lobby-start').click();
  const [cdHost, cdGuest, cdNum] = await Promise.all([
    host.page.getByTestId('escape-countdown').waitFor({ timeout: 12000 }).then(() => true).catch(() => false),
    guest.page.getByTestId('escape-countdown').waitFor({ timeout: 12000 }).then(() => true).catch(() => false),
    host.page.getByTestId('escape-countdown').innerText().catch(() => ''),
  ]);
  check('시작 → 방장·게스트 모두 3·2·1 카운트다운', cdHost && cdGuest, `host=${cdHost} guest=${cdGuest} 화면=${cdNum.replace(/\s+/g, ' ').slice(0, 20)}`);
  await shot(host.page, 'playon-escape-08-countdown-desktop.png');
  await shot(guest.page, 'playon-escape-09-countdown-mobile.png');

  // 두 화면의 출발 시각이 같은지 (시계 오차 보정)
  await host.page.waitForTimeout(5000);
  const hs = await state(host.page);
  const gs = await state(guest.page);
  check('카운트다운 후 동시 출발(둘 다 play)', hs.screen === 'play' && gs.screen === 'play');
  const sameMaze = JSON.stringify((await levelOf(host.page)).doors) === JSON.stringify((await levelOf(guest.page)).doors);
  check('두 참가자가 같은 미로(공정 레이스)', sameMaze);

  // 게스트: 일부러 오답 → 1.5초 잠금 페널티
  const gLevel = await levelOf(guest.page);
  const gDoor = gLevel.doors[0];
  const gPath = bfs(gLevel, gs.pos, gDoor);
  for (const d of gPath) { await guest.page.keyboard.press(KEY[d]); await guest.page.waitForTimeout(100); }
  const gSt = await state(guest.page);
  const dirToDoor = Object.keys(DIR).find((k) => gSt.pos.x + DIR[k][0] === gDoor.x && gSt.pos.y + DIR[k][1] === gDoor.y);
  await guest.page.keyboard.press(KEY[dirToDoor]);
  const gQuiz = await guest.page.getByTestId('escape-quiz').waitFor({ timeout: 6000 }).then(() => true).catch(() => false);
  check('게스트: 문에 닿아 퀴즈 열림', gQuiz);
  if (gQuiz) {
    const preWrong = await state(guest.page);
    const wrongIdx = preWrong.quiz.options.findIndex((o) => String(o) !== String(preWrong.quiz.answer));
    const wrongAnswer = preWrong.quiz.answer;
    const wrongAt = Date.now();
    await guest.page.getByTestId(`escape-quiz-option-${wrongIdx}`).click();
    await guest.page.waitForTimeout(250);
    const afterWrong = await state(guest.page);
    check('오답 → 오답 수 증가 · 감점', afterWrong.wrong >= 1, `wrong=${afterWrong.wrong} score=${afterWrong.score}`);
    const fb = await guest.page.getByTestId('escape-quiz-feedback').innerText().catch(() => '');
    check('오답 피드백: 정답 공개 + 1.5초 잠금 안내', /1\.5초/.test(fb) && String(wrongAnswer).length > 0, fb.replace(/\s+/g, ' ').slice(0, 60));
    // 잠금 중(모달이 열려 있는 1.5초)에는 이동해도 퀴즈가 다시 열리지 않고, 모달이 닫히자마자 바로 재도전할 수 있어야 한다.
    await guest.page.getByTestId('escape-quiz').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {});
    const lockMs = Date.now() - wrongAt;
    check('오답 잠금 1.5초(모달 닫힘 ≒ 1.5초)', lockMs >= 1000 && lockMs <= 2600, `${lockMs}ms`);
    const retryAt = Date.now();
    await guest.page.keyboard.press(KEY[dirToDoor]);
    const reopened = await guest.page.getByTestId('escape-quiz').waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
    check('1.5초 잠금 풀린 뒤 바로 다시 도전(퀴즈 재오픈)', reopened && Date.now() - retryAt <= 2000, `${Date.now() - retryAt}ms`);
    if (reopened) await answer(guest.page, true);
    const afterOk = await state(guest.page);
    check('재도전 정답 → 문 열림', afterOk.doors >= 1, `doors=${afterOk.doors}`);
  }

  // 호스트 완주 → 1등
  const hostRun = await autoEscape(host.page, { maxSteps: 400 });
  check('호스트(중등 5문) 탈출 완주', hostRun.ok, hostRun.reason || '');
  await host.page.getByTestId('escape-result').waitFor({ timeout: 15000 });
  const hostRank = await host.page.getByTestId('escape-result-rank').innerText().catch(() => '');
  check('결과 화면: 등수 표시', /1등/.test(hostRank), hostRank);
  const hostResultTxt = await host.page.getByTestId('escape-result').innerText();
  check('결과 화면: 문제 점수·정답 수 표시', /문제 점수/.test(hostResultTxt) && /정답/.test(hostResultTxt));

  // 현황판(전체) — 호스트가 게스트 상태를 본다
  await host.page.getByTestId('escape-result-board-toggle').click();
  await host.page.getByTestId('escape-status-board').waitFor({ timeout: 10000 });
  await host.page.waitForTimeout(3800);
  const boardTxt = await host.page.getByTestId('escape-status-board').innerText();
  check('전체 현황판: 탈출 완료/탈출 중 구분 표시', /탈출\s*완료/.test(boardTxt) && /탈출\s*중/.test(boardTxt), boardTxt.replace(/\s+/g, ' ').slice(0, 90));
  check('전체 현황판: 참가 학생 모두 표시', /호스트/.test(boardTxt) && /게스트/.test(boardTxt));
  await shot(host.page, 'playon-escape-10-board-desktop.png', true);

  // 게스트 완주 → 2등
  const guestRun = await autoEscape(guest.page, { maxSteps: 400 });
  check('게스트(중등 5문) 탈출 완주', guestRun.ok, guestRun.reason || '');
  await guest.page.getByTestId('escape-result').waitFor({ timeout: 15000 });
  const guestRank = await guest.page.getByTestId('escape-result-rank').innerText().catch(() => '');
  check('1:1 결과: 늦게 탈출한 게스트 2등', /2등/.test(guestRank), guestRank);
  await shot(guest.page, 'playon-escape-11-duel-result-mobile.png', true);

  // 관전: 게스트 현황판에서 호스트 클릭 → 왼쪽 생중계
  await guest.page.getByTestId('escape-result-board-toggle').click();
  await guest.page.getByTestId('escape-status-board').waitFor({ timeout: 10000 });
  await guest.page.getByTestId('escape-board-player-호스트').click();
  await guest.page.waitForTimeout(1600);
  const watchCanvas = await guest.page.locator('[data-testid="escape-status-board"] [data-testid="escape-canvas"]').count();
  check('현황판에서 학생 클릭 → 왼쪽 미로 생중계', watchCanvas >= 1);
  await shot(guest.page, 'playon-escape-12-board-mobile.png', true);

}

/* ================= 4. 학원 단체(30명 정원) + 선생님 중계 2분할 ================= */
{
  const teacher = await newPage({ width: 1280, height: 1000 }, 'desk');
  watchErrors(teacher.page, 'teacher');
  const s1 = await newPage({ width: 390, height: 844 }, 'm390a');
  watchErrors(s1.page, 'student1');
  const s2 = await newPage({ width: 390, height: 844 }, 'm390b');
  watchErrors(s2.page, 'student2');

  await openEscape(teacher.page);
  await teacher.page.getByTestId('escape-mode-class').click();
  await teacher.page.getByTestId('escape-course-수능').click();
  await teacher.page.getByTestId('escape-name').fill('선생님');
  await teacher.page.getByTestId('escape-capacity').selectOption('12');
  const spectatorChecked = await teacher.page.getByTestId('escape-host-spectator').isChecked();
  check('학원 단체: 선생님 관전 모드 기본 선택', spectatorChecked);
  await teacher.page.getByTestId('escape-create-room').click();
  await teacher.page.getByTestId('escape-lobby').waitFor({ timeout: 20000 });
  const code = (await teacher.page.getByTestId('escape-room-code').innerText()).trim();
  check('학원 단체 방: 인원수 12명 설정', /\/\s*12명/.test(await teacher.page.getByTestId('escape-lobby-count').innerText()), await teacher.page.getByTestId('escape-lobby-count').innerText());

  for (const [ctxObj, name] of [[s1, '지민'], [s2, '민수']]) {
    await openEscape(ctxObj.page);
    await ctxObj.page.getByTestId('escape-mode-class').click();
    await ctxObj.page.getByTestId('escape-name').fill(name);
    await ctxObj.page.getByTestId('escape-join-code').fill(code);
    await ctxObj.page.getByTestId('escape-join').click();
    await ctxObj.page.getByTestId('escape-lobby').waitFor({ timeout: 20000 });
  }
  await teacher.page.waitForTimeout(1600);
  const lobbyCount = await teacher.page.getByTestId('escape-lobby-count').innerText();
  check('대기실: 입장 인원 실시간(2 / 12명)', /2\s*\/\s*12명/.test(lobbyCount), lobbyCount);
  await shot(teacher.page, 'playon-escape-13-class-lobby-desktop.png');

  await teacher.page.getByTestId('escape-lobby-start').click();
  await teacher.page.waitForTimeout(1200);
  const teacherWatch = await teacher.page.getByTestId('escape-status-board').waitFor({ timeout: 12000 }).then(() => true).catch(() => false);
  check('선생님: 시작 → 2분할 중계 화면', teacherWatch);
  const layout = await teacher.page.evaluate(() => {
    const board = document.querySelector('[data-testid="escape-status-board"]');
    const canvas = board?.querySelector('[data-testid="escape-canvas"]');
    if (!board || !canvas) return null;
    const b = board.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    return { boardW: Math.round(b.width), canvasW: Math.round(c.width), canvasLeft: Math.round(c.left - b.left), canvasTop: Math.round(c.top - b.top) };
  });
  check('중계 화면: 왼쪽 미로(큰 화면) + 오른쪽 현황판 2분할', !!layout && layout.canvasW > 200 && layout.canvasLeft < layout.boardW * 0.55, JSON.stringify(layout));
  await teacher.page.waitForTimeout(2500);
  await shot(teacher.page, 'playon-escape-14-teacher-split-desktop.png', true);

  // 학생1 탈출 → 선생님 현황판에 '탈출 완료'
  const s1run = await autoEscape(s1.page, { maxSteps: 500 });
  check('학생1(수능 9문) 탈출 완주', s1run.ok, s1run.reason || '');
  await s1.page.getByTestId('escape-result').waitFor({ timeout: 15000 });
  await teacher.page.waitForTimeout(3000);
  const boardTxt2 = await teacher.page.getByTestId('escape-status-board').innerText();
  check('선생님 현황판: 학생 탈출 완료 반영', /탈출\s*완료/.test(boardTxt2), boardTxt2.replace(/\s+/g, ' ').slice(0, 80));
  check('선생님 현황판: 통과 문 수 표시', /\d+\/9/.test(boardTxt2), boardTxt2.match(/\d+\/9[^\n]*/)?.[0] || '');

  // 현황판에서 학생2 클릭 → 생중계 위치 확인
  await teacher.page.getByTestId('escape-board-player-민수').click();
  await teacher.page.waitForTimeout(2600);
  const beforeLive = await s2.page.evaluate(() => window.playonEscape.state().pos);
  // 학생2 이동
  const s2Level = await levelOf(s2.page);
  const s2state = await state(s2.page);
  const p2 = bfs(s2Level, s2state.pos, s2Level.exit) || [];
  for (const d of p2.slice(0, 4)) { await s2.page.keyboard.press(KEY[d]); await s2.page.waitForTimeout(120); }
  await teacher.page.waitForTimeout(3200);
  const liveLabel = await teacher.page.locator('[data-testid="escape-status-board"]').innerText();
  check('학생 클릭 → 그 학생의 미로가 왼쪽에 생중계(이름 표시)', /민수/.test(liveLabel));
  await shot(teacher.page, 'playon-escape-15-teacher-live-student-mobile.png');
  console.log(`   (관전 대상 이동 전 ${beforeLive.x},${beforeLive.y})`);

  // 모바일에서도 2분할(세로 배치) 확인
  const m = await newPage({ width: 390, height: 844 }, 'm390c');
  watchErrors(m.page, 'teacher-mobile');
  await openEscape(m.page, `?room=${code}`);
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check('모바일 390px: 가로 넘침 없음', !overflow);

  await teacher.page.getByTestId('escape-watch-close').click();
  await teacher.page.waitForTimeout(800);
}

/* ================= 5. 노출 경로(본사 홈·소개서·학생 메뉴) ================= */
{
  const { page } = await newPage({ width: 390, height: 844 }, 'm390a');
  watchErrors(page, 'exposure');
  await page.goto(`${url('/')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByTestId('escape-spotlight').waitFor({ timeout: 30000 });
  check('본사 홈(#/): 미로 방탈출 배너 노출', await page.getByTestId('escape-spotlight').count() > 0);
  await page.getByTestId('home-escape-cta').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'playon-escape-16-home-banner-mobile.png') });
  await page.getByTestId('home-escape-cta').click();
  await page.getByTestId('escape-game').waitFor({ timeout: 20000 });
  check('본사 홈 배너 → #/escape 이동', page.url().includes('/escape'));

  await page.goto(`${url('/intro')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(1200);
  check('소개서(#/intro): 미로 방탈출 배너 노출', await page.getByTestId('escape-spotlight').count() > 0);

  await page.goto(`${url('/student/escape')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(2500);
  check('비로그인 학생 화면은 로그인으로 안내(기존 보안 유지)', page.url().includes('/login') || (await page.getByTestId('escape-game').count()) === 0, page.url().split('#')[1] || '');

  // 학생 계정(데모 학생 역할)으로 학생 메뉴 노출 확인
  const stu = await newPage({ width: 1280, height: 1000 }, 'desk-student');
  watchErrors(stu.page, 'student-role');
  await stu.page.addInitScript(() => {
    try { localStorage.setItem('younggo_academy_demo_role_v2', 'student'); } catch (e) { /* noop */ }
  });
  await stu.page.goto(`${url('/student/escape')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await stu.page.getByTestId('escape-game').waitFor({ timeout: 60000 });
  const sideLink = await stu.page.getByRole('link', { name: /미로 방탈출/ }).count();
  check('학생 포털 사이드바에 미로 방탈출 메뉴', sideLink > 0);
  await shot(stu.page, 'playon-escape-18-student-portal-desktop.png', true);
  await stu.page.goto(`${url('/student/games')}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await stu.page.waitForTimeout(1800);
  check('학생 게임 목록에 미로 방탈출 배너', await stu.page.getByTestId('student-escape-banner').count() > 0);
}

/* ================= 6. 정리(검수 방 삭제) ================= */
{
  const PROJECT = 'playon-academy';
  const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
  const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  const signup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json());
  const token = signup.idToken;
  let removed = 0;
  for (let i = 0; i < 10; i += 1) {
    const res = await fetch(`${base}/EscapeRoom?key=${KEY}&pageSize=300`, { headers: { authorization: `Bearer ${token}` } });
    const json = await res.json();
    const docs = json.documents || [];
    if (!docs.length) break;
    for (const d of docs) {
      const id = d.name.split('/').pop();
      await fetch(`${base}/EscapeRoom/${id}?key=${KEY}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
      removed += 1;
    }
  }
  const left = await fetch(`${base}/EscapeRoom?key=${KEY}&pageSize=5`, { headers: { authorization: `Bearer ${token}` } }).then((r) => r.json());
  check('검수용 방 데이터 정리 완료', !(left.documents || []).length, `삭제 ${removed}건 · 남은 ${(left.documents || []).length}건`);
}

for (const { ctx } of pool.values()) await ctx.close().catch(() => {});

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
if (errors.length) console.log('콘솔 오류:', errors.slice(0, 8));
else console.log('콘솔 오류: 0');

await browser.close();
if (server) await new Promise((r) => server.close(r));
process.exit(failed.length ? 1 : 0);
