/**
 * localFunctions.js — Base44 Edge Function 로컬 실행기.
 *
 * base44/functions 아래 각 함수 폴더의 entry.ts 를 src/server/functions 로 그대로 복사해
 * 브라우저에서 실행한다. (Deno 전용 import만 rt.js shim으로 치환)
 *
 *  - invokeLocalFunction(name, payload) → { data, status }
 *    기존 클라이언트 코드가 `res?.data ?? res` 로 읽는 Base44 SDK 응답 형태를 그대로 흉내 낸다.
 */
import { isLocalFunctionResponse } from '@/server/rt.js';

const modules = import.meta.glob('/src/server/functions/*/entry.ts');

function makeRequest(payload) {
  const bodyText = JSON.stringify(payload === undefined ? {} : payload);
  return {
    method: 'POST',
    url: 'https://local.playon.local/functions',
    headers: new Headers({ 'content-type': 'application/json' }),
    body: bodyText,
    async json() {
      return JSON.parse(bodyText);
    },
    async text() {
      return bodyText;
    },
    clone() {
      return makeRequest(payload);
    },
  };
}

export async function invokeLocalFunction(name, payload) {
  const key = `/src/server/functions/${name}/entry.ts`;
  const loader = modules[key];
  if (!loader) {
    return {
      data: {
        success: false,
        error_code: 'LOCAL-FUNCTION-NOT-FOUND',
        error_message: `로컬 실행기에 '${name}' 함수가 없습니다.`,
      },
      status: 404,
    };
  }

  try {
    const mod = await loader();
    const handler = mod.default;
    if (typeof handler !== 'function') {
      throw new Error(`'${name}' 함수의 default export가 없습니다.`);
    }
    const result = await handler(makeRequest(payload));
    if (isLocalFunctionResponse(result)) {
      return { data: result.body, status: result.status };
    }
    return { data: result, status: 200 };
  } catch (error) {
    return {
      data: {
        success: false,
        error_code: 'LOCAL-FUNCTION-ERROR',
        error_message: error?.message || '함수 실행 중 오류가 발생했습니다.',
      },
      status: 500,
    };
  }
}

export function listLocalFunctions() {
  return Object.keys(modules).map((k) => k.split('/')[3]);
}
