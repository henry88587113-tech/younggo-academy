/**
 * e2e-escape-play.mjs — 플레이온(younggo-academy) 미로 방탈출 4레벨 실플레이 검수
 *
 *   node tests/e2e-escape-play.mjs
 *
 * · Math.random 을 고정해 미로 시드를 예측하고, Node 에서 같은 시드로 미로를 만들어
 *   실제 화면에서 그 경로대로 걸으며 잠긴 문을 모두 열고 탈출구까지 간다.
 * · 문제는 화면의 발문·보기를 방탈출 풀(82문항)과 대조해 정답을 찾아 누른다.
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ESCAPE_COURSES, buildEscapeLevel, canWalk } from '../src/lib/escapeMaze.js';
import { buildEscapeQuizPool } from '../src/lib/escapeQuiz.js';

const { chromium } = pw;
const DIST = path.resolve('dist');
const SHOTS = path.resolve('../handoffs/📚-영고-플레이온-배틀링고-문제-방탈출-보강-및-앱-설치-pwa-검수/work/shots');
fs.mkdirSync(SHOTS, { recursive: true });

const RAND = 0.37373737;
const SEED = Math.floor(RAND * 1e9);
const DIRS = { n: { dx: 0, dy: -1 }, e: { dx: 1, dy: 0 }, s: { dx: 0, dy: 1 }, w: { dx: -1, dy: 0 } };
const KEY = { n: 'ArrowUp', s: 'ArrowDown', e: 'ArrowRight', w: 'ArrowLeft' };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const PREFIX = '/younggo-academy/';
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  if (!url.startsWith(PREFIX)) {
    res.writeHead(302, { location: `${PREFIX}${url === '/' ? '' : url.replace(/^\//, '')}` });
    return res.end();
  }
  const rel = url.slice(PREFIX.length) || 'index.html';
  let file = path.join(DIST, rel);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}${PREFIX}`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

function solve(level) {
  const { cols, start, exit } = level;
  const key = (x, y) => y * cols + x;
  const prev = new Map([[key(start.x, start.y), null]]);
  const q = [start];
  while (q.length) {
    const c = q.shift();
    if (c.x === exit.x && c.y === exit.y) break;
    for (const [d, v] of Object.entries(DIRS)) {
      if (!canWalk(level, c.x, c.y, d)) continue;
      const nx = c.x + v.dx;
      const ny = c.y + v.dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, { from: c, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  const steps = [];
  let cur = { x: exit.x, y: exit.y };
  while (prev.get(key(cur.x, cur.y))) {
    const step = prev.get(key(cur.x, cur.y));
    steps.unshift(step.dir);
    cur = step.from;
  }
  return steps;
}

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const browser = await chromium.launch({
  executablePath: '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--mute-audio'],
});

for (const course of ESCAPE_COURSES) {
  const level = buildEscapeLevel(course.id, SEED);
  const steps = solve(level);
  const pool = buildEscapeQuizPool(course.id);
  console.log(`\n── ${course.id}: 미로 ${level.cols}x${level.rows} · 문 ${level.doorTotal}개 · 경로 ${steps.length}칸 · 방탈출 풀 ${pool.length}문항`);

  const ctx = await browser.newContext({ viewport: { width: 980, height: 1000 }, locale: 'ko-KR' });
  await ctx.route('**/firestore.googleapis.com/**', (r) => r.abort());
  await ctx.route('**/identitytoolkit.googleapis.com/**', (r) => r.abort());
  await ctx.addInitScript((v) => { Math.random = () => v; }, RAND);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.goto(`${base}#/escape`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="escape-solo-start"]', { timeout: 45000 });
  await page.click(`[data-testid="escape-course-${course.id}"]`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/playon-setup-${course.id}.png` });
  await page.click('[data-testid="escape-solo-start"]');
  await page.waitForSelector('[data-testid="escape-play"]', { timeout: 15000 });
  await page.waitForTimeout(1500);

  const hud0 = await page.textContent('[data-testid="escape-hud-doors"]').catch(() => '');
  check(`[플레이온 ${course.id}] 시작 HUD 0/${level.doorTotal}`, hud0.includes(`0/${level.doorTotal}`), hud0.trim());

  let asked = 0;
  let right = 0;
  let unclear = 0;
  let shot = false;
  const pos = { ...level.start };
  const stepPos = (p, d) => ({ x: p.x + DIRS[d].dx, y: p.y + DIRS[d].dy });

  const handleQuiz = async () => {
    await page.waitForTimeout(220);
    const enabled = page.locator('[data-testid^="escape-quiz-option-"]:not([disabled])');
    if ((await enabled.count()) === 0) {
      // 이미 답이 처리된 창 → 닫힐 때까지 기다린다
      await page.waitForTimeout(1400);
      return false;
    }
    asked += 1;
    const prompt = norm(await page.textContent('[data-testid="escape-quiz-prompt"]').catch(() => ''));
    const labels = page.locator('[data-testid^="escape-quiz-option-"] span.min-w-0');
    const opts = (await labels.allTextContents()).map(norm);
    const hit = pool.find((q) => norm(q.prompt) === prompt && [...q.options].map(norm).sort().join('|') === [...opts].sort().join('|'));
    if (!hit) unclear += 1;
    if (!shot) { await page.screenshot({ path: `${SHOTS}/playon-quiz-${course.id}.png` }); shot = true; }
    const index = hit ? opts.findIndex((o) => o === norm(hit.answer)) : 0;
    const btn = page.locator(`[data-testid="escape-quiz-option-${Math.max(0, index)}"]`);
    await btn.click({ timeout: 5000 }).catch(async () => { await enabled.first().click().catch(() => {}); });
    await page.waitForTimeout(350);
    const fb = await page.textContent('[data-testid="escape-quiz-feedback"]').catch(() => '');
    const ok = /정답|Correct|correct/.test(fb);
    if (ok) right += 1;
    await page.waitForTimeout(1400); // 문이 열리고 아바타가 문 칸으로 이동
    return ok;
  };

  for (const dir of steps) {
    const target = stepPos(pos, dir);
    let moved = false;
    for (let attempt = 0; attempt < 3 && !moved; attempt += 1) {
      await page.keyboard.press(KEY[dir]);
      await page.waitForTimeout(160);
      if (await page.locator('[data-testid="escape-quiz"]').count()) {
        const opened = await handleQuiz();
        if (opened) moved = true;
        else await page.waitForTimeout(500); // 잠금/시간초과 → 같은 방향 다시 시도
      } else {
        moved = true;
      }
    }
    if (moved) { pos.x = target.x; pos.y = target.y; }
  }
  await page.waitForTimeout(1600);
  check(`[플레이온 ${course.id}] 잠긴 문 ${level.doorTotal}개 문제 풀이`, asked === level.doorTotal, `${asked}개`);
  check(`[플레이온 ${course.id}] 정답 처리`, right === asked, `${right}/${asked}${unclear ? ` · 화면-풀 대조 실패 ${unclear}` : ''}`);
  const finished = await page.locator('[data-testid="escape-result"]').count();
  check(`[플레이온 ${course.id}] 탈출 완료 화면`, finished === 1);
  if (finished) {
    const cards = (await page.textContent('[data-testid="escape-result"]')).replace(/\s+/g, ' ').trim();
    console.log(`   결과: ${cards.slice(0, 120)}`);
  }
  await page.screenshot({ path: `${SHOTS}/playon-result-${course.id}.png` });
  check(`[플레이온 ${course.id}] 콘솔 에러 없음`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✅ 전체 통과' : `❌ 실패 ${failed.length}건`} · 검사 ${results.length}항목`);
process.exit(failed.length === 0 ? 0 : 1);
