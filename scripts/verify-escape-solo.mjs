// 플레이온 미로 방탈출 — 혼자 연습(초등) 실제 도달성 라이브 검증
//  · 미로를 BFS 로 계산해 모든 문·보스문·출구까지 실제로 걸어가 본다.
//  실행: BASE=... node scripts/verify-escape-solo.mjs
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = (process.env.BASE || "https://henry88587113-tech.github.io/younggo-academy").replace(/\/$/, "");
const OUT = process.env.OUT || "/workspace/younggo-academy/captures-muse1217";
fs.mkdirSync(OUT, { recursive: true });

const level = process.env.COURSE || "초등";
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${detail ? ` · ${detail}` : ""}`);
};

const browser = await chromium.launch({
  args: ["--no-sandbox"],
  executablePath: process.env.CHROME || "/workspace/tools/pw-chromium/chrome-linux/chrome",
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

await page.goto(`${BASE}/#/escape`, { waitUntil: "commit", timeout: 90000 });
await page.waitForTimeout(12000);
await page.screenshot({ path: `${OUT}/escape-start.png` });

// 혼자 연습 → 코스 선택 → 시작
const solo = page.getByRole("button", { name: /혼자 연습/ }).first();
if (await solo.count()) await solo.click().catch(() => {});
await page.waitForTimeout(1200);
const courseBtn = page.getByRole("button", { name: new RegExp(`^${level}`) }).first();
if (await courseBtn.count()) await courseBtn.click().catch(() => {});
await page.waitForTimeout(800);
const startBtn = page.getByRole("button", { name: /미로 탈출 시작|시작하기|탈출 시작/ }).first();
if (await startBtn.count()) await startBtn.click().catch(() => {});
await page.waitForTimeout(4000);
await page.screenshot({ path: `${OUT}/escape-play.png` });

const getState = () => page.evaluate(() => (window.playonEscape ? window.playonEscape.state() : null));
const getLevel = () => page.evaluate(() => (window.playonEscape ? window.playonEscape.level() : null));

let st = await getState();
const lv = await getLevel();
check("미로 화면 진입", !!st && st.screen === "play", st ? `screen=${st.screen} pos=${JSON.stringify(st.pos)}` : "state 없음");
if (st && lv) {
  check("설정한 문 수만큼 자물쇠가 있음", Number(st.total) === Number(lv.doors.length), `total=${st.total} doors=${lv.doors.length} course=${lv.course}`);
  console.log("doors:", JSON.stringify(lv.doors), "exit:", JSON.stringify(lv.exit), "start:", JSON.stringify(lv.start));

  const DIRS = { n: [0, -1, "ArrowUp"], e: [1, 0, "ArrowRight"], s: [0, 1, "ArrowDown"], w: [-1, 0, "ArrowLeft"] };
  const walkable = (x, y, d) => {
    const cell = lv.cells[y * lv.cols + x];
    return cell && !cell[d];
  };
  const bfs = (from, to) => {
    const key = (p) => p.y * lv.cols + p.x;
    const prev = new Map();
    const q = [from];
    const seen = new Set([key(from)]);
    while (q.length) {
      const cur = q.shift();
      if (cur.x === to.x && cur.y === to.y) {
        const path = [];
        let k = key(cur);
        const byKey = new Map();
        for (const p of [...prev.keys()].concat()) byKey.set(p, p);
        let node = cur;
        const chain = [cur];
        let nodeKey = key(cur);
        while (prev.has(nodeKey)) {
          const pk = prev.get(nodeKey);
          const px = pk % lv.cols;
          const py = Math.floor(pk / lv.cols);
          chain.push({ x: px, y: py });
          nodeKey = pk;
        }
        return chain.reverse();
      }
      for (const [d, [dx, dy]] of Object.entries(DIRS)) {
        if (!walkable(cur.x, cur.y, d)) continue;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= lv.cols || ny >= lv.rows) continue;
        const nk = ny * lv.cols + nx;
        if (seen.has(nk)) continue;
        seen.add(nk);
        prev.set(nk, key(cur));
        q.push({ x: nx, y: ny });
      }
    }
    return null;
  };
  const dirBetween = (a, b) => {
    if (b.x > a.x) return "e";
    if (b.x < a.x) return "w";
    if (b.y > a.y) return "s";
    if (b.y < a.y) return "n";
    return "";
  };

  // 카운트다운이 끝날 때까지 대기
  for (let i = 0; i < 40; i += 1) {
    const s = await getState();
    if (s && s.countdownLeft === 0) break;
    await page.waitForTimeout(500);
  }

  const visited = new Set();
  let steps = 0;
  const walkTo = async (target, label) => {
    for (let hop = 0; hop < 200; hop += 1) {
      const s = await getState();
      if (!s) return { ok: false, reason: "state 없음" };
      if (s.quiz) return { ok: true, quiz: s.quiz, pos: s.pos };
      if (s.pos.x === target.x && s.pos.y === target.y) return { ok: true, pos: s.pos };
      const path = bfs(s.pos, target);
      if (!path || path.length < 2) return { ok: false, reason: `경로 없음 ${JSON.stringify(s.pos)}→${JSON.stringify(target)}` };
      const dir = dirBetween(path[0], path[1]);
      await page.evaluate((d) => window.playonEscape.move(d, true), dir);
      await page.waitForTimeout(90);
      steps += 1;
      const after = await getState();
      if (after) visited.add(`${after.pos.x},${after.pos.y}`);
      if (after && after === s) return { ok: false, reason: "이동 없음" };
    }
    return { ok: false, reason: "너무 많은 걸음" };
  };

  const answerQuiz = async () => {
    const s = await getState();
    const quiz = s?.quiz;
    if (!quiz) return false;
    // 보스 문: 정답 뒤 [다음 문제] 버튼이 뜨면 눌러 연속 문제를 이어 간다
    const nextBtn = page.locator('[data-testid="escape-quiz"] button').filter({ hasText: /다음 문제|계속|다음/ }).first();
    if (quiz.result === 'correct' && (await nextBtn.count())) {
      await nextBtn.click().catch(() => {});
      await page.waitForTimeout(1400);
      return true;
    }
    if (Array.isArray(quiz.options)?.length) {
      const answer = String(quiz.answer ?? "");
      const btns = page.locator('[data-testid="escape-quiz"] button');
      const n = await btns.count();
      for (let i = 0; i < n; i += 1) {
        const txt = (await btns.nth(i).innerText().catch(() => "")).trim();
        if (txt && answer && txt.includes(answer)) {
          await btns.nth(i).click().catch(() => {});
          break;
        }
      }
    } else if (quiz.type === 'order' && Array.isArray(quiz.tokens)) {
      // 문장 나열 — 정답 어순대로 칩을 차례로 누르고 제출한다
      const want = String(quiz.answer || '').split(/\s+/).map((w) => w.replace(/[.?!"',]/g, ''));
      for (const word of want) {
        const chips = page.locator('[data-testid="escape-quiz-order-chip"]');
        const n = await chips.count();
        for (let i = 0; i < n; i += 1) {
          const t = (await chips.nth(i).innerText().catch(() => '')).replace(/[.?!"',]/g, '').trim();
          if (t === word) { await chips.nth(i).click().catch(() => {}); break; }
        }
      }
      await page.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {});
    } else if (quiz.tokens) {
      const input = page.locator('[data-testid="escape-quiz"] input').first();
      if (await input.count()) { await input.fill(String(quiz.answer || "")).catch(() => {}); await page.keyboard.press("Enter").catch(() => {}); }
    } else {
      const input = page.locator('[data-testid="escape-quiz"] input, [data-testid="escape-quiz"] textarea').first();
      if (await input.count()) { await input.fill(String(quiz.answer || "")).catch(() => {}); await page.keyboard.press("Enter").catch(() => {}); }
    }
    await page.waitForTimeout(900);
    return true;
  };

  // 각 문을 차례로 연다
  for (const door of lv.doors) {
    const r = await walkTo(door, `door ${door.id}`);
    if (!r.ok) { check(`문 ${door.id} 도달`, false, r.reason); continue; }
    const s2 = await getState();
    const arrived = s2.pos.x === door.x && s2.pos.y === door.y;
    const quizOpen = !!s2.quiz;
    check(`문 ${door.id}(${door.x},${door.y}) 도달`, arrived || quizOpen, `pos=${JSON.stringify(s2.pos)} quiz=${quizOpen}`);
    if (quizOpen) {
      console.log('   quiz:', JSON.stringify({ type: s2.quiz.type, boss: s2.quiz.boss, need: s2.quiz.need, streak: s2.quiz.streak, answer: s2.quiz.answer, options: s2.quiz.options, tokens: s2.quiz.tokens }));
      for (let attempt = 0; attempt < 30; attempt += 1) {
        await answerQuiz();
        const s3 = await getState();
        if (!s3.quiz) break;
        console.log("   attempt", attempt, JSON.stringify({ result: s3.quiz.result, streak: s3.quiz.streak, need: s3.quiz.need, answer: s3.quiz.answer, type: s3.quiz.type }));
        if (s3.quiz.result === "wrong") await page.waitForTimeout(3000);
      }
      const s4 = await getState();
      check(`문 ${door.id} 열림`, !s4.quiz && s4.opened.includes(door.id), `opened=${JSON.stringify(s4.opened)}`);
    }
  }
  // 출구까지
  const toExit = await walkTo(lv.exit, "exit");
  const sEnd = await getState();
  check("출구 도달", !!toExit.ok && sEnd.pos.x === lv.exit.x && sEnd.pos.y === lv.exit.y, `pos=${JSON.stringify(sEnd.pos)} escaped=${sEnd.escapedMs}`);
  check("방문한 칸 수(전체 대비)", visited.size > 0, `visited=${visited.size}/${lv.cols * lv.rows} steps=${steps}`);
  await page.screenshot({ path: `${OUT}/escape-end.png` });
}

console.log("== 콘솔 에러:", errors.length, errors.slice(0, 3).join(" | "));
fs.writeFileSync(`${OUT}/escape-verify.json`, JSON.stringify({ level, results, errors: errors.slice(0, 5) }, null, 2));
console.log("== FAIL:", results.filter((r) => !r.ok).map((r) => r.name).join(", ") || "없음");
await browser.close();
