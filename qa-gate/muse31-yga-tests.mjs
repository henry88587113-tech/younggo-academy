// 2026-12-31 🛠️ 뮤즈 자동검수 FAIL 31건 — 플레이온 9건 수리 회귀 테스트 (SW playon-shell-v39)
//   node qa-gate/muse31-yga-tests.mjs
//
//  #1 01 단어 타이핑 — 5/5 결과 보기 직전 새로고침 이어하기(마지막 피드백 복원 · GameRunner resumeKey)
//  #2 11 유의어 빈칸 채우기 5문항 — 문맥 단서로 정답 하나만 남게
//  #3 12 문맥에 맞는 단어 찾기 Q3(produce) — 출시·판매 맥락 단서
//  #4 미로 방탈출 타이핑 — because + since·as / will + might·may·could 모두 정답
//  #5 SW v39
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

const { buildLevelQuestionsAll } = await import("../src/data/questionBank.js");
const { ESCAPE_TYPING_BANK } = await import("../src/lib/escapeMissionBank.js");
const { isMissionCorrect } = await import("../src/lib/escapeMissions.js");

// #1 GameRunner 이어하기
const runner = root("src/components/game/GameRunner.jsx");
assert.match(runner, /savedResults\.length > questionCount \? \{\} : saved;/, "5/5(결과 보기 전) 저장본도 이어하기");
assert.match(runner, /const \[feedback, setFeedback\] = useState\(\(\) => \{/);
assert.match(runner, /writeRunnerState\(resumeKey, \{ idx, results, feedback, startedAt: startRef\.current \}\);/);
assert.match(runner, /\[resumeKey, finished, idx, results, feedback, queue\.length\]/);
// 첫 마운트에서 되살린 피드백을 resetForQuestion 이 지우지 않는다
assert.match(runner, /if \(!didMountResetRef\.current\) \{\s*didMountResetRef\.current = true;\s*if \(feedback\) return;\s*\}/);

// #2 유의어 5문항
const all = buildLevelQuestionsAll();
const g11 = all.filter((r) => r.game_code === "GAME-011");
const g12 = all.filter((r) => r.game_code === "GAME-012");
const syn = g11.map((r) => r.question_text);
const wantSyn = [
  "The team wants to start the project early, so it will ___ a new plan at the meeting.",
  "This factory uses robots to ___ 500 new cars a day from steel and plastic.",
  "Reading every day will ___ your English skills, so you will be able to speak more confidently.",
  "Our first duty is to keep children safe, so we must ___ children from danger.",
  "Could you ___ this rule in simple words for the new students?",
];
for (const sentence of wantSyn) {
  assert.ok(syn.some((t) => t.includes(sentence)), `유의어 문장: ${sentence.slice(0, 40)}…`);
}
// copy 보기 제거(21)
const q21 = g11.find((r) => r.question_text.includes("This factory uses robots"));
assert.ok(q21);
assert.ok(![q21.option_1, q21.option_2, q21.option_3, q21.option_4].includes("copy"), "copy 보기 제거");
assert.equal(q21.answer, "produce");

// #3 문맥 단어 Q3
const ctx = g12.map((r) => r.question_text);
const qProd = g12.find((r) => r.question_text.includes("a new product"));
assert.ok(qProd, "문맥 produce 문항 존재");
assert.equal(qProd.question_text, "The company will ___ a new product at its factory next month and sell it in stores.");
assert.equal(qProd.answer, "produce");

// #4 미로 타이핑 복수 정답
const tm10 = ESCAPE_TYPING_BANK.find((q) => q.id === "t-m10");
const tm05 = ESCAPE_TYPING_BANK.find((q) => q.id === "t-m05");
assert.ok(tm10 && tm05);
for (const w of ["because", "since", "as", "Because", "Since"]) {
  assert.equal(isMissionCorrect(tm10, w), true, `t-m10 ${w}`);
}
assert.equal(isMissionCorrect(tm10, "so"), false);
for (const w of ["will", "might", "may", "could", "Might"]) {
  assert.equal(isMissionCorrect(tm05, w), true, `t-m05 ${w}`);
}
assert.equal(isMissionCorrect(tm05, "must"), false);
assert.deepEqual(tm10.accept, ["since", "as"]);
assert.deepEqual(tm05.accept, ["might", "may", "could"]);

// #5 SW (2026-12-31 v41 — 푸터 문의 연락처 · v40 학생 후기·세계 모델 섹션 배포)
assert.match(root("public/sw.js"), /const CACHE = 'playon-shell-v(?:4[0-9]|[5-9][0-9])';/);

console.log("플레이온 뮤즈 31건 수리 회귀 PASS (이어하기·유의어5·문맥1·미로복수정답·SW v40+)");
