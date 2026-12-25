/**
 * demoLaunch.js — 로그인 없는 체험 "바로 한 판" 실행 신호 (2026-12-26 gostop1).
 *
 * 뮤즈 총검수 P0:
 *  · '무료로 바로 플레이' 버튼이 게임이 아니라 목록 스크롤만 됐다 → 클릭 즉시 1판 시작.
 *    (마지막으로 한 게임이 있으면 그 게임, 없으면 가장 쉬운 추천 첫 게임)
 *  · 18종 카드가 한꺼번에 쏟아져 선택 마비 → 추천 TOP 3 + '18종 전체 보기' 접기.
 *
 * 홈 히어로(HeroSection)가 이 신호를 보내면 PublicDemoSection 이 받아 DemoTrialDialog 를
 * 바로 퀴즈 화면으로 연다. 비용 0원 · 서버 저장 없음(모두 브라우저 안).
 */
import { isDemoLevel, isDemoGameCode } from './demoTrial.js';
import { readDemoLast } from './demoSession.js';

/** 추천 첫 게임 — 가장 쉬운 4지선다 '단어 뜻 객관식'(중등) */
export const DEMO_QUICK_DEFAULT = { level: '중등', gameCode: 'GAME-006' };

/** 첫 화면 추천 TOP 3 (어휘 누르기 → 타이핑 → 듣기 순으로 쉬운 것부터) */
export const DEMO_RECOMMENDED_CODES = ['GAME-006', 'GAME-001', 'GAME-009'];

/** 추천 카드에 붙이는 한 줄 이유 */
export const DEMO_RECOMMEND_REASON = {
  'GAME-006': '누르기만 하면 되는 4지선다 — 가장 쉬워요',
  'GAME-001': '1번 게임 · 우리말 보고 영어 단어 타이핑',
  'GAME-009': '영어를 듣고 뜻 고르기 — 귀 뚫기',
};

export const DEMO_LAUNCH_EVENT = 'playon:demo-quick-launch';

/** 지금 '▶ 바로 한 판' 이 시작할 게임 (마지막 플레이 → 없으면 추천 첫 게임) */
export function quickDemoPick(defaultLevel) {
  const last = readDemoLast();
  if (last && isDemoLevel(last.level) && isDemoGameCode(last.gameCode)) {
    return { level: last.level, gameCode: last.gameCode, fromLast: true };
  }
  return {
    level: isDemoLevel(defaultLevel) ? defaultLevel : DEMO_QUICK_DEFAULT.level,
    gameCode: DEMO_QUICK_DEFAULT.gameCode,
    fromLast: false,
  };
}

/** 홈 히어로의 '무료로 바로 플레이' → PublicDemoSection 이 받아 즉시 1판 시작 */
export function requestQuickDemoLaunch() {
  try {
    window.dispatchEvent(new CustomEvent(DEMO_LAUNCH_EVENT));
  } catch (_) {
    /* noop */
  }
}

export function onQuickDemoLaunch(handler) {
  if (typeof window === 'undefined') return () => {};
  const fn = () => { try { handler(); } catch (_) { /* noop */ } };
  window.addEventListener(DEMO_LAUNCH_EVENT, fn);
  return () => window.removeEventListener(DEMO_LAUNCH_EVENT, fn);
}
