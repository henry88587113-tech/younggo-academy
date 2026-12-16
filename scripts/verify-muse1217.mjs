// 플레이온 — 2026-12-17 뮤즈 00:56 FAIL 재현 검증 (라이브)
// 실행: BASE=https://henry88587113-tech.github.io/younggo-academy node scripts/verify-muse1217.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "https://henry88587113-tech.github.io/younggo-academy").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/younggo-academy/captures-muse1217";
fs.mkdirSync(OUT, { recursive: true });
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({
  args: ["--no-sandbox"],
  executablePath: process.env.CHROME || "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell",
});
const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource|401|403|permission|net::ERR/i.test(m.text())) errors.push(m.text().slice(0, 200));
});

/* ① 방탈출 — 문제 수 표기 */
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
const counts = await page.evaluate(() => {
  const t = document.body.innerText;
  const per = [...document.querySelectorAll('[data-testid^="escape-course-count-"]')].map((el) => el.innerText);
  return { text: t.replace(/\n+/g, " | ").slice(0, 400), per, has1652: /1,652문항에서|1,652문항 연동/.test(t), has328: /328/.test(t) };
});
check("방탈출: 코스별 82문항 표기", counts.per.every((x) => /82/.test(x)) && counts.per.length === 4, counts.per.join(" / "));
check("방탈출: 헤더 문항 수 표기(328)", counts.has328 && !counts.has1652, counts.text.slice(0, 200));

/* ② 혼자 연습 — 단타 이동 + 새로고침 이어하기 */
await page.locator('[data-testid="escape-mode-solo"]').click().catch(() => {});
await page.waitForTimeout(300);
await page.locator('[data-testid="escape-course-초등"]').click().catch(() => {});
await page.waitForTimeout(300);
await page.locator('[data-testid="escape-solo-start"]').click().catch(() => {});
await page.waitForTimeout(3500);
let st = await page.evaluate(() => (window.playonEscape ? window.playonEscape.state() : null));
check("혼자 연습: play 진입", !!st && st.screen === "play", JSON.stringify(st && { screen: st.screen, total: st.total, countdown: st.countdownLeft }));
if (st && st.screen !== "play") {
  await page.waitForTimeout(2000);
  st = await page.evaluate(() => window.playonEscape?.state() || null);
}
const startPos = st?.pos || null;
const startTotal = st?.total || 0;
const startCourse = await page.evaluate(() => window.playonEscape?.level()?.course || "");
const startSeed = await page.evaluate(() => window.playonEscape?.level()?.seed || 0);
// 방향키 단타 3회 → 정확히 3칸(문을 만나면 멈춤)
let moved = 0;
let before = { ...startPos };
for (let i = 0; i < 3; i += 1) {
  const dirs = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
  let step = false;
  for (const key of dirs) {
    const prev = await page.evaluate(() => window.playonEscape.state().pos);
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    const now = await page.evaluate(() => window.playonEscape.state());
    if (now.quiz) { await page.keyboard.press("Escape").catch(() => {}); step = true; break; }
    if (now.pos.x !== prev.x || now.pos.y !== prev.y) {
      check(`혼자 연습: 단타 ${i + 1}회 = 1칸`, Math.abs(now.pos.x - prev.x) + Math.abs(now.pos.y - prev.y) === 1, `${JSON.stringify(prev)}→${JSON.stringify(now.pos)}`);
      moved += 1;
      step = true;
      break;
    }
  }
  if (!step) break;
}
const afterMove = await page.evaluate(() => window.playonEscape.state());
const posBeforeReload = afterMove.pos;
const elapsedBefore = afterMove.elapsedMs;
const savedRaw = await page.evaluate(() => localStorage.getItem("playon_escape_solo_v1"));
const saved = savedRaw ? JSON.parse(savedRaw) : null;
check("혼자 연습: 진행 저장(코스·시드·위치)", !!saved && saved.course === startCourse && saved.seed === startSeed && saved.px === posBeforeReload.x && saved.py === posBeforeReload.y,
  saved ? `saved=(${saved.course}/${saved.seed}) px=${saved.px},${saved.py} pos=${posBeforeReload.x},${posBeforeReload.y} elapsed=${saved.elapsed_ms}` : "저장값 없음");

await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(6000);
const after = await page.evaluate(() => (window.playonEscape ? { st: window.playonEscape.state(), lvl: window.playonEscape.level() } : null));
check("혼자 연습: 새로고침 후 같은 코스 유지", !!after && after.lvl?.course === startCourse && after.st.total === startTotal,
  after ? `course=${after.lvl?.course} doors=${after.st.total} (기대 ${startCourse}/${startTotal})` : "복원 실패");
check("혼자 연습: 새로고침 후 위치 유지", !!after && after.st.pos.x === posBeforeReload.x && after.st.pos.y === posBeforeReload.y,
  after ? `pos=${JSON.stringify(after.st.pos)} (기대 ${JSON.stringify(posBeforeReload)})` : "");
const elapsedAfter = after?.st?.elapsedMs ?? 0;
check("혼자 연습: 새로고침 후 타이머 유지(오차 15초 이내)", Math.abs(elapsedAfter - elapsedBefore) < 15000,
  `before=${Math.round(elapsedBefore / 1000)}s after=${Math.round(elapsedAfter / 1000)}s`);
check("혼자 연습: 새로고침 후 아바타 이동 가능", !!after && after.st.screen === "play",
  after ? `screen=${after.st.screen}` : "");
if (after && after.st.screen === "play") {
  const p0 = after.st.pos;
  let okMove = false;
  for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
    const prev = await page.evaluate(() => window.playonEscape.state().pos);
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    const now = await page.evaluate(() => window.playonEscape.state());
    if (now.quiz) { okMove = true; break; }
    if (now.pos.x !== prev.x || now.pos.y !== prev.y) { okMove = true; break; }
  }
  check("혼자 연습: 새로고침 이어하기 후 첫 단타로 이동", okMove, JSON.stringify(p0));
}
await page.screenshot({ path: `${OUT}/solo-resume.png` });

/* ③ 나가기 → 다시 시작해도 움직임 */
const exitBtn = page.getByRole("button", { name: /나가기|로비|설정/ }).first();
if (await exitBtn.count()) { await exitBtn.click().catch(() => {}); await page.waitForTimeout(1200); }
if ((await page.locator('[data-testid="escape-solo-start"]').count()) === 0) {
  await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  await page.locator('[data-testid="escape-mode-solo"]').click().catch(() => {});
  await page.locator('[data-testid="escape-solo-start"]').click().catch(() => {});
  await page.waitForTimeout(3500);
} else {
  await page.locator('[data-testid="escape-solo-start"]').click().catch(() => {});
  await page.waitForTimeout(3500);
}
let okRestart = false;
for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "d", "s", "a", "w"]) {
  const prev = await page.evaluate(() => window.playonEscape?.state()?.pos || null);
  await page.keyboard.press(key);
  await page.waitForTimeout(300);
  const now = await page.evaluate(() => window.playonEscape?.state() || null);
  if (now?.quiz) { okRestart = true; break; }
  if (prev && now && (now.pos.x !== prev.x || now.pos.y !== prev.y)) { okRestart = true; break; }
}
check("혼자 연습: 나갔다 다시 시작해도 이동", okRestart, "");

/* ④ 체험 게임 이어하기 초기화 */
await page.goto(`${BASE}/#/demo`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
const demoOpen = page.getByRole("button", { name: /타이핑|GAME-001|영어 단어 타이핑/ }).first();
if (await demoOpen.count()) { await demoOpen.click().catch(() => {}); await page.waitForTimeout(2000); }
const demoStart = page.getByRole("button", { name: /시작|체험 시작|바로 시작/ }).first();
if (await demoStart.count()) { await demoStart.click().catch(() => {}); await page.waitForTimeout(2500); }
const demoState = await page.evaluate(() => {
  const t = document.body.innerText;
  return { stats: document.querySelector('[data-testid="game-stats"]')?.innerText || "", head: t.replace(/\n+/g, " | ").slice(0, 260) };
});
check("체험 게임: 첫 진입 0/5 (완료 상태 아님)", /0\b/.test(demoState.stats) && !/✓\s*5|5\/5/.test(demoState.stats), `stats=${demoState.stats} | ${demoState.head}`);
await page.screenshot({ path: `${OUT}/demo-first.png` });

report.errors = errors.slice(0, 10);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log("\n== 실패:", report.failures.length ? report.failures.join(" / ") : "없음");
console.log("== 콘솔 에러:", errors.length);
for (const e of errors.slice(0, 8)) console.log("   ", e);
await browser.close();
