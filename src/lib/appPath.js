/**
 * appPath.js — 배포 base 경로 + 해시 라우팅 보정 유틸.
 *
 * GitHub Pages 하위 경로(/younggo-academy/)에 배포하고,
 * 라우팅은 HashRouter 를 사용한다(새로고침·딥링크에서 404 없음).
 * 따라서 window.location 으로 직접 이동할 때는 반드시 이 헬퍼를 쓴다.
 */
export const BASE_PATH = ((import.meta.env && import.meta.env.BASE_URL) || '/').replace(/\/$/, '');

export function withBase(path) {
  if (!path) return `${BASE_PATH}/#/`;
  if (/^https?:|^mailto:|^tel:/i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_PATH}/#${normalized}`;
}
