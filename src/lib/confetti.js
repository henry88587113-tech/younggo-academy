/**
 * confetti.js — 플레이온(PLAYON) 축하 폭죽 팡파레
 *
 * `canvas-confetti` (https://github.com/catdad/canvas-confetti, ISC) 를 감싼 안전 래퍼.
 *   · fireWinConfetti()     — 게임 고득점(정답률 90%+)·기기 신기록
 *   · fireEscapeConfetti()  — 방탈출 탈출 성공
 *   · fireComboConfetti()   — 게임 중 연속 정답 콤보
 *
 * 왜 감싸는가
 *  · prefers-reduced-motion: reduce 를 쓰는 사람(어지럼증·저사양 기기)에게는 아무것도 그리지 않는다.
 *  · 캔버스를 못 만드는 브라우저(구형·사생활 모드·메모리 부족)에서도 예외가 게임 흐름을 끊지 않는다.
 *    → 모든 함수는 던지지 않고 true/false 만 돌려준다.
 */
import confetti from 'canvas-confetti';

/** 플레이온 브랜드 색(초록·보라·금색·하늘) */
const BRAND = ['#12B76A', '#34D399', '#8B5CF6', '#F59E0B', '#38BDF8', '#EF4444'];
const GOLD = ['#FBBF24', '#F59E0B', '#FDE68A', '#FFFFFF', '#12B76A'];

function reducedMotion() {
  try {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
}

/** 어떤 예외도 밖으로 던지지 않는 실행기 */
function safeFire(fn) {
  return (options) => {
    try {
      if (typeof window === 'undefined') return false;
      if (reducedMotion()) return false;
      fn(options || {});
      return true;
    } catch (e) {
      return false; // 폭죽은 장식이다 — 없어도 게임은 그대로 진행된다.
    }
  };
}

/** 게임 고득점·기기 신기록 — 가운데 큰 폭발 + 좌우 팡파레 */
export const fireWinConfetti = safeFire(() => {
  confetti({ particleCount: 140, spread: 82, startVelocity: 46, origin: { y: 0.62 }, colors: BRAND, zIndex: 9999 });
  setTimeout(() => {
    try { confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: BRAND, zIndex: 9999 }); } catch (e) { /* noop */ }
  }, 180);
  setTimeout(() => {
    try { confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: BRAND, zIndex: 9999 }); } catch (e) { /* noop */ }
  }, 320);
  setTimeout(() => {
    try { confetti({ particleCount: 50, spread: 110, scalar: 0.8, origin: { y: 0.45 }, colors: GOLD, zIndex: 9999 }); } catch (e) { /* noop */ }
  }, 620);
});

/** 방탈출 탈출 성공 — 위에서 금색 리본이 길게 쏟아진다 */
export const fireEscapeConfetti = safeFire(() => {
  confetti({ particleCount: 120, spread: 70, startVelocity: 40, origin: { y: 0.35 }, colors: GOLD, zIndex: 9999 });
  setTimeout(() => {
    try {
      confetti({ particleCount: 90, spread: 120, startVelocity: 32, gravity: 0.85, scalar: 0.9, origin: { y: 0.3 }, colors: BRAND, zIndex: 9999 });
    } catch (e) { /* noop */ }
  }, 300);
});

/** 연속 정답 콤보 — 화면 위쪽에서 작게 터진다(게임을 가리지 않게) */
export const fireComboConfetti = safeFire(({ x = 0.5 } = {}) => {
  confetti({ particleCount: 42, spread: 58, startVelocity: 26, gravity: 0.9, scalar: 0.75, origin: { x, y: 0.28 }, colors: BRAND, zIndex: 9999 });
});

/** 화면을 옮길 때 남은 폭죽을 정리한다(다음 화면까지 날아다니지 않게) */
export function resetConfetti() {
  try { confetti.reset(); } catch (e) { /* noop */ }
}
