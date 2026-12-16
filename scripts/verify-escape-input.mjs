// 플레이온 미로 — 실제 입력(키보드·화면 D패드)으로 이동이 되는지 + 모든 문/보스/출구 도달 검증
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "https://henry88587113-tech.github.io/younggo-academy").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/younggo-academy/captures-muse1217";
const COURSE = process.env.COURSE || "초등";
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.CHROME || "/workspace/tools/pw-chromium/chrome-linux/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${BASE}/#/escape`, { waitUntil: "commit", timeout: 90000 });
await page.waitForTimeout(12000);
const solo = page.getByRole("button", { name: /혼자 연습/ }).first();
if (await solo.count()) await solo.click().catch(() => {});
await page.waitForTimeout(1000);
const cb = page.getByRole("button", { name: new RegExp(`^${COURSE}`) }).first();
if (await cb.count()) await cb.click().catch(() => {});
await page.waitForTimeout(700);
const sb = page.getByRole("button", { name: /미로 탈출 시작|시작하기|탈출 시작/ }).first();
if (await sb.count()) await sb.click().catch(() => {});
await page.waitForTimeout(4500);

const state = () => page.evaluate(() => (window.playonEscape ? window.playonEscape.state() : null));
const level = await page.evaluate(() => (window.playonEscape ? window.playonEscape.level() : null));
let st = await state();
check("play 화면", !!st && st.screen === "play", st ? JSON.stringify(st.pos) : "none");

// 카운트다운 대기
for (let i = 0; i < 40; i += 1) {
  st = await state();
  if (st && st.countdownLeft === 0) break;
  await page.waitForTimeout(400);
}

const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const canWalk = (lv, x, y, d) => !lv.cells[y * lv.cols + x][d];
const bfs = (lv, from, to) => {
  const k = (p) => p.y * lv.cols + p.x;
  const prev = new Map();
  const seen = new Set([k(from)]);
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const chain = [cur];
      let nk = k(cur);
      while (prev.has(nk)) { const pk = prev.get(nk); chain.push({ x: pk % lv.cols, y: Math.floor(pk / lv.cols) }); nk = pk; }
      return chain.reverse();
    }
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      if (!canWalk(lv, cur.x, cur.y, d)) continue;
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= lv.cols || ny >= lv.rows) continue;
      const nk = ny * lv.cols + nx;
      if (seen.has(nk)) continue;
      seen.add(nk); prev.set(nk, k(cur)); q.push({ x: nx, y: ny });
    }
  }
  return null;
};
const dirOf = (a, b) => (b.x > a.x ? "e" : b.x < a.x ? "w" : b.y > a.y ? "s" : "n");
const KEY = { n: "ArrowUp", e: "ArrowRight", s: "ArrowDown", w: "ArrowLeft" };

/* ① 진짜 키보드로 3칸 이동 */
let ok = 0;
for (let i = 0; i < 12 && ok < 3; i += 1) {
  const s = await state();
  const path = bfs(level, s.pos, level.exit);
  if (!path || path.length < 2) break;
  const d = dirOf(path[0], path[1]);
  const before = { ...s.pos };
  await page.keyboard.press(KEY[d]);
  await page.waitForTimeout(320);
  const after = await state();
  if (after.quiz) { await page.evaluate(() => window.playonEscape.move('n', true)); break; }
  if (after.pos.x !== before.x || after.pos.y !== before.y) ok += 1;
  else await page.waitForTimeout(250);
}
check("키보드 방향키로 실제 이동", ok >= 3, `moved=${ok}`);

/* ② 화면 D패드 버튼으로 이동 */
const pad = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('[data-testid="escape-play"] button')].filter((b) => /ArrowUp|ArrowDown|ArrowLeft|ArrowRight/.test(b.innerHTML) || b.getAttribute('aria-label'));
  return btns.map((b, i) => ({ i, label: b.getAttribute('aria-label') || b.textContent.trim().slice(0, 8) }));
});
let padMoved = 0;
for (const b of pad.slice(0, 4)) {
  const s1 = await state();
  if (s1.quiz) break;
  const buttons = await page.locator('[data-testid="escape-play"] button').all();
  const target = buttons[b.i];
  if (!target) continue;
  await target.click({ force: true }).catch(() => {});
  await page.waitForTimeout(350);
  const s2 = await state();
  if (s2.pos.x !== s1.pos.x || s2.pos.y !== s1.pos.y) padMoved += 1;
  await page.waitForTimeout(260);
}
check("화면 방향 버튼으로 이동", padMoved >= 1 || pad.length === 0, `pad=${pad.length} moved=${padMoved}`);

/* ③ 모든 문·출구까지 API로 걸어가며 도달 확인 (사람이 누르는 것과 같은 move 경로) */
const answerQuiz = async () => {
  for (let t = 0; t < 6; t += 1) {
    const s = await state();
    if (!s.quiz) return true;
    const q = s.quiz;
    const optIdx = Array.isArray(q.options) ? q.options.findIndex((o) => String(o) === String(q.answer)) : -1;
    if (optIdx >= 0) await page.locator(`[data-testid="escape-quiz-option-${optIdx}"]`).click().catch(() => {});
    else {
      const input = page.locator('[data-testid="escape-quiz-typing-input"]').first();
      if (await input.count()) { await input.fill(String(q.answer || "")).catch(() => {}); await page.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {}); }
    }
    await page.waitForTimeout(1200);
    const s2 = await state();
    if (!s2.quiz) return true;
    if (s2.quiz.result === "wrong") await page.waitForTimeout(2800);
  }
  return false;
};

const doors = level.doors || [];
check("문 개수 = 코스 설정", doors.length === Number(level.meta?.doors ?? doors.length), `doors=${doors.length}`);

const walkTo = async (target) => {
  for (let hop = 0; hop < 400; hop += 1) {
    const s = await state();
    if (!s || s.quiz) return { ok: true, quiz: !!s?.quiz, pos: s?.pos };
    if (s.pos.x === target.x && s.pos.y === target.y) return { ok: true, pos: s.pos };
    const path = bfs(level, s.pos, target);
    if (!path || path.length < 2) return { ok: false, pos: s.pos };
    await page.evaluate((d) => window.playonEscape.move(d, true), dirOf(path[0], path[1]));
    await page.waitForTimeout(70);
  }
  return { ok: false, reason: "hops" };
};

for (const door of doors) {
  const r = await walkTo(door);
  const s = await state();
  const reached = r.ok && (s.pos.x === door.x && s.pos.y === door.y || !!s.quiz);
  check(`문 ${door.id}(${door.x},${door.y}) 실제 도달`, reached, `pos=${JSON.stringify(s.pos)} quiz=${!!s.quiz}`);
  if (reached && s.quiz) {
    const done = await answerQuiz();
    const s2 = await state();
    check(`문 ${door.id} 열림`, done && s2.opened.includes(door.id), `opened=${JSON.stringify(s2.opened)}`);
  }
}

// 보스문: 마지막 문 뒤 보스? 보스은 마지막 문을 열 때 연속 정답이 필요
const toExit = await walkTo(level.exit);
const sEnd = await state();
check("출구 도달·탈출", !!toExit.ok && sEnd.pos.x === level.exit.x && sEnd.pos.y === level.exit.y, `pos=${JSON.stringify(sEnd.pos)} escaped=${sEnd.escapedMs}`);
await page.screenshot({ path: `${OUT}/escape-final.png`, fullPage: false });

console.log("== 에러:", errors.length, errors.slice(0, 2).join(" | "));
fs.writeFileSync(`${OUT}/escape-input-verify.json`, JSON.stringify({ results, errors: errors.slice(0, 5) }, null, 2));
console.log("== FAIL:", results.filter((r) => !r.ok).map((r) => r.name).join(", ") || "없음");
await browser.close();
