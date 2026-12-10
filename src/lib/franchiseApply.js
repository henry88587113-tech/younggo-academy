/**
 * franchiseApply.js — 공개 홈페이지 어디서든 '가맹점 신청' 창을 여는 신호.
 *
 * 헤더·히어로·마지막 CTA 등 여러 버튼이 같은 신청 창을 열도록,
 * 버튼은 이 신호만 보내고 실제 창은 PublicLayout 에 한 번만 붙인다.
 */
const EVENT = 'playon:franchise-apply';

export function openFranchiseApply(source) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { source: source || 'unknown' } }));
}

export function onFranchiseApply(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = (e) => handler(e.detail || {});
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
