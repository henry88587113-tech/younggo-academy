// 플레이온 — 홈 체험 다이얼로그 레이아웃(C/D·다음 버튼 한 화면) + 체험 새로고침 이어하기 라이브 검증
import { chromium } from "playwright";
import fs from "node:fs";
const BASE = (process.env.BASE || "https://henry88587113-tech.github.io/younggo-academy").replace(/\/$/, "");
const OUT = "/workspace/younggo-academy/captures-muse1217";
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok, d }); console.log(`${ok ? "PASS" : "FAIL"} · ${n}${d ? ` · ${d}` : ""}`); };

const browser = await chromium.launch({ args: ["--no-sandbox"], executablePath: process.env.CHROME || "/workspace/tools/pw-chromium/chrome-linux/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${BASE}/?v=${Date.now()}#/`, { waitUntil: "commit", timeout: 90000 });
await page.waitForTimeout(12000);

const card = page.locator('[data-testid="public-demo-card-GAME-003"]').first();
if (await card.count()) await card.scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(600);
if (await card.count()) await card.click().catch(() => {});
await page.waitForTimeout(1500);
const startBtn = page.getByRole("button", { name: /문항 체험 시작/ }).first();
if (await startBtn.count()) await startBtn.click().catch(() => {});
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/demo-quiz.png` });

const geom = await page.evaluate(() => {
  const dlg = document.querySelector('[data-testid="demo-trial-dialog"]');
  if (!dlg) return null;
  const r = dlg.getBoundingClientRect();
  const btns = [...dlg.querySelectorAll('button')].map((b) => ({ t: b.innerText.trim().slice(0, 14), r: b.getBoundingClientRect() }));
  const optD = btns.find((b) => /^D|^4/.test(b.t) || b.t.length > 0 && b.r.top > r.top + r.height * 0.55);
  const next = btns.find((b) => /다음 문제|다음/.test(b.t));
  const inView = (b) => b && b.r.top >= r.top - 1 && b.r.bottom <= r.bottom + 1;
  return {
    dialog: { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) },
    scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
    needsScroll: dlg.scrollHeight > dlg.clientHeight + 2,
    buttons: btns.map((b) => ({ t: b.t, top: Math.round(b.r.top), bottom: Math.round(b.r.bottom), visible: inView(b) })),
    nextVisible: inView(next),
    lastOptionVisible: btns.filter((b) => /^[A-D]$/.test(b.t) || /^[1-4]$/.test(b.t)).every(inView),
  };
});
console.log("geom:", JSON.stringify(geom && { needsScroll: geom.needsScroll, nextVisible: geom.nextVisible, scrollH: geom.scrollH, clientH: geom.clientH }));
check("체험 다이얼로그: 내부 스크롤 없이 한 화면", !!geom && !geom.needsScroll, geom ? `scrollH=${geom.scrollH} clientH=${geom.clientH}` : "다이얼로그 없음");
// 답을 고른 뒤(해설·다음 버튼이 뜬 상태)에도 잘리지 않는지 — 가장 높은 상태
await page.locator('[data-testid="game-option-0"]').first().click().catch(() => {});
await page.waitForTimeout(1500);
const after = await page.evaluate(() => {
  const dlg = document.querySelector('[data-testid="demo-trial-dialog"]');
  const r = dlg.getBoundingClientRect();
  const next = [...dlg.querySelectorAll('button')].find((b) => /다음 문제|다음/.test(b.innerText));
  const d = (next || {}).getBoundingClientRect ? next.getBoundingClientRect() : null;
  return { scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, hasNext: !!next, nextBottom: d ? Math.round(d.bottom) : null, dialogBottom: Math.round(r.bottom), nextVisible: !!next && d.bottom <= r.bottom + 1 };
});
console.log("after-answer:", JSON.stringify(after));
check("체험 다이얼로그: 답한 뒤에도 [다음 문제]가 잘리지 않음", after.hasNext && after.nextVisible && after.scrollH <= after.clientH + 2, JSON.stringify(after));
await page.screenshot({ path: `${OUT}/demo-after-answer.png` });

/* 2문항 풀이 후 새로고침 → 이어하기 */
const answerTwo = async () => {
  for (let i = 0; i < 6; i += 1) {
    const opt = page.locator('[data-testid="demo-trial-dialog"] button').filter({ hasText: /^[A-D]/ }).first();
    const all = page.locator('[data-testid="demo-trial-dialog"] button');
    const n = await all.count();
    let clicked = false;
    for (let k = 0; k < n; k += 1) {
      const t = (await all.nth(k).innerText().catch(() => "")).trim();
      if (/^[A-D]\b/.test(t) || /^[1-4]\B/.test(t)) { await all.nth(k).click().catch(() => {}); clicked = true; break; }
    }
    if (!clicked && (await opt.count())) { await opt.click().catch(() => {}); clicked = true; }
    await page.waitForTimeout(1200);
    const next = page.getByRole("button", { name: /다음 문제|다음/ }).first();
    if (await next.count()) { await next.first().click().catch(() => {}); await page.waitForTimeout(1200); }
  }
};
await page.waitForTimeout(600);
// 첫 2문항
for (let q = 0; q < 2; q += 1) {
  const all = page.locator('[data-testid="demo-trial-dialog"] button');
  const n = await all.count();
  for (let k = 0; k < n; k += 1) {
    const t = (await all.nth(k).innerText().catch(() => "")).trim();
    if (/^[A-D]\b/.test(t)) { await all.nth(k).click().catch(() => {}); break; }
  }
  await page.waitForTimeout(1300);
  const next = page.getByRole("button", { name: /다음 문제|다음/ }).first();
  if (await next.count()) { await next.first().click().catch(() => {}); await page.waitForTimeout(1300); }
}
const beforeTxt = await page.evaluate(() => document.querySelector('[data-testid="demo-trial-dialog"]')?.innerText || "");
const beforeProgress = (/(\d+)\s*\/\s*5/.exec(beforeTxt) || [])[0] || "";
await page.screenshot({ path: `${OUT}/demo-before-reload.png` });
await page.reload({ waitUntil: "commit", timeout: 90000 });
await page.waitForTimeout(12000);
const afterTxt = await page.evaluate(() => document.querySelector('[data-testid="demo-trial-dialog"]')?.innerText || "");
const afterProgress = (/(\d+)\s*\/\s*5/.exec(afterTxt) || [])[0] || "";
const dialogOpen = /문항|체험|다음/.test(afterTxt);
check("체험: 새로고침 후 체험 창이 다시 열리고 진행 유지", dialogOpen && afterProgress !== "" && afterProgress !== "1 / 5", `before=${beforeProgress} after=${afterProgress} open=${dialogOpen}`);
await page.screenshot({ path: `${OUT}/demo-after-reload.png` });

console.log("errors:", errors.slice(0, 3).join(" | "));
fs.writeFileSync(`${OUT}/demo-verify.json`, JSON.stringify({ results, geom, errors: errors.slice(0, 5) }, null, 2));
console.log("== FAIL:", results.filter((r) => !r.ok).map((r) => r.n).join(", ") || "없음");
await browser.close();
