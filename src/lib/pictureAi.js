/**
 * pictureAi.js — 그림책·교재 그림 1장을 AI(Gemini Vision)에게 보여 주고 문제를 받는다
 *
 * 성헌님 승인 흐름(2026-12-16): STEP 3 "AI 자동 생성 & 선생님 수정".
 *  · 키는 본사가 넣어 둔 무료 Gemini 키(hq_settings/gemini 또는 이 브라우저)를 그대로 쓴다.
 *  · 키가 없거나 한도·네트워크로 막히면 **호출하지 않고** 화면이 폴백(빈 틀/낱말 문제)으로 넘어간다.
 *    → AI 때문에 선생님 작업이 막히지 않는다.
 *  · 그림은 dataURL 그대로 inline_data 로 보낸다(외부 저장소 업로드 없음).
 */

import { GEMINI_MODEL, loadGeminiSettings } from '@/lib/geminiTutor';
import { buildPicturePrompt, pictureResponseSchema, normalizePictureTypes } from '@/lib/pictureQuestions';

export const PICTURE_AI_MODEL = GEMINI_MODEL;
const ENDPOINT = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const TIMEOUT_MS = 25000;

/** dataURL → Gemini inline_data (base64 그대로) */
export function dataUrlToInlineData(dataUrl) {
  const raw = String(dataUrl || '');
  const match = /^data:([^;,]+);base64,(.+)$/i.exec(raw);
  if (!match) return null;
  return { mime_type: match[1], data: match[2] };
}

/** AI 키 읽기 — 본사 설정(Firestore) → 이 브라우저 순서. 화면에 원문은 절대 보여 주지 않는다. */
export async function loadPictureAiKey() {
  try {
    const settings = await loadGeminiSettings();
    return {
      apiKey: settings?.api_key || '',
      model: settings?.model || PICTURE_AI_MODEL,
      source: settings?.source || 'none',
    };
  } catch (e) {
    return { apiKey: '', model: PICTURE_AI_MODEL, source: 'none' };
  }
}

function describeError(status, body) {
  const apiMessage = String(body?.error?.message || '');
  if (status === 429) return '그림 AI 무료 한도를 다 썼어요. 잠시 뒤 다시 시도하거나 문제를 직접 채워 주세요.';
  if (status === 402) return '그림 AI 키의 결제·크레딧이 소진된 상태예요(402). 문제를 직접 채워 주세요.';
  if (status === 403) return '이 키로는 그림 AI를 쓸 수 없어요(권한·지역 제한). 본사에서 키를 확인해 주세요.';
  if (status === 400) return `그림 AI가 이 요청을 받지 않았어요(400)${apiMessage ? ` — ${apiMessage.slice(0, 90)}` : ''}.`;
  if (status === 404) return '그림 AI 모델을 찾지 못했어요. 본사에서 Gemini 키·모델을 확인해 주세요.';
  if (status === 0) return '그림 AI 서버에 연결하지 못했어요(네트워크). 문제를 직접 채워 주세요.';
  return `그림 AI 응답 오류(${status})${apiMessage ? ` — ${apiMessage.slice(0, 90)}` : ''}.`;
}

/**
 * 그림 1장 → 선택한 유형의 문항(원본 JSON).
 * 실패해도 throw 하지 않는다 — 부른 쪽이 폴백으로 넘어간다.
 * @returns {Promise<{ok:boolean, items?:object[], model?:string, latency_ms?:number, reason?:string, status?:number, message?:string}>}
 */
export async function requestPictureQuestions({
  imageUrl,
  types = [],
  level = '초등',
  caption = '',
  pageLabel = '',
  apiKey,
  model,
}) {
  const key = String(apiKey || '').trim();
  const wanted = normalizePictureTypes(types);
  if (!wanted.length) return { ok: false, reason: 'no_types', message: '문제 유형을 하나 이상 골라 주세요.' };
  if (!key) return { ok: false, reason: 'no_key', message: '그림 AI 키가 설정되어 있지 않아요.' };
  const inline = dataUrlToInlineData(imageUrl);
  if (!inline) return { ok: false, reason: 'bad_image', message: '그림을 AI에게 보낼 모양으로 바꾸지 못했어요.' };

  const useModel = String(model || PICTURE_AI_MODEL);
  const payload = JSON.stringify({
    contents: [{
      role: 'user',
      parts: [
        { text: buildPicturePrompt({ types: wanted, level, caption, pageLabel }) },
        { inline_data: inline },
      ],
    }],
    generationConfig: {
      temperature: 0.55,
      maxOutputTokens: 1200,
      responseMimeType: 'application/json',
      responseSchema: pictureResponseSchema(wanted),
    },
  });

  const startedAt = Date.now();
  let response = null;
  let body = null;
  let networkError = false;
  // 503(모델 붐빔)은 잠깐 기다렸다 다시 부른다 — 선생님이 'AI 생성'을 다시 누르지 않게
  const retryDelays = [0, 900, 2200, 3500];
  for (let attempt = 0; attempt < retryDelays.length; attempt += 1) {
    networkError = false;
    body = null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
    try {
      response = await fetch(ENDPOINT(useModel), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: payload,
        signal: controller ? controller.signal : undefined,
      });
      body = await response.json().catch(() => null);
    } catch (e) {
      networkError = true;
      response = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    const transient = networkError || [500, 502, 503, 504].includes(response?.status);
    if (!transient || attempt === retryDelays.length - 1) break;
    const wait = retryDelays[attempt + 1] || 2000;
    await new Promise((resolve) => { setTimeout(resolve, wait); });
  }

  if (networkError || !response) {
    return { ok: false, reason: 'network', status: 0, message: describeError(0, null) };
  }
  if (!response.ok) {
    return {
      ok: false,
      reason: response.status === 429 ? 'quota' : 'http',
      status: response.status,
      message: describeError(response.status, body),
    };
  }

  const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || '').join('').trim();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { data = JSON.parse(text.slice(start, end + 1)); } catch (e2) { data = null; }
    }
  }
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  if (!items.length) {
    return { ok: false, reason: 'empty', status: response.status, message: '그림 AI가 문제를 만들지 못했어요.' };
  }
  return {
    ok: true,
    model: useModel,
    latency_ms: Date.now() - startedAt,
    items,
  };
}
