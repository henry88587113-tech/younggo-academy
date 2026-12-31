// 2026-12-26 🎮 플레이온(younggo-academy) 인터랙티브 튜토리얼 회귀 테스트
//   node --test qa-gate/tutorial-tests.mjs
//
//  ① 18종 + 한국어 3종 + 방탈출(ESCAPE) + 벌집(HONEYCOMB) 모두 2~3단계 튜토리얼이 있다
//  ② 다국어 6개 언어(KO/EN/JA/VI/ID/ZH) 키 누락 0 · 비한국어가 한국어와 다른 번역
//  ③ 각 단계의 data-tutorial 대상이 실제 게임 화면 코드에 있다 (오타·드리프트 차단)
//  ④ 제한 시간 게임은 튜토리얼 동안 타이머 일시정지 (timerRemainRef · deps tutorialOpen)
//  ⑤ 오버레이 구성 — 어두운 백드롭 · 노란 스포트라이트 펄스 · 화살표+라벨 · 캐릭터 · 말풍선 · [건너뛰기 >] · [다음 >]
//  ⑥ 처음 1번만 자동 실행 — localStorage playon.tutorial.v1.{game} · 재방문 미표시 · 건너뛰기/완료 저장 · 저장소 장애 안전
//  ⑦ [?] 다시보기 버튼 — 게임 상단 + TutorialContext + GameRunner
//  ⑧ 실시간 대결 방(liveMatch)·초대 코드 참가는 자동 미표시
//  ⑨ [다음 >] 단계 진행 · 마지막 [시작!] 종료
// ⑩ 스포트라이트·말풍선·화살표 자리 계산이 화면 밖으로 나가지 않는다
// ⑪ SW_VERSION = playon-shell-v34
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TUTORIAL_LANGS,
  TUTORIAL_STORAGE_PREFIX,
  TUTORIAL_UI,
  GAME_TUTORIALS,
  advanceTutorialStep,
  getGameTutorial,
  hasGameTutorial,
  hasSeenTutorial,
  markTutorialSeen,
  resetTutorialSeen,
  resolveTutorialPlacement,
  shouldAutoShowTutorial,
  tutorialArrowLabel,
  tutorialLang,
  tutorialStep,
  tutorialStepCount,
  tutorialStepText,
  tutorialStorageKey,
  tutorialUi,
} from "../src/lib/gameTutorials.js";

const src = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");
const rootFile = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

const ENGLISH_GAME_KEYS = Array.from({ length: 18 }, (_, i) => `GAME-${String(i + 1).padStart(3, "0")}`);
const KOREAN_GAME_KEYS = ["KG-001", "KG-002", "KG-003"];
const SITE_GAME_KEYS = ["ESCAPE", "HONEYCOMB"];
const GAME_KEYS = [...ENGLISH_GAME_KEYS, ...KOREAN_GAME_KEYS, ...SITE_GAME_KEYS];
const ARROWS = ["click", "type", "check"];

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map.entries()),
  };
}

test("① 24개 게임 모두 2~3단계 튜토리얼이 있다", () => {
  assert.deepEqual(Object.keys(GAME_TUTORIALS), GAME_KEYS);
  for (const key of GAME_KEYS) {
    assert.ok(hasGameTutorial(key), `${key}: 튜토리얼 없음`);
    const tutorial = getGameTutorial(key);
    assert.ok(tutorial.steps.length >= 2 && tutorial.steps.length <= 3, `${key}: 단계 수 ${tutorial.steps.length}`);
    assert.equal(tutorialStepCount(key), tutorial.steps.length);
    assert.deepEqual(tutorialStep(key, 0), tutorial.steps[0]);
    assert.deepEqual(tutorialStep(key, 99), tutorial.steps[tutorial.steps.length - 1]);
    assert.deepEqual(tutorialStep(key, -5), tutorial.steps[0]);
    const targets = tutorial.steps.map((s) => s.selector || s.target);
    assert.equal(new Set(targets).size, targets.length, `${key}: 단계 target 중복`);
  }
  assert.equal(getGameTutorial("NO-SUCH-GAME"), null);
  assert.equal(hasGameTutorial("NO-SUCH-GAME"), false);
  assert.equal(tutorialStep("GAME-001", 0).target, "question-card");
});

test("② 다국어 6개 언어 키 누락 0 · 비한국어는 한국어와 다른 번역", () => {
  assert.deepEqual(TUTORIAL_LANGS, ["ko", "en", "ja", "vi", "id", "zh"]);
  for (const key of Object.keys(TUTORIAL_UI)) {
    const row = TUTORIAL_UI[key];
    assert.equal(row.length, 6, `UI ${key}: 언어 수 ${row.length}`);
    row.forEach((text, i) => assert.ok(String(text).trim().length > 0, `UI ${key}[${TUTORIAL_LANGS[i]}] 비어 있음`));
    for (let i = 1; i < 6; i += 1) assert.notEqual(row[i], row[0], `UI ${key} ${TUTORIAL_LANGS[i]} 가 한국어 원문 그대로`);
  }
  for (const arrow of ARROWS) {
    for (const lang of TUTORIAL_LANGS) assert.ok(tutorialUi(arrow, lang).length > 0, `화살표 ${arrow}/${lang} 누락`);
    assert.equal(tutorialArrowLabel(arrow, "ko"), tutorialUi(arrow, "ko"));
  }
  for (const gameKey of GAME_KEYS) {
    for (const [index, step] of GAME_TUTORIALS[gameKey].steps.entries()) {
      const where = `${gameKey} step ${index + 1}`;
      assert.ok(ARROWS.includes(step.arrow), `${where}: arrow "${step.arrow}"`);
      assert.ok(typeof (step.target || step.selector) === "string" && (step.target || step.selector).length > 0, `${where}: target 없음`);
      assert.equal(step.text.length, 6, `${where}: 언어 수 ${step.text.length}`);
      step.text.forEach((line, li) => {
        assert.ok(typeof line === "string" && line.trim().length > 0, `${where} ${TUTORIAL_LANGS[li]} 비어 있음`);
        assert.equal(line, line.trim(), `${where} ${TUTORIAL_LANGS[li]} 앞뒤 공백`);
      });
      for (let li = 1; li < 6; li += 1) {
        assert.notEqual(step.text[li], step.text[0], `${where} ${TUTORIAL_LANGS[li]} 가 한국어 그대로`);
        assert.equal(tutorialStepText(step.text, TUTORIAL_LANGS[li]), step.text[li]);
      }
    }
  }
  assert.equal(tutorialLang("en-US"), "en");
  assert.equal(tutorialLang("zh_CN"), "zh");
  assert.equal(tutorialLang("de-DE"), "ko");
  assert.equal(tutorialLang(""), "ko");
  assert.equal(tutorialStepText("plain", "en"), "plain");
  assert.equal(tutorialUi("no-such-key", "en"), "no-such-key");
});

test("③ 각 단계의 data-tutorial 대상이 실제 게임 화면 코드에 있다", () => {
  const runner = src("components/game/GameRunner.jsx");
  const escape = src("components/escape/EscapeGame.jsx");
  const honeycomb = src("components/honeycomb/HoneycombGame.jsx");
  const sources = { runner, escape, honeycomb };
  for (const key of GAME_KEYS) {
    for (const step of GAME_TUTORIALS[key].steps) {
      if (step.selector) {
        const inner = step.selector.replace(/^\[data-testid="|"\]$/g, "");
        const needle = step.selector.startsWith("[data-testid=") ? `data-testid="${inner}"` : step.selector;
        assert.ok([escape, honeycomb].some((s) => s.includes(needle)), `${key}: selector "${step.selector}" 가 화면 코드에 없음`);
        continue;
      }
      const needle = `data-tutorial="${step.target}"`;
      assert.ok(Object.values(sources).some((s) => s.includes(needle)), `${key}: ${needle} 가 게임 화면 코드에 없음`);
    }
  }
});

test("④ 제한 시간 게임은 튜토리얼 동안 타이머를 멈춘다", () => {
  const runner = src("components/game/GameRunner.jsx");
  assert.ok(runner.includes("timerRemainRef"), "타이머 남은 시간 저장소 없음");
  assert.ok(runner.includes("if (tutorialOpen) {"), "튜토리얼 열림 분기 없음");
  assert.ok(runner.includes("retryRound, tutorialOpen]"), "타이머 effect 가 tutorialOpen 을 추적하지 않음");
  assert.ok(runner.includes("setTutorialOpen(true)"), "튜토리얼 열기 상태 없음");
});

test("⑤ 오버레이 구성 — 백드롭·스포트라이트·화살표+라벨·캐릭터·말풍선·건너뛰기·다음", () => {
  const overlay = src("components/tutorial/GameTutorialOverlay.jsx");
  const mascot = src("components/tutorial/TutorialMascot.jsx");
  for (const needle of [
    'data-testid="tutorial-backdrop"',
    'data-testid="tutorial-spotlight"',
    'data-testid="tutorial-arrow"',
    'data-testid="tutorial-arrow-label"',
    'data-testid="tutorial-bubble"',
    'data-testid="tutorial-text"',
    'data-testid="tutorial-next"',
    'data-testid="tutorial-skip"',
    "playonTutPulse",
    "playonTutPop",
    "#FFFBE6",
    "TutorialMascot",
    "createPortal",
  ]) assert.ok(overlay.includes(needle), `오버레이에 ${needle} 없음`);
  for (const needle of ["viewBox=\"0 0 120 120\"", "M14 40 L60 24 L106 40 L60 56 Z", "FFD84D", "#FBBF24"]) {
    assert.ok(mascot.includes(needle), `캐릭터 SVG 에 ${needle} 없음`);
  }
});

test("⑥ 처음 1번만 자동 실행 — 저장·재방문 미표시·저장소 장애 안전", () => {
  assert.equal(TUTORIAL_STORAGE_PREFIX, "playon.tutorial.v1.");
  assert.equal(tutorialStorageKey("GAME-001"), "playon.tutorial.v1.GAME-001");
  const store = memStorage();
  assert.equal(hasSeenTutorial("GAME-001", store), false);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", storage: store }), true);
  assert.equal(markTutorialSeen("GAME-001", store), true);
  assert.equal(hasSeenTutorial("GAME-001", store), true);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", storage: store }), false);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-002", storage: store }), true);
  assert.equal(resetTutorialSeen("GAME-001", store), true);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", storage: store }), true);
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  assert.equal(hasSeenTutorial("GAME-001", broken), false);
  assert.equal(markTutorialSeen("GAME-001", broken), false);
  assert.equal(resetTutorialSeen("GAME-001", broken), false);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", storage: broken }), true);
  assert.equal(shouldAutoShowTutorial({ gameKey: "NO-SUCH", storage: store }), false);
});

test("⑦ [?] 다시보기 버튼 — 게임 상단 + TutorialContext + GameRunner", () => {
  const runner = src("components/game/GameRunner.jsx");
  const context = src("components/tutorial/TutorialContext.js");
  assert.ok(context.includes("createContext") && context.includes("useTutorial"));
  assert.ok(runner.includes("TutorialContext.Provider value={tutorialValue}"));
  assert.ok(runner.includes('data-testid="tutorial-help-btn"'));
  assert.ok(runner.includes('aria-label={tutorialUi(\'help\', uiLang)}'));
  assert.ok(runner.includes("<GameTutorialOverlay gameKey={gameCode} open={tutorialOpen}"));
  assert.ok(runner.includes("shouldAutoShowTutorial({ gameKey: gameCode })"));
});

test("⑧ 실시간 대결 방(liveMatch)·초대 코드 참가는 자동 미표시", () => {
  const store = memStorage();
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", liveMatch: true, storage: store }), false);
  assert.equal(shouldAutoShowTutorial({ gameKey: "GAME-001", auto: false, storage: store }), false);
  const escape = src("components/escape/EscapeGame.jsx");
  assert.ok(escape.includes("if (initialJoinCode) return;"), "초대 코드 참가 자동 미표시 가드 없음");
  assert.ok(escape.includes('data-testid="tutorial-help-btn"'));
  assert.ok(escape.includes('<GameTutorialOverlay gameKey="ESCAPE"'));
  const honeycomb = src("components/honeycomb/HoneycombGame.jsx");
  assert.ok(honeycomb.includes('data-testid="tutorial-help-btn"'));
  assert.ok(honeycomb.includes('<GameTutorialOverlay gameKey="HONEYCOMB"'));
  assert.ok(!honeycomb.includes("shouldAutoShowTutorial"), "벌집 1:1 대결은 자동 팝업이 없어야 함");
});

test("⑨ [다음 >] 단계 진행 · 마지막 [시작!] 종료", () => {
  assert.deepEqual(advanceTutorialStep(0, 2), { index: 1, finished: false });
  assert.deepEqual(advanceTutorialStep(1, 2), { index: 1, finished: true });
  assert.deepEqual(advanceTutorialStep(0, 1), { index: 0, finished: true });
  const overlay = src("components/tutorial/GameTutorialOverlay.jsx");
  assert.ok(overlay.includes("markTutorialSeen(gameKey)"));
  assert.ok(overlay.includes('tutorialUi("start", lang)'));
  assert.ok(overlay.includes('tutorialUi("skip", lang)'));
});

test("⑩ 스포트라이트·말풍선·화살표 자리 계산이 화면 밖으로 나가지 않는다", () => {
  const viewport = { width: 390, height: 844 };
  const cases = [
    { left: 20, top: 700, width: 350, height: 56 },
    { left: 20, top: 120, width: 350, height: 56 },
    { left: 150, top: 400, width: 90, height: 90 },
    { left: 4, top: 4, width: 30, height: 30 },
  ];
  for (const rect of cases) {
    const placed = resolveTutorialPlacement({ rect, viewport, bubble: { width: 340, height: 130 } });
    assert.ok(placed);
    const { spot, bubble, arrow } = placed;
    assert.ok(spot.left >= 4 && spot.top >= 4);
    assert.ok(spot.left + spot.width <= viewport.width - 4 + 0.01);
    assert.ok(spot.top + spot.height <= viewport.height - 4 + 0.01);
    assert.ok(bubble.left >= 12 && bubble.left + bubble.width <= viewport.width - 12 + 0.01);
    assert.ok(bubble.top >= 12 && bubble.top + bubble.height <= viewport.height - 12 + 0.01);
    assert.ok(arrow.left >= 4 && arrow.top >= 4);
    assert.ok(arrow.left + arrow.size <= viewport.width - 4 + 0.01);
    assert.ok(arrow.top + arrow.size <= viewport.height - 4 + 0.01);
  }
  assert.equal(resolveTutorialPlacement({ rect: null, viewport }), null);
});

test("⑪ SW_VERSION = playon-shell-v34 이상 (v40 학생 후기·모델 배포 포함)", () => {
  const sw = rootFile("public/sw.js");
  assert.match(sw, /const CACHE = 'playon-shell-v(3[4-9]|[4-9][0-9])';/);
  assert.match(sw, /v(3[4-9]|[4-9][0-9])/);
});
