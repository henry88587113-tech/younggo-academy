// 플레이온 — ① 단어 뜻 객관식 체험 새로고침 이어하기 ② 1:1 방 최소 2인 시작 차단 ③ 오타(26칸) ④ 혼자 미로 타이머.
// 실행: BASE=http://127.0.0.1:8163 node scripts/verify-muse1216.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "http://127.0.0.1:8163").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/younggo-academy/captures-muse1216";
fs.mkdirSync(OUT, { recursive: true });
const report = { base: BASE, checks: [], failures: [] };
const check = (name, ok, detail = "") => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 950 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !/favicon|Failed to load resource|401|403|permission|net::ERR/i.test(m.text())) errors.push(m.text().slice(0, 200));
});

/* ① 단어 뜻 객관식 체험 이어하기 */
await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
// 홈의 18종 게임 체험에서 '단어 뜻 객관식' 카드 열기
const demoCard = page.getByText("단어 뜻", { exact: false }).first();
let demoOk = false;
if (await demoCard.count()) {
  await demoCard.click();
  await page.waitForTimeout(1500);
  const startBtn = page.getByRole("button", { name: /시작|체험/ }).last();
  if (await startBtn.count()) {
    await startBtn.click();
    await page.waitForTimeout(2500);
  }
  const quiz = await page.evaluate(() => ({
    hasChoice: /Q\s*1\s*\/\s*5|1\s*\/\s*5/.test(document.body.innerText),
    text: document.body.innerText.slice(0, 200),
  }));
  demoOk = quiz.hasChoice;
  check("단어 뜻 객관식 체험에 들어간다", demoOk, quiz.text.replace(/\n+/g, " ").slice(0, 120));
  if (demoOk) {
    // 보기 하나 클릭 → '다음 문제' → 반복 (보기 카드는 border-2 스타일)
    for (let i = 0; i < 2; i += 1) {
      const clicked = await page.evaluate(() => {
        const options = [...document.querySelectorAll("button")].filter((b) => String(b.className).includes("border-2"));
        options[0]?.click();
        return options.length;
      });
      await page.waitForTimeout(1200);
      const nextClicked = await page.evaluate(() => {
        const next = [...document.querySelectorAll("button")].find((b) => /다음 문제|결과 보기/.test(b.textContent || ""));
        next?.click();
        return Boolean(next);
      });
      await page.waitForTimeout(1200);
      if (!clicked) console.log("  (보기 카드를 찾지 못함)");
      if (!nextClicked) console.log("  (다음 문제 버튼을 찾지 못함)");
    }
    const readQ = () => page.evaluate(() => {
      const lines = document.body.innerText.split("\n").map((line) => line.trim());
      const hit = lines.find((line) => /^\d+\s*\/\s*5$/.test(line));
      const m = hit ? hit.match(/^(\d+)/) : null;
      return m ? Number(m[1]) : null;
    });
    const before = { q: await readQ() };
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/01-demo-quiz-before-refresh.png` });
    const saved = await page.evaluate(() => {
      const session = JSON.parse(localStorage.getItem("playon_demo_session_v1") || "null");
      const runnerKey = Object.keys(localStorage).find((k) => k.startsWith("playon_demo_runner_v1:"));
      const runner = runnerKey ? JSON.parse(localStorage.getItem(runnerKey)) : null;
      return { session, runner, runnerKey };
    });
    check("체험 진행이 localStorage에 저장된다", Boolean(saved.session) && Boolean(saved.runner), `session=${Boolean(saved.session)} · runner=${Boolean(saved.runner)} · idx=${saved.runner?.idx}`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(5000);
    const after = { q: await readQ() };
    await page.screenshot({ path: `${OUT}/02-demo-quiz-after-refresh.png` });
    check(
      "새로고침 뒤 같은 문항·점수로 이어진다(홈으로 튕기지 않음)",
      Boolean(saved.runner) && after.q === Number(saved.runner.idx) + 1 && after.q > 1,
      `저장 idx=${saved.runner?.idx} · 새로고침 후 ${after.q}/5 점수=${after.score}`,
    );
  }
} else {
  check("단어 뜻 객관식 체험 카드를 찾는다", false, "카드 없음");
}

/* ② 1:1 방 최소 2인 시작 차단 */
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(5000);
const duel = page.getByTestId("escape-mode-duel");
if (await duel.count()) await duel.click();
await page.waitForTimeout(900);
const createBtn = page.getByTestId("escape-create-room");
let roomChecked = false;
if (await createBtn.count()) {
  await createBtn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(7000);
  const lobby = await page.evaluate(() => ({
    count: document.querySelector("[data-testid='escape-lobby-count']")?.textContent?.trim() || "",
    start: document.querySelector("[data-testid='escape-lobby-start']")?.textContent?.trim() || "",
    disabled: document.querySelector("[data-testid='escape-lobby-start']")?.disabled ?? null,
  }));
  roomChecked = Boolean(lobby.count);
  await page.screenshot({ path: `${OUT}/03-escape-lobby-solo.png` });
  check("1:1 방에서 1명일 때 시작 버튼이 잠긴다", lobby.disabled === true, `인원=${lobby.count} · 버튼='${lobby.start}' · disabled=${lobby.disabled}`);
  const leave = page.getByText("나가기", { exact: false }).first();
  if (await leave.count()) await leave.click();
  await page.waitForTimeout(1500);
} else {
  check("방 만들기 버튼을 찾는다", false, "버튼 없음");
}

/* ③ 허니콤 '26칸' 표기 */
await page.goto(`${BASE}/#/honeycomb`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
const honey = await page.evaluate(() => {
  const t = document.body.innerText;
  return { wrong: /26간/.test(t), right: /26칸/.test(t), text: t.slice(0, 200) };
});
check("허니콤이 '26칸'으로 표기된다", honey.right && !honey.wrong, `26칸=${honey.right} · 26간=${honey.wrong}`);
await page.screenshot({ path: `${OUT}/04-honeycomb-26kan.png` });

/* ④ 혼자 미로 타이머 — 자리 비운 시간을 더하지 않는다 */
await page.goto(`${BASE}/#/escape`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4500);
const soloStart = page.getByTestId("escape-solo-start");
if (await soloStart.count()) {
  await soloStart.click();
  await page.waitForTimeout(5000);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /solo/i.test(k)));
  const key = keys[0];
  const timeText = await page.evaluate(() => document.querySelector("[data-testid='escape-hud-time']")?.textContent?.trim() || "");
  check("혼자 미로가 시작되고 진행이 저장된다", Boolean(key), `key=${key || "없음"} · 시계=${timeText}`);
  if (key) {
    await page.evaluate((storageKey) => {
      const raw = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (!raw) return;
      localStorage.setItem(storageKey, JSON.stringify({ ...raw, start_ms: Date.now() - 60 * 60 * 1000, elapsed_ms: 12000 }));
    }, key);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(5000);
    const after = await page.evaluate(() => ({
      time: document.querySelector("[data-testid='escape-hud-time']")?.textContent?.trim() || "",
      play: /문/.test(document.body.innerText),
    }));
    const m = after.time.match(/(\d+):(\d+)/);
    const secs = m ? Number(m[1]) * 60 + Number(m[2]) : null;
    check("새로고침 복귀 시 경과 타이머가 자리 비운 시간을 더하지 않는다", secs != null && secs <= 45, `시계=${after.time} (${secs}초)`);
    await page.screenshot({ path: `${OUT}/05-solo-timer-after-refresh.png` });
  }
} else {
  check("혼자 미로 시작 버튼을 찾는다", false, "버튼 없음");
}

check("콘솔/페이지 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ ...report, errors }, null, 2));
console.log(`\n결과: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}`);
await browser.close();
process.exit(report.failures.length ? 1 : 0);
