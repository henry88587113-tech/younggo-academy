/**
 * trialLauncher.js — 공개 홈페이지의 "바로 체험" 실행 신호.
 *
 * 게임 카드(어느 템플릿이든)에서 launchTrial({ level, gameCode }) 를 호출하면
 * 공개 사이트 하단의 2분 무료 체험 모달(AcademyGrowthSection)이 열린다.
 */
const listeners = new Set();

export function onLaunchTrial(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}

export function launchTrial(payload = {}) {
  if (listeners.size === 0) return false;
  listeners.forEach((fn) => {
    try {
      fn(payload);
    } catch (e) {
      /* 한 리스너의 오류가 다른 리스너를 막지 않게 한다 */
    }
  });
  return true;
}
