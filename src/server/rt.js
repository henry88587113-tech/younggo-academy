/**
 * rt.js — 로컬(브라우저) 실행용 런타임 어댑터.
 *
 * Base44 Edge Function 소스(base44/functions/*, base44/shared/*)를
 * 코드 수정 없이 브라우저에서 그대로 실행하기 위한 최소 shim.
 *
 *  - createClientFromRequest(req) : 현재 로컬 클라이언트 반환
 *  - jsonResponse(body, init)      : Response.json(...) 대체. {status, body} 봉투 반환
 *
 * 실제 함수 호출/응답 해석은 src/api/localFunctions.js 가 담당한다.
 */
import { getBase44 } from '@/api/base44Client';

export function createClientFromRequest(_req) {
  return getBase44();
}

export function jsonResponse(body, init) {
  const status = (init && init.status) || 200;
  return { __localFunctionResponse: true, status, body };
}

export function isLocalFunctionResponse(value) {
  return !!(value && value.__localFunctionResponse);
}

/**
 * base44:runtime 의 secrets 대체.
 * 결제 시크릿은 Standalone 데모에 존재하지 않으므로 undefined 를 돌려주고,
 * 각 함수는 "설정 누락"으로 안전하게 실패한다 (fail closed).
 */
export const secrets = {
  get(name) {
    if (name === 'APP_BASE_URL') {
      return typeof window !== 'undefined' ? `${window.location.origin}/younggo-academy` : '';
    }
    return undefined;
  },
};
