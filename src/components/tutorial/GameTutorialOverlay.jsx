import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useKLang } from "@/lib/koreanI18n.jsx";
import {
  advanceTutorialStep,
  getGameTutorial,
  markTutorialSeen,
  resolveTutorialPlacement,
  tutorialArrowLabel,
  tutorialLang,
  tutorialStepText,
  tutorialUi,
} from "@/lib/gameTutorials";
import TutorialMascot from "./TutorialMascot";

// 2026-12-26 🎮 플레이온 공통 인터랙티브 튜토리얼 오버레이 — 배틀링고 승인본 그대로 이식
//   · 어두운 반투명 백드롭 + 대상 버튼/영역 스포트라이트(노란 발광 테두리 펄스)
//   · 움직이는 노란 화살표 + "클릭" / "입력" / "확인" 라벨 (6개 언어 자동: KO·EN·JA·VI·ID·ZH)
//   · 귀여운 안내 캐릭터(자체 제작 SVG) + 크림색 말풍선 [다음 >] · 우상단 [건너뛰기 >]
//   · [건너뛰기] 또는 마지막 단계에서 끝내면 markTutorialSeen() 으로 localStorage 저장
// 사용: <GameTutorialOverlay gameKey={gameCode} open={open} onClose={() => setOpen(false)} />
// 스타일은 전부 인라인 — 게임 테마(A/B/C)·다크모드와 상관없이 같은 모습을 보장한다.

const ARROW_ROTATE = { right: 0, left: 180, top: -90, bottom: 90 };
const ARROW_BOB = { right: "Left", left: "Right", top: "Down", bottom: "Up" };

const OVERLAY_CSS = `
@keyframes playonTutPulse {
  0%, 100% { box-shadow: 0 0 0 9999px rgba(2, 6, 17, 0.80), 0 0 0 3px rgba(253, 224, 71, 0.95), 0 0 22px 4px rgba(250, 204, 21, 0.55); }
  50% { box-shadow: 0 0 0 9999px rgba(2, 6, 17, 0.80), 0 0 0 5px rgba(254, 240, 138, 1), 0 0 36px 10px rgba(250, 204, 21, 0.85); }
}
@keyframes playonTutBobLeft { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(-7px); } }
@keyframes playonTutBobRight { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(7px); } }
@keyframes playonTutBobDown { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(7px); } }
@keyframes playonTutBobUp { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
@keyframes playonTutPop { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
`;

function findTargetRect(step, scrolledRef, stepKey) {
  if (!step || typeof document === "undefined") return null;
  let el = null;
  try { el = document.querySelector(step.selector || `[data-tutorial="${step.target}"]`); } catch { el = null; }
  if (!el) return null;
  try {
    const cs = window.getComputedStyle(el);
    if (el.hidden || cs.display === "none" || cs.visibility === "hidden") return null;
    const r = el.getBoundingClientRect();
    if (!(r.width > 2 && r.height > 2)) return null;
    const vw = window.innerWidth || 0;
    const vh = window.innerHeight || 0;
    // 화면 밖이면 그 자리로 데려온다 — 단계마다 딱 1번만
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) {
      const key = `${stepKey}:${window.scrollY}`;
      if (scrolledRef.current !== key) {
        scrolledRef.current = key;
        try { el.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" }); } catch { try { el.scrollIntoView(); } catch { /* noop */ } }
      }
      return null;
    }
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  } catch { return null; }
}

export default function GameTutorialOverlay({ gameKey, open, onClose, lang: langProp }) {
  const { lang: uiLang } = useKLang();
  const lang = tutorialLang(langProp || uiLang);
  const tutorial = getGameTutorial(gameKey);
  const total = tutorial?.steps?.length || 0;

  const [stepIndex, setStepIndex] = useState(0);
  const [placement, setPlacement] = useState(null);
  const [bubbleH, setBubbleH] = useState(150);
  const bubbleRef = useRef(null);
  const scrolledRef = useRef("");

  useEffect(() => {
    if (open) { setStepIndex(0); setPlacement(null); scrolledRef.current = ""; }
  }, [open, gameKey]);

  const safeIndex = Math.max(0, Math.min(Math.max(0, total - 1), stepIndex));
  const step = total ? tutorial.steps[safeIndex] : null;

  useLayoutEffect(() => {
    if (!open || !bubbleRef.current) return;
    const h = bubbleRef.current.offsetHeight;
    if (h && Math.abs(h - bubbleH) > 1) setBubbleH(h);
  }, [open, safeIndex, lang, bubbleH]);

  useEffect(() => {
    if (!open || !step || typeof window === "undefined") return undefined;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const rect = findTargetRect(step, scrolledRef, `${gameKey}:${safeIndex}`);
      if (!rect) { setPlacement(null); return; }
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 844;
      const bubbleW = Math.min(340, Math.max(220, vw - 24));
      const next = resolveTutorialPlacement({
        rect,
        viewport: { width: vw, height: vh },
        bubble: { width: bubbleW, height: bubbleH },
      });
      if (next) setPlacement(next);
    };
    measure();
    const poll = window.setInterval(measure, 260);
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      alive = false;
      window.clearInterval(poll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, step, bubbleH, gameKey, safeIndex]);

  const finish = useCallback(() => {
    markTutorialSeen(gameKey);
    onClose?.();
  }, [gameKey, onClose]);

  // 키보드 가드 — 튜토리얼이 열려 있으면 게임 키(Enter·스페이스·숫자 보기)가 게임에 닿지 않게 막는다.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      const t = event.target;
      const rootEl = document.querySelector('[data-testid="game-tutorial"]');
      if (rootEl && t && rootEl.contains(t)) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); finish(); return; }
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
    };
  }, [open, finish]);

  if (!open || !tutorial || !step || typeof document === "undefined") return null;

  const isLast = safeIndex + 1 >= total;
  const spot = placement?.spot || null;
  const bubble = placement?.bubble || null;
  const arrow = placement?.arrow || null;
  const vp = placement?.viewport || null;
  const vh = (typeof window !== "undefined" && window.innerHeight) || 844;

  const bubbleStyle = bubble
    ? { left: bubble.left, top: bubble.top, width: bubble.width }
    : { left: 12, right: 12, top: Math.max(16, Math.round((vh - bubbleH) / 2)) };

  let labelStyle = null;
  if (arrow) {
    const vw = (vp && vp.width) || 390;
    const onRight = arrow.side === "left" ? false : arrow.side === "right" ? true : arrow.left + arrow.size + 70 <= vw;
    labelStyle = onRight
      ? { left: arrow.left + arrow.size + 4, top: arrow.top + 11 }
      : { right: vw - arrow.left + 4, top: arrow.top + 11 };
  }

  const handleNext = () => {
    const res = advanceTutorialStep(safeIndex, total);
    if (res.finished) finish();
    else setStepIndex(res.index);
  };

  // 레이더/모달(예: 체험 Dialog)이 body { pointer-events: none } 을 걸어도 오버레이는 눌러야 하므로
  // root 에 pointer-events: auto 를 직접 준다(상속되어 backdrop·말풍선·버튼 모두 동작).
  const node = (
    <div
      className="notranslate"
      translate="no"
      data-no-i18n
      data-i18n-skip="1"
      data-testid="game-tutorial"
      role="dialog"
      aria-modal="true"
      aria-label={tutorialUi("help", lang)}
      style={{ position: "fixed", inset: 0, zIndex: 9990, fontFamily: "inherit", pointerEvents: "auto" }}
    >
      <style>{OVERLAY_CSS}</style>

      {/* 뒤 화면을 실수로 누르지 못하게 막는 투명 막 */}
      <div
        data-testid="tutorial-backdrop"
        onClick={(event) => { event.stopPropagation(); event.preventDefault(); }}
        onPointerDown={(event) => { event.stopPropagation(); event.preventDefault(); }}
        style={{ position: "fixed", inset: 0, background: spot ? "transparent" : "rgba(2, 6, 17, 0.80)", pointerEvents: "auto" }}
      />

      {/* 노란 발광 스포트라이트 — 바깥은 box-shadow 로 어둡게 가린다 */}
      {spot && (
        <div
          data-testid="tutorial-spotlight"
          style={{
            position: "fixed",
            left: spot.left,
            top: spot.top,
            width: spot.width,
            height: spot.height,
            borderRadius: 18,
            pointerEvents: "none",
            animation: "playonTutPulse 1.5s ease-in-out infinite",
          }}
        />
      )}

      {/* 움직이는 노란 화살표 + 라벨(클릭/입력/확인) */}
      {arrow && (
        <div
          data-testid="tutorial-arrow"
          data-side={arrow.side}
          style={{
            position: "fixed",
            left: arrow.left,
            top: arrow.top,
            width: arrow.size,
            height: arrow.size,
            zIndex: 2,
            pointerEvents: "none",
            animation: `playonTutBob${ARROW_BOB[arrow.side]} 0.7s ease-in-out infinite`,
          }}
        >
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              transform: `rotate(${ARROW_ROTATE[arrow.side]}deg)`,
              filter: "drop-shadow(0 0 10px rgba(250,204,21,0.95)) drop-shadow(0 2px 2px rgba(90,45,0,0.9))",
            }}
          >
            <defs>
              <linearGradient id="playonTutArrowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#FFF59D" />
                <stop offset="0.55" stopColor="#FDD835" />
                <stop offset="1" stopColor="#F9A825" />
              </linearGradient>
            </defs>
            <path d="M58 23 H32 V10 L6 32 L32 54 V41 H58 Z" fill="url(#playonTutArrowGrad)" stroke="#FFF7C2" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {arrow && labelStyle && (
        <span
          data-testid="tutorial-arrow-label"
          style={{
            position: "fixed",
            ...labelStyle,
            zIndex: 2,
            pointerEvents: "none",
            color: "#FFE066",
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            textShadow: "0 2px 0 rgba(90,45,0,0.95), 0 0 14px rgba(250,204,21,0.85)",
          }}
        >
          {tutorialArrowLabel(step.arrow, lang)}
        </span>
      )}

      {/* 크림색 말풍선 + 귀여운 안내 캐릭터 + [다음 >] */}
      <div data-testid="tutorial-bubble" style={{ position: "fixed", zIndex: 1, ...bubbleStyle, animation: "playonTutPop 0.18s ease-out" }}>
        <div
          ref={bubbleRef}
          style={{
            position: "relative",
            borderRadius: 22,
            border: "2px solid #fcd34d",
            background: "#FFFBE6",
            padding: "13px 16px 11px",
            boxShadow: "0 14px 40px -8px rgba(0,0,0,0.65)",
          }}
        >
          <div style={{ position: "absolute", bottom: -9, left: 32, width: 16, height: 16, transform: "rotate(45deg)", borderBottom: "2px solid #fcd34d", borderRight: "2px solid #fcd34d", background: "#FFFBE6" }} />
          <TutorialMascot style={{ pointerEvents: "none", position: "absolute", top: -46, right: 8, width: 58, height: 58, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.45))" }} />
          <p
            data-testid="tutorial-text"
            aria-live="polite"
            style={{ margin: 0, paddingRight: 44, fontSize: 15, fontWeight: 700, lineHeight: 1.6, color: "#5B3711", wordBreak: "keep-all", textAlign: "left" }}
          >
            {tutorialStepText(step.text, lang)}
          </p>
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {tutorial.steps.map((_, i) => (
                <span
                  key={i}
                  style={{ display: "inline-block", height: 6, borderRadius: 999, transition: "all .2s", width: i === safeIndex ? 20 : 6, background: i === safeIndex ? "#f59e0b" : "rgba(252,211,77,0.7)" }}
                />
              ))}
              <span style={{ marginLeft: 4, fontSize: 11, fontWeight: 800, color: "#B45309", fontVariantNumeric: "tabular-nums" }}>
                {safeIndex + 1}/{total}
              </span>
            </div>
            <button
              type="button"
              data-testid="tutorial-next"
              onClick={handleNext}
              style={{
                display: "inline-flex", alignItems: "center", gap: 4, border: 0, borderRadius: 999, background: "#fbbf24",
                padding: "7px 16px", fontSize: 13, fontWeight: 800, color: "#3B2408", boxShadow: "0 3px 0 #B45309", cursor: "pointer",
              }}
            >
              {isLast ? tutorialUi("start", lang) : tutorialUi("next", lang)}
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </div>
      </div>

      {/* 우상단 [건너뛰기 >] */}
      <button
        type="button"
        data-testid="tutorial-skip"
        onClick={finish}
        style={{
          position: "fixed", right: 12, top: "max(12px, env(safe-area-inset-top))", zIndex: 3,
          borderRadius: 12, border: "2px solid #fff", background: "rgba(11,18,32,0.9)", padding: "6px 14px",
          fontSize: 13, fontWeight: 700, color: "#fff", boxShadow: "0 10px 15px rgba(0,0,0,0.25)", cursor: "pointer",
        }}
      >
        {tutorialUi("skip", lang)} <span aria-hidden="true">›</span>
      </button>
    </div>
  );

  return createPortal(node, document.body);
}
