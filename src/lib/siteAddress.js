import { base44 } from '@/api/base44Client';
import { BASE_PATH } from './appPath';

/**
 * siteAddress.js — 학원 사이트 주소(슬러그) 변경 · 개인 도메인 연결 안내.
 *
 * 배포 구조상 실제로 자동 반영되는 것과 본사 확인이 필요한 것을 구분한다.
 *  - 슬러그: 저장 즉시 #/a/{code} 공개 주소가 새 코드로 열린다.
 *  - 개인 도메인: 입력 → 본사 접수까지. 실제 연결(DNS·CNAME·인증서)은 본사가 진행한다.
 */

export const CNAME_TARGET = 'henry88587113-tech.github.io';

export const DOMAIN_STEPS = [
  {
    title: '① 도메인 구매',
    body: '가비아·후이즈·Cloudflare 등에서 원하는 도메인(예: ace-english.kr)을 구매합니다. (연 1~2만원대, 등록기관 요금)',
  },
  {
    title: '② DNS 에 CNAME 추가',
    body: `도메인 관리 화면에서 호스트 www, 값 ${CNAME_TARGET} 로 CNAME 레코드를 추가합니다. (루트 도메인은 A 레코드 4개: 185.199.108.153 / .109.153 / .110.153 / .111.153)`,
  },
  {
    title: '③ 본사에 연결 요청',
    body: '이 화면에서 도메인을 저장하면 본사에 접수됩니다. 본사가 도메인 소유와 DNS 설정을 확인합니다.',
  },
  {
    title: '④ HTTPS 인증서 발급',
    body: '본사가 연결을 등록하면 인증서가 자동 발급됩니다. DNS 반영까지 보통 10분~24시간이 걸립니다.',
  },
];

function originBase() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${BASE_PATH}`;
}

/** 절대 공개 주소 (예: https://henry88587113-tech.github.io/younggo-academy/#/a/ace-eng) */
export function buildPublicUrl(code) {
  return code ? `${originBase()}/#/a/${code}` : '';
}

/** 절대 원장님 콘솔 주소 (예: .../#/academy/dashboard?academy=ace-eng) */
export function buildConsoleUrl(code) {
  return code ? `${originBase()}/#/academy/dashboard?academy=${code}` : '';
}

export function buildRelativePublicPath(code) {
  return code ? `/a/${code}` : '';
}

/** 슬러그 변경 (원장님) */
export async function changeAcademyCode(code) {
  const res = await base44.functions.invoke('academy_changeMyCode', { academy_code: code });
  return res?.data ?? res;
}

/** 개인 도메인 접수 / 취소 (원장님) */
export async function setCustomDomain(domain) {
  const res = await base44.functions.invoke('academySite_setCustomDomain', { domain });
  return res?.data ?? res;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch (err) {
      return false;
    }
  }
}
