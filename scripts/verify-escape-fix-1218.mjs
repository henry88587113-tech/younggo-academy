/**
 * verify-escape-fix-1218.mjs — 플레이온 미로 방탈출 2026-12-18 수정 검증
 *
 *  1) 오답 문 잠금 1.5초 · 피드백 창 닫힘(1.5초)과 동시에 문 잠금 해제 → 바로 재도전
 *  2) 첫 문이 출발점에서 3칸 이상 떨어짐(1칸 옆 금지) — 초등·중등·고등·수능
 *  3) 문제 풀이 제한시간 초등 50 · 중등 60 · 고등 70 · 수능 80초
 *  4) 길 안내 마커: 문 칸 위에 그려지지 않음(픽셀 검사) + 점·화살촉 모양(스크린샷)
 *  5) 콘솔 에러 0건
 *
 * 실행:
 *   node scripts/verify-escape-fix-1218.mjs              (dist 정적 서버)
 *   BASE=live node scripts/verify-escape-fix-1218.mjs    (라이브)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

// playwright 는 작업 환경 공용 모듈(/workspace/tools/node_modules)에 있다 — ESM 은 NODE_PATH 를 보지 않는다.
const requireFromTools = createRequire('/workspace/tools/node_modules/');
const { chromium } = requireFromTools('playwright');

const OUT = process.env.OUT || '/workspace/younggo-academy/captures-escape-fix-1218';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + detail : ''}`);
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
  await new Promise((r) => server.listen(4214, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4214/younggo-academy/';
}
const BUST = process.env.BASE === 'live' ? `?v=${Date.now()}` : '';
const rootUrl = `${BASE}${BUST}#/`;

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.CHROME || '/workspace/tools/pw-chromium/chrome-linux/chrome',
});
const errors = [];
const localNoise = []; // 로컬 정적 서버에서만 나는 Firebase 권한 403(도메인 미허용) — 라이브에서는 0건이어야 한다.
function watch(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = (m.location && m.location().url) || '';
    const text = m.text().slice(0, 200);
    const isLocalFirebase403 = process.env.BASE !== 'live' && /Failed to load resource.*403/.test(text);
    (isLocalFirebase403 ? localNoise : errors).push(`${tag}:c:${text}${loc ? ` @${loc.slice(0, 100)}` : ''}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag}:p:${e.message.slice(0, 200)}`));
}

async function openEscape(page) {
  // 혼자 연습 진행도(localStorage)가 남아 있으면 자동 이어하기로 들어가므로 지우고 연다.
  await page.goto(`${BASE}${BUST}#/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => {
    try {
      localStorage.removeItem('playon_escape_solo_v1');
      sessionStorage.clear();
    } catch (e) { /* noop */ }
  });
  await page.evaluate(() => { window.location.hash = '#/escape'; });
  try {
    await page.getByTestId('escape-game').waitFor({ timeout: Number(process.env.OPEN_TIMEOUT || 60000) });
  } catch (e) {
    const body = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log('DEBUG openEscape fail · url=', page.url(), '· body=', body.slice(0, 900));
    console.log('DEBUG errors=', errors.slice(-5).join(' | '));
    console.log('DEBUG tests=', await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid')).slice(0, 30).join(',')));
    throw e;
  }
}
const state = (page) => page.evaluate(() => window.playonEscape.state());
const levelOf = (page) => page.evaluate(() => {
  const l = window.playonEscape.level();
  return {
    cols: l.cols, rows: l.rows, course: l.course, start: l.start, exit: l.exit, doors: l.doors,
    cells: l.cells.map((c) => ({ n: c.n, e: c.e, s: c.s, w: c.w })),
    meta: { quizSeconds: l.meta?.quizSeconds }, doorSpread: l.doorSpread,
  };
});

const DIR = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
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

/** 출발점에서 문까지 최단 걸음 수 */
function doorSteps(level) {
  return level.doors.map((d) => {
    const p = bfs(level, level.start, d);
    return p ? p.length : Infinity;
  });
}

async function startSolo(page, course) {
  await openEscape(page);
  await page.getByTestId('escape-mode-solo').click();
  await page.getByTestId(`escape-course-${course}`).click();
  await page.getByTestId('escape-solo-start').click();
  await page.getByTestId('escape-play').waitFor({ timeout: 15000 });
  await page.waitForTimeout(450);
}

async function walkToDoor(page, level, door) {
  const st = await state(page);
  const route = bfs(level, st.pos, door);
  const last = route[route.length - 1];
  for (const d of route.slice(0, -1)) {
    await page.keyboard.press(KEY[d]);
    await page.waitForTimeout(110);
  }
  await page.keyboard.press(KEY[last]);
  await page.getByTestId('escape-quiz').waitFor({ timeout: 8000 });
  return last;
}

const EXPECT = { 초등: 50, 중등: 60, 고등: 70, 수능: 80 };

/* ============ 1. 데스크톱: 4개 코스 제한시간·첫 문 거리·콘솔 ============ */
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });

let guidePixels = null; // 초등 시작 직후 픽셀 검사 결과
let elementaryLevel = null;
let elementaryState = null;

for (const course of ['초등', '중등', '고등', '수능']) {
  const page = await ctx.newPage();
  watch(page, `desktop-${course}`);
  await startSolo(page, course);
  const lv = await levelOf(page);
  const st = await state(page);
  check(`${course}: 미로 진입(play)`, st.screen === 'play' && lv.doors.length === st.total, `${lv.cols}x${lv.rows} 문 ${lv.doors.length}개`);
  check(`${course}: 코스 문제 제한시간 설정 ${EXPECT[course]}초`, lv.meta.quizSeconds === EXPECT[course], `quizSeconds=${lv.meta.quizSeconds}`);

  const steps = doorSteps(lv);
  const minSteps = Math.min(...steps);
  check(`${course}: 문이 출발점에서 3칸 이상 떨어짐(1칸 옆 없음)`, minSteps >= 3, `문까지 걸음 ${steps.join('/')} · 최소 ${minSteps}칸`);
  check(`${course}: 문끼리 최소 간격 3칸 이상`, lv.doorSpread.minGap >= 3, `minGap=${lv.doorSpread.minGap}`);

  const nearestIdx = steps.indexOf(minSteps);
  const door = lv.doors[nearestIdx];

  if (course === '초등') {
    // 길 안내 점·화살촉 픽셀 검사 (시작 직후 · 아직 문 안 열림)
    await page.screenshot({ path: path.join(OUT, 'desktop-초등-play.png') });
    guidePixels = await page.evaluate(({ lv, st }) => {
      const canvas = document.querySelector('[data-testid="escape-canvas"]');
      const ctx2 = canvas.getContext('2d');
      const cssSize = parseFloat(canvas.style.width) || canvas.width;
      const dpr = canvas.width / cssSize;
      const viewCells = Number(canvas.dataset.viewCells);
      const cell = Number(canvas.dataset.cell); // CSS px
      // 시작 직후 카메라: view.x=0, view.y=0 → 좌상단 기준(초등은 viewCells=cols 이면 전체 표시)
      const ox = viewCells < lv.cols ? 0 : (lv.cols - viewCells) / 2;
      const oy = viewCells < lv.rows ? 0 : (lv.rows - viewCells) / 2;
      const img = ctx2.getImageData(0, 0, canvas.width, canvas.height).data;
      const W = canvas.width;
      const isGuideGreen = (r, g, b) => g >= 190 && (g - r) >= 30 && (g - b) >= 12;
      const isGuideGreenSoft = (r, g, b) => g >= 70 && (g - r) >= 18 && (g - b) >= 8;
      const countGreen = (cx, cy, halfR, fn) => {
        const x0 = Math.max(0, Math.floor((cx - halfR) * dpr));
        const x1 = Math.min(W - 1, Math.ceil((cx + halfR) * dpr));
        const y0 = Math.max(0, Math.floor((cy - halfR) * dpr));
        const y1 = Math.min(canvas.height - 1, Math.ceil((cy + halfR) * dpr));
        let n = 0;
        for (let y = y0; y <= y1; y += 1) {
          for (let x = x0; x <= x1; x += 1) {
            const i = (y * W + x) * 4;
            if (fn(img[i], img[i + 1], img[i + 2])) n += 1;
          }
        }
        return n;
      };
      // 탈출구까지 BFS 경로에서 문·탈출구 칸을 뺀 첫 6칸 = 길 안내 마커가 그려질 칸
      const DIRS = { n: [0, -1, 's'], e: [1, 0, 'w'], s: [0, 1, 'n'], w: [-1, 0, 'e'] };
      const key = (x, y) => y * lv.cols + x;
      const prev = new Map();
      const seen = new Set([key(st.pos.x, st.pos.y)]);
      const q = [st.pos];
      while (q.length) {
        const cur = q.shift();
        if (cur.x === lv.exit.x && cur.y === lv.exit.y) break;
        for (const d of ['n', 'e', 's', 'w']) {
          const [dx, dy] = DIRS[d];
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= lv.cols || ny >= lv.rows) continue;
          if (lv.cells[key(cur.x, cur.y)][d]) continue;
          if (seen.has(key(nx, ny))) continue;
          seen.add(key(nx, ny));
          prev.set(key(nx, ny), cur);
          q.push({ x: nx, y: ny });
        }
      }
      const path = [];
      let cur = { x: lv.exit.x, y: lv.exit.y };
      while (!(cur.x === st.pos.x && cur.y === st.pos.y)) {
        path.push(cur);
        cur = prev.get(key(cur.x, cur.y));
        if (!cur) break;
      }
      path.reverse();
      const skip = new Set(lv.doors.map((d) => `${d.x},${d.y}`));
      skip.add(`${lv.exit.x},${lv.exit.y}`);
      const guideCells = [];
      for (const c of path) {
        if (skip.has(`${c.x},${c.y}`)) continue;
        guideCells.push(c);
        if (guideCells.length >= 6) break;
      }
      const screenPos = (c) => ({
        x: (c.x + 0.5 - ox) * cell,
        y: (c.y + 0.5 - oy) * cell,
      });
      const guideCounts = guideCells.filter((c) => {
        const s = screenPos(c);
        return s.x > 0 && s.y > 0 && s.x < cssSize && s.y < cssSize;
      }).map((c, idx) => {
        const s = screenPos(c);
        return { cell: c, order: idx, strict: countGreen(s.x, s.y, cell * 0.32, isGuideGreen), soft: countGreen(s.x, s.y, cell * 0.32, isGuideGreenSoft) };
      });
      const doorCounts = lv.doors.filter((d) => {
        const s = screenPos(d);
        return s.x > 0 && s.y > 0 && s.x < cssSize && s.y < cssSize;
      }).map((d) => {
        const s = screenPos(d);
        return { door: d, green: countGreen(s.x, s.y, cell * 0.36, isGuideGreen), soft: countGreen(s.x, s.y, cell * 0.36, isGuideGreenSoft) };
      });
      return { viewCells, cell, cssSize, guideCells, guideCounts, doorCounts };
    }, { lv, st });
    elementaryLevel = lv;
    elementaryState = st;
  }

  // 가장 가까운 문까지 걸어가 퀴즈 열기 → 실제 제한시간 초 확인
  const lastDir = await walkToDoor(page, lv, door);
  const qst = await state(page);
  check(`${course}: 문에 닿으면 퀴즈 열림`, !!qst.quiz && qst.quiz.type === 'choice', qst.quiz ? `type=${qst.quiz.type} prompt=${String(qst.quiz.prompt).slice(0, 26)}` : 'quiz 없음');
  check(`${course}: 실제 퀴즈 제한시간 ${EXPECT[course]}초`, qst.quiz && qst.quiz.seconds === EXPECT[course], `seconds=${qst.quiz?.seconds}`);
  const timerTxt = await page.getByTestId('escape-quiz-timer').innerText().catch(() => '');
  check(`${course}: 화면 남은 시간 표시`, /\d+초/.test(timerTxt), timerTxt.replace(/\s+/g, ' ').trim());
  if (course === '초등') {
    await page.screenshot({ path: path.join(OUT, 'desktop-초등-quiz.png') });
    const st2 = await state(page);
    elementaryState = st2;

    /* ---- 오답 1.5초 잠금 → 모달 닫힘과 동시에 해제 → 바로 재도전 ---- */
    const wrongIdx = st2.quiz.options.findIndex((o) => String(o) !== String(st2.quiz.answer));
    const answerText = String(st2.quiz.answer);
    const wrongAt = Date.now();
    await page.getByTestId(`escape-quiz-option-${wrongIdx}`).click();
    await page.waitForTimeout(250);
    const afterWrong = await state(page);
    check('오답: 오답 수 증가·감점(점수 0으로 유지)', afterWrong.wrong === 1 && afterWrong.score === 0, `wrong=${afterWrong.wrong} score=${afterWrong.score}`);
    const fb = await page.getByTestId('escape-quiz-feedback').innerText().catch(() => '');
    check('오답 안내 문구: 정답 공개 + 1.5초 잠금', /1\.5초/.test(fb) && fb.includes(answerText), fb.replace(/\s+/g, ' ').slice(0, 70));
    await page.screenshot({ path: path.join(OUT, 'desktop-초등-wrong-1.5s.png') });
    // 모달이 닫히는 순간까지(≈1.5초) 잠금이 유지되는지: 0.7초 시점에 아직 모달이 열려 있고 result=wrong
    await page.waitForTimeout(450); // 경과 ≈ 0.7s
    const midQuiz = await state(page);
    const midVisible = await page.getByTestId('escape-quiz').count();
    check('오답 0.7초 시점: 아직 피드백 창(문 잠금 유지)', midQuiz.quiz?.result === 'wrong' && midVisible === 1, `result=${midQuiz.quiz?.result} visible=${midVisible}`);
    const detached = await page.waitForFunction(
      () => window.playonEscape && window.playonEscape.state().quiz === null,
      null, { timeout: 4000, polling: 40 },
    ).then(() => true).catch(() => false);
    const lockMs = Date.now() - wrongAt;
    check('오답 잠금·피드백 창 ≈ 1.5초(1.1~2.2초)에 닫힘', detached && lockMs >= 1100 && lockMs <= 2200, `${lockMs}ms`);
    // 모달이 닫힌 직후 바로 문에 다시 닿으면 퀴즈가 곧바로 다시 열려야 한다
    const retryAt = Date.now();
    await page.keyboard.press(KEY[lastDir]);
    const reopened = await page.getByTestId('escape-quiz').waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
    const reopenMs = Date.now() - retryAt;
    check('잠금 해제 직후 바로 재도전(퀴즈 재오픈)', reopened && reopenMs <= 1500, `${reopenMs}ms`);
    if (reopened) {
      const reSt = await state(page);
      check('재도전 문제: 새 문제·채점 초기화', reSt.quiz && reSt.quiz.result === '', `result=${reSt.quiz?.result ?? 'none'} seconds=${reSt.quiz?.seconds}`);
      const rIdx = reSt.quiz.options.findIndex((o) => String(o) === String(reSt.quiz.answer));
      await page.getByTestId(`escape-quiz-option-${rIdx}`).click();
      await page.waitForTimeout(1400);
      const afterOk = await state(page);
      check('재도전 정답 → 문 열림(+100점·잠금 없음)', afterOk.doors >= 1 && afterOk.score >= 75, `doors=${afterOk.doors} score=${afterOk.score}`);
      check('정답 뒤 이동 가능(잠금 없음)', afterOk.quiz === null);
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'desktop-초등-after-retry.png') });
  }
  await page.close();
}

// 길 안내 픽셀 검사 결과 보고 (초등 시작 직후)
if (guidePixels) {
  const visibleGuides = guidePixels.guideCounts;
  const visibleDoors = guidePixels.doorCounts;
  const headGuides = visibleGuides.slice(0, 2);
  check('길 안내 마커가 경로 칸에 보임(가까운 2칸은 또렷한 초록빛 점)', headGuides.length > 0 && headGuides.every((g) => g.strict >= 3),
    `viewCells=${guidePixels.viewCells} · 칸별 초록픽셀(진함/옅음) ${visibleGuides.map((g) => `${g.cell.x},${g.cell.y}=${g.strict}/${g.soft}`).join(' ')}`);
  check('길 안내 마커가 경로 앞 3칸에 보임(끝으로 갈수록 흐려짐)', visibleGuides.length >= 3 && visibleGuides.slice(0, 3).every((g) => g.soft >= 5),
    visibleGuides.map((g) => `${g.cell.x},${g.cell.y}=${g.soft}`).join(' '));
  check('길 안내 마커가 잠긴 문 칸 위에 겹치지 않음', visibleDoors.every((d) => d.soft === 0),
    visibleDoors.map((d) => `${d.door.id}(${d.door.x},${d.door.y})=${d.green}/${d.soft}`).join(' ') || '보이는 문 없음');
  console.log('  guidePixels:', JSON.stringify({ guideCells: guidePixels.guideCells, visibleGuides, visibleDoors }));
}

/* ============ 2. 모바일(390) 초등: 시작·가이드·콘솔 ============ */
{
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', isMobile: true, hasTouch: true, timezoneId: 'Asia/Seoul' });
  const mp = await mctx.newPage();
  watch(mp, 'mobile');
  await startSolo(mp, '초등');
  const lv = await levelOf(mp);
  const st = await state(mp);
  const steps = doorSteps(lv);
  check('모바일: 문이 출발점에서 3칸 이상', Math.min(...steps) >= 3, `문까지 ${steps.join('/')}`);
  await mp.screenshot({ path: path.join(OUT, 'mobile-초등-play.png') });
  // 모바일에서도 문 칸 위에 길 안내가 겹치지 않는지 픽셀 검사 (초등 viewCells=7, 시작 카메라 좌상단 고정)
  const px = await mp.evaluate(({ lv, st }) => {
    const canvas = document.querySelector('[data-testid="escape-canvas"]');
    const ctx2 = canvas.getContext('2d');
    const cssSize = parseFloat(canvas.style.width) || canvas.width;
    const dpr = canvas.width / cssSize;
    const cell = Number(canvas.dataset.cell);
    const viewCells = Number(canvas.dataset.viewCells);
    const ox = viewCells < lv.cols ? 0 : (lv.cols - viewCells) / 2;
    const oy = viewCells < lv.rows ? 0 : (lv.rows - viewCells) / 2;
    const img = ctx2.getImageData(0, 0, canvas.width, canvas.height).data;
    const W = canvas.width;
    const isGuideGreen = (r, g, b) => g >= 70 && (g - r) >= 18 && (g - b) >= 8;
    const countGreen = (cx, cy, halfR) => {
      const x0 = Math.max(0, Math.floor((cx - halfR) * dpr));
      const x1 = Math.min(W - 1, Math.ceil((cx + halfR) * dpr));
      const y0 = Math.max(0, Math.floor((cy - halfR) * dpr));
      const y1 = Math.min(canvas.height - 1, Math.ceil((cy + halfR) * dpr));
      let n = 0;
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
        const i = (y * W + x) * 4;
        if (isGuideGreen(img[i], img[i + 1], img[i + 2])) n += 1;
      }
      return n;
    };
    const screenPos = (c) => ({ x: (c.x + 0.5 - ox) * cell, y: (c.y + 0.5 - oy) * cell });
    const doorCounts = lv.doors.filter((d) => {
      const s = screenPos(d);
      return s.x > 0 && s.y > 0 && s.x < cssSize && s.y < cssSize;
    }).map((d) => ({ door: d, green: countGreen(screenPos(d).x, screenPos(d).y, cell * 0.36) }));
    return { viewCells, cell, cssSize, doorCounts };
  }, { lv, st });
  check('모바일: 길 안내가 잠긴 문 칸 위에 겹치지 않음', px.doorCounts.every((d) => d.green === 0),
    px.doorCounts.map((d) => `${d.door.id}(${d.door.x},${d.door.y})=${d.green}`).join(' ') || '보이는 문 없음');
  await mctx.close();
}

check('콘솔 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | ') || '0건');
if (localNoise.length) console.log(`  (로컬 전용 제외: Firebase 403 ${localNoise.length}건 — 라이브 도메인에서는 정상)`);

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
console.log(`\n===== 결과: PASS ${results.length - failed.length}/${results.length} · FAIL ${failed.length} =====`);
if (failed.length) {
  failed.forEach((f) => console.log(`  FAIL · ${f.name} · ${f.detail}`));
  process.exit(1);
}
