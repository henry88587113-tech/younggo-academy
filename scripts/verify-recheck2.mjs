// 플레이온 방탈출 — ① 타이핑 창의 이동키 잔여 입력 차단(포커스 게이트) ② 아래쪽 통로/문 칸 통과 점검.
// 실행: BASE=http://127.0.0.1:8144 node scripts/verify-recheck2.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "http://127.0.0.1:8144").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/younggo-academy/captures-recheck2";
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 980, height: 900 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource|403|permission/i.test(m.text())) errors.push(m.text()); });

const state = () => page.evaluate(() => window.playonEscape.state());
const quiz = () => page.evaluate(() => window.playonEscape.state().quiz);

const nextDoor = () => page.evaluate(() => {
  const api = window.playonEscape;
  const level = api.level();
  const opened = new Set(api.state().opened);
  const door = level.doors.find((d) => !opened.has(d.id));
  return door ? door.id : null;
});

async function walkInto(doorId) {
  for (let step = 0; step < 90; step += 1) {
    const st = await state();
    if (st.quiz) return true;
    const dir = await page.evaluate((id) => {
      const api = window.playonEscape;
      const level = api.level();
      const door = level.doors.find((d) => d.id === id);
      return door ? api.nextStep(door) : null;
    }, doorId);
    if (!dir) return false;
    await page.evaluate((d) => window.playonEscape.move(d), dir);
    await page.waitForTimeout(110);
  }
  return Boolean((await state()).quiz);
}

async function answerCurrent() {
  const info = await quiz();
  if (!info) return false;
  if (info.result) { await page.waitForTimeout(1300); return true; }
  if (info.type === "typing") {
    await page.locator('[data-testid="escape-quiz"] input').first().fill(info.answer);
    await page.locator('[data-testid="escape-quiz-submit"]').first().click();
  } else if (info.type === "order") {
    const pool = page.locator('[data-testid="escape-quiz-order-pool"] button');
    const count = await pool.count();
    const words = String(info.answer || "").split(/\s+/).filter(Boolean);
    const used = new Set();
    for (const w of words) {
      for (let i = 0; i < count; i += 1) {
        if (used.has(i)) continue;
        if ((await pool.nth(i).innerText()).trim() === w) { await pool.nth(i).click(); used.add(i); break; }
      }
    }
    for (let i = 0; i < count; i += 1) if (!used.has(i)) await pool.nth(i).click().catch(() => {});
    await page.locator('[data-testid="escape-quiz-submit"]').first().click();
  } else {
    await page.locator('[data-testid="escape-quiz-option"]', { hasText: info.answer }).first().click();
  }
  await page.waitForTimeout(1500);
  return true;
}

// ── 혼자 연습(초등) 시작 ─────────────────────────────────────
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-testid="escape-setup"]', { timeout: 30000 });
await page.locator('[data-testid="escape-course-초등"]').first().click().catch(() => {});
await page.locator('[data-testid="escape-solo-start"]').first().click();
await page.waitForFunction(() => window.playonEscape && window.playonEscape.state().screen === "play", { timeout: 30000 });
await page.waitForTimeout(3600);

check("혼자 연습(초등) 시작", (await state()).screen === "play", JSON.stringify((await state()).pos));

// ── ② 통로 점검: 미로 벽이 서로 맞는지(대칭)·아래로 통과 가능한지 ──
const corridor = await page.evaluate(() => {
  const level = window.playonEscape.level();
  const dirs = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  const opp = { n: "s", s: "n", w: "e", e: "w" };
  const at = (x, y) => level.cells[y * level.cols + x];
  // 벽 대칭 검사(열린 곳은 양쪽 다 열려 있어야 실제로 지나갈 수 있다)
  let mismatches = 0;
  let openDown = 0;
  for (let y = 0; y < level.rows; y += 1) {
    for (let x = 0; x < level.cols; x += 1) {
      for (const [dir, [dx, dy]] of Object.entries(dirs)) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) continue;
        const here = at(x, y)[dir];
        const there = at(nx, ny)[opp[dir]];
        if (here !== there) mismatches += 1;
        if (dir === "s" && !here) openDown += 1;
      }
    }
  }
  // 문 칸이 막다른 길(열린 면 1개)인지
  const deadEndDoors = level.doors.filter((door) => {
    const cell = at(door.x, door.y);
    const open = ["n", "e", "s", "w"].filter((d) => !cell[d]).length;
    return open < 2;
  }).length;
  return { cols: level.cols, rows: level.rows, doors: level.doors.length, mismatches, openDown, deadEndDoors };
});
check("미로 벽이 양쪽에서 맞는다(열린 곳은 실제로 지나갈 수 있음)", corridor.mismatches === 0, `어긋난 벽 ${corridor.mismatches}개`);
check("아래로 열린 통로가 있다(내려갈 길이 존재)", corridor.openDown > 0, `아래로 열린 칸 ${corridor.openDown}개`);
check("문 칸이 막다른 길이 아니다(들어가고 나올 수 있음)", corridor.deadEndDoors === 0, `막다른 문 ${corridor.deadEndDoors}개`);

// 실제로 아래로 걸어 내려가 본다 — 시작점에서 '아래로 열린' 칸을 찾아 내려간다.
const walked = await page.evaluate(async () => {
  const api = window.playonEscape;
  const level = api.level();
  const at = (x, y) => level.cells[y * level.cols + x];
  const openS = (x, y) => y >= 0 && y < level.rows && x >= 0 && x < level.cols && !at(x, y).s;
  let pos = api.state().pos;
  if (!openS(pos.x, pos.y)) {
    // 아래로 열린 칸으로 먼저 이동(문이 아닌 칸만)
    const target = [];
    for (let y = 0; y < level.rows; y += 1) for (let x = 0; x < level.cols; x += 1) if (openS(x, y)) target.push({ x, y });
    if (!target.length) return { ok: false, reason: "no-down" };
    const doorCells = new Set(level.doors.map((d) => `${d.x},${d.y}`));
    const pick = target.find((c) => !doorCells.has(`${c.x},${c.y}`));
    if (!pick) return { ok: false, reason: "only-door" };
    for (let i = 0; i < 120; i += 1) {
      const dir = api.nextStep(pick);
      if (!dir) break;
      api.move(dir);
      await new Promise((r) => setTimeout(r, 70));
      if (api.state().quiz) return { ok: false, reason: "quiz-blocked" };
      const p = api.state().pos;
      if (p.x === pick.x && p.y === pick.y) break;
    }
    pos = api.state().pos;
  }
  const before = { ...api.state().pos };
  api.move("s");
  await new Promise((r) => setTimeout(r, 260));
  const after = api.state().pos;
  return { ok: after.y === before.y + 1, before, after };
});
check("실제로 아래 칸으로 걸어 내려간다(충돌 판정 정상)", walked.ok, JSON.stringify(walked));

// ── ① 타이핑 창 포커스 게이트 ────────────────────────────────
let gateChecked = false;
for (let i = 0; i < 4 && !gateChecked; i += 1) {
  const doorId = await nextDoor();
  if (!doorId) break;
  await walkInto(doorId);
  for (let attempt = 0; attempt < 4 && !gateChecked; attempt += 1) {
    const info = await quiz();
    if (!info) break;
    if (info.type === "typing") {
      gateChecked = true;
      const focusedRightAway = await page.evaluate(() => {
        const input = document.querySelector('[data-testid="escape-quiz"] input');
        return Boolean(input) && document.activeElement === input;
      });
      const valueRightAway = await page.evaluate(() => document.querySelector('[data-testid="escape-quiz"] input')?.value ?? "");
      await page.screenshot({ path: `${OUT}/01-typing-open.png` });
      check("타이핑 창이 열린 직후 입력창에 포커스가 가지 않는다(이동키 잔여 입력 차단)", !focusedRightAway, `focused=${focusedRightAway}`);
      check("타이핑 창이 열린 직후 입력값이 비어 있다", valueRightAway === "", `value='${valueRightAway}'`);
      await page.waitForTimeout(450);
      const focusedLater = await page.evaluate(() => {
        const input = document.querySelector('[data-testid="escape-quiz"] input');
        return Boolean(input) && document.activeElement === input;
      });
      check("잠시 뒤 입력창에 포커스가 간다(바로 타이핑 가능)", focusedLater, `focused=${focusedLater}`);
      const beforeDoors = (await state()).doors;
      await page.locator('[data-testid="escape-quiz"] input').first().fill(info.answer);
      await page.locator('[data-testid="escape-quiz-submit"]').first().click();
      await page.waitForTimeout(1600);
      check("타이핑 정답이 정상 제출된다", (await state()).doors >= beforeDoors, `doors=${beforeDoors}→${(await state()).doors}`);
      break;
    }
    if (info.result) await page.waitForTimeout(1300);
    else await answerCurrent();
  }
  if (!gateChecked) await answerCurrent();
}
if (!gateChecked) check("타이핑 문에서 포커스 게이트 확인", false, "타이핑 문을 열지 못함");

check("콘솔 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\n${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS`);
await browser.close();
process.exit(report.failures.length ? 1 : 0);
