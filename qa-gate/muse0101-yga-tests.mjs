// 2027-01-01 🛑 뮤즈 자동검수 FAIL — 플레이온 방탈출 잠긴 문 그림·힌트-정답 불일치 수리 회귀 테스트 (SW playon-shell-v44)
//   node qa-gate/muse0101-yga-tests.mjs
//
//  FAIL #4 [플레이온 · 문제 품질] 미로 문 힌트-정답 불일치 (예방하다 vs stop)
//   · 화면: /#/escape 혼자 연습(중등, 문 5개) 첫 잠긴 문
//   · 그림 🛑 · 힌트 '예방하다' · 보기 start/stop/invite/allow · 정답 stop
//   · 🛑 + stop 은 '멈추다' — prevent 의 사전 뜻 '예방하다'를 그대로 힌트로 쓰면 정답을 고를 수 없다.
//  수리: 중등 그림 카드 prevent 문항에 hint: '멈추다' (힌트는 문항 hint 우선) · 해설 prevent = stop (막다·멈추다)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

const { buildLevelQuestionsAll, buildLevelQuestions } = await import("../src/data/questionBank.js");
const { buildEscapeQuizPool } = await import("../src/lib/escapeQuiz.js");

// 1) 중등 잠긴 문(방탈출 4지선다 = GAME-003·006·007)의 prevent 문항
const quiz = buildLevelQuestions("중등").filter((r) => ["GAME-003", "GAME-006", "GAME-007"].includes(r.game_code));
const prevent = quiz.filter((r) => r.extra_data?.card === "🛑");
assert.equal(prevent.length, 1, "중등 방탈출 문제에 🛑 그림 문항은 1개");
const p = prevent[0];
assert.equal(p.id, "qb_middle_007_14");
assert.equal(p.answer, "stop");
assert.equal(p.question_text, "그림과 가장 잘 어울리는 표현은? (힌트: 멈추다)");
assert.ok(!p.question_text.includes("예방하다"), "힌트에 '예방하다'가 남아 있으면 안 된다");
assert.deepEqual(
  [p.option_1, p.option_2, p.option_3, p.option_4].sort(),
  ["allow", "invite", "start", "stop"].sort(),
);
assert.equal(p.explanation, "prevent = stop (막다·멈추다)");

// 2) 같은 유형(그림 문항) 전수: 정답 stop 인데 힌트가 '예방하다'인 문항 0
const allG7 = buildLevelQuestionsAll().filter((r) => r.game_code === "GAME-007");
assert.equal(allG7.length, 128, "그림·단어 카드 문항 128개 유지");
for (const r of allG7) {
  if (/힌트:/.test(r.question_text)) {
    assert.ok(/\(힌트: [^()]+\)$/.test(r.question_text), `힌트 형식: ${r.id} · ${r.question_text}`);
    assert.ok(!(r.answer === "stop" && r.question_text.includes("예방하다")), `stop + 예방하다 불일치: ${r.id}`);
  }
  const opts = [r.option_1, r.option_2, r.option_3, r.option_4];
  assert.ok(opts.includes(r.answer), `정답이 보기에 있음: ${r.id}`);
  assert.equal(new Set(opts).size, 4, `보기 4개 중복 없음: ${r.id}`);
}

// 3) 방탈출 문제 묶음에도 같은 문항이 들어온다 (실제 잠긴 문이 쓰는 풀)
const pool = buildEscapeQuizPool("중등");
const inPool = pool.find((q) => q.id === "qb_middle_007_14");
assert.ok(inPool, "방탈출 문제 묶음에 prevent 문항 존재");
assert.ok(inPool.options.includes("stop"));
assert.equal(inPool.answer, "stop");
assert.equal(inPool.card, "🛑");

// 4) 다른 코스 그림 문항에도 '예방하다' 로 남은 힌트가 없는지 (중등 밖 포함)
const anyPrep = buildLevelQuestionsAll().filter((r) => r.game_code === "GAME-007" && r.question_text.includes("예방하다"));
assert.equal(anyPrep.length, 0, "힌트 '예방하다' 문항 0");

// 5) 소스: 힌트는 문항 hint 우선 · SW v44+
assert.match(root("src/data/questionBank.js"), /String\(v\.hint \|\| ''\)\.trim\(\) \|\| \(glossMatch/);
assert.match(root("public/sw.js"), /const CACHE = 'playon-shell-v(?:4[4-9]|[5-9][0-9])';/);

console.log("플레이온 방탈출 힌트-정답(멈추다 ↔ 🛑 stop) 수리 회귀 PASS · SW v44+");
