/**
 * geminiTutor.js — AI 사람 선생님 튜터의 실시간 대화 엔진 (Google Gemini).
 *
 * 설계 기준
 *  · 모델은 무료 키에서 실제로 열리는 `gemini-3.5-flash-lite` 를 쓴다.
 *    (신규 무료 키에서 `gemini-2.5-flash-lite` 는 404 "no longer available to new users")
 *  · API 키는 소스 코드·빌드 번들에 절대 넣지 않는다. (GitHub Secret Scanning 즉시 폐기 대상)
 *    → 저장 위치 2곳
 *        1) Firestore `hq_settings/gemini` 문서  : 본사 PC·다른 기기에서도 같은 키
 *        2) 이 브라우저 localStorage             : Firestore를 못 읽는 환경(오프라인·권한) 폴백
 *  · 키가 없거나 한도(무료 500 RPD)를 넘으면 호출하지 않고, 화면은 내장 규칙 엔진(과금 0원)으로
 *    자동 폴백한다. 즉 키 문제로 대화가 끊기지 않는다.
 *
 * 응답 구조 (JSON 강제)
 *   { reply_en, reply_ko, praise_ko, correction: { has_issues, corrected, issues[], tip_ko }, chips[] }
 */

import { base44 } from '@/api/base44Client';
import { FIREBASE_ENABLED, getFbDb } from '@/api/firebase.js';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { cleanKoreanMixed } from './textClean.js';
import { kstPromptBlock } from './kstTime.js';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_MODEL_PATH = `models/${GEMINI_MODEL}`;
export const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/${GEMINI_MODEL_PATH}:generateContent`;
export const GEMINI_STUDIO_URL = 'https://aistudio.google.com/apikey';
/** 대화 기억 — 최근 8턴(학생·선생님 말 포함)을 함께 보낸다 */
export const GEMINI_HISTORY_TURNS = 8;
export const GEMINI_FREE_QUOTA = {
  model: GEMINI_MODEL,
  requests_per_day: 500,
  price: '무료 등급 (Google AI Studio 무료 키)',
};

export const GEMINI_SETTINGS_COLLECTION = 'hq_settings';
export const GEMINI_SETTINGS_DOC_ID = 'gemini';
export const GEMINI_STORAGE_KEY = 'playon_gemini_tutor_v1';

/* ───────────────────────────── 저장소 ───────────────────────────── */

export function sanitizeGeminiSettings(raw) {
  const apiKey = typeof raw?.api_key === 'string' ? raw.api_key.trim() : '';
  const model = typeof raw?.model === 'string' && raw.model.trim() ? raw.model.trim() : GEMINI_MODEL;
  return { api_key: apiKey, model, enabled: raw?.enabled !== false };
}

export function readLocalGeminiSettings() {
  try {
    const raw = localStorage.getItem(GEMINI_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeGeminiSettings(JSON.parse(raw));
  } catch (e) {
    return {};
  }
}

function writeLocalGeminiSettings(settings) {
  try {
    localStorage.setItem(GEMINI_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Firestore 문서를 직접 읽는다.
 *  - 앱이 로컬(데모) 모드로 떨어졌거나 메모리 미러에 hq_settings 가 없어도 키를 가져오기 위한 보루.
 *  - 규칙상 hq_settings 읽기는 공개라서 익명 세션·비로그인 상태에서도 읽힌다.
 */
async function readGeminiDocDirect() {
  if (!FIREBASE_ENABLED) return null;
  const db = getFbDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, GEMINI_SETTINGS_COLLECTION, GEMINI_SETTINGS_DOC_ID));
  if (!snap.exists()) return null;
  return { ...snap.data(), id: snap.id };
}

/**
 * 키 읽기 — 우선순위: Firestore `hq_settings/gemini` > 이 브라우저 localStorage
 * Firestore 를 못 읽어도 화면은 멈추지 않는다(브라우저 값으로 계속).
 * 데이터 저장소가 로컬 모드로 떨어진 경우에도 문서를 직접 한 번 더 읽어 본다.
 */
export async function loadGeminiSettings() {
  const local = readLocalGeminiSettings();
  let remote = {};
  let remoteError = '';
  try {
    const docData = await base44.entities[GEMINI_SETTINGS_COLLECTION].get(GEMINI_SETTINGS_DOC_ID);
    remote = sanitizeGeminiSettings(docData || {});
  } catch (e) {
    remoteError = e?.message || 'hq_settings/gemini 를 읽지 못했습니다.';
  }
  if (!remote.api_key) {
    try {
      const direct = await readGeminiDocDirect();
      const directSettings = sanitizeGeminiSettings(direct || {});
      if (directSettings.api_key) {
        remote = directSettings;
        remoteError = '';
      }
    } catch (e) {
      if (!remoteError) remoteError = e?.message || 'hq_settings/gemini 를 읽지 못했습니다.';
    }
  }
  const apiKey = remote.api_key || local.api_key || '';
  const source = remote.api_key ? 'firestore' : local.api_key ? 'local' : 'none';
  return {
    api_key: apiKey,
    model: remote.api_key ? remote.model : (local.model || GEMINI_MODEL),
    enabled: apiKey ? true : false,
    source,
    remote_error: remoteError,
    connected: !!apiKey,
  };
}

/** 키 저장 — 브라우저에 먼저 저장하고, Firestore 에도 best-effort 로 저장한다. */
export async function saveGeminiSettings(values) {
  const settings = sanitizeGeminiSettings(values);
  const localSaved = writeLocalGeminiSettings(settings);
  let remoteSaved = false;
  let remoteError = '';

  if (settings.api_key) {
    const payload = {
      id: GEMINI_SETTINGS_DOC_ID,
      api_key: settings.api_key,
      model: settings.model,
      enabled: true,
      updated_at: new Date().toISOString(),
    };
    try {
      let existing = null;
      try {
        existing = await base44.entities[GEMINI_SETTINGS_COLLECTION].get(GEMINI_SETTINGS_DOC_ID);
      } catch (e) {
        existing = null;
      }
      if (existing) {
        await base44.entities[GEMINI_SETTINGS_COLLECTION].update(GEMINI_SETTINGS_DOC_ID, {
          api_key: settings.api_key,
          model: settings.model,
          enabled: true,
          updated_at: payload.updated_at,
        });
      } else {
        await base44.entities[GEMINI_SETTINGS_COLLECTION].create(payload);
      }
      remoteSaved = true;
    } catch (e) {
      remoteError = e?.message || 'Firestore 에 저장하지 못했습니다.';
    }
    // 로컬(데모) 모드로 떨어진 뒤라도 키는 서버에 남겨 다른 기기가 쓰게 한다.
    if (!remoteSaved && FIREBASE_ENABLED) {
      try {
        const db = getFbDb();
        if (db) {
          await setDoc(doc(db, GEMINI_SETTINGS_COLLECTION, GEMINI_SETTINGS_DOC_ID), payload, { merge: true });
          remoteSaved = true;
          remoteError = '';
        }
      } catch (e2) {
        if (!remoteError) remoteError = e2?.message || 'Firestore 에 저장하지 못했습니다.';
      }
    }
  }

  return { settings, local_saved: localSaved, remote_saved: remoteSaved, remote_error: remoteError };
}

/** 화면 표시용 — 키 원문은 절대 노출하지 않고 끝 4자만 */
export function maskApiKey(apiKey) {
  const key = String(apiKey || '');
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

/* ───────────────────────────── 호출 ───────────────────────────── */

function buildSystemInstruction({ scenarioId, scenario, studentName }) {
  return [
    'You are Ava, a warm, upbeat female native-English teacher at a Korean English academy.',
    'You are talking with a Korean middle-school student by voice, in real time, so keep it short and conversational.',
    '',
    'HOW YOU TALK',
    '- Reply in natural, friendly English a 13-16 year old Korean student can follow. Use 1-2 short sentences (the spoken line under about 25 words).',
    '  This is a live voice call: every extra word is extra seconds before the student hears you, so keep it tight.',
    '- Do NOT force a question at the end of every reply. Add a short follow-up question only when it genuinely keeps the talk going back and forth.',
    '- If the student asks you a question, answer it first and react warmly — never send their own question back at them.',
    '- React to what the student actually said. Do not sound like a textbook or a chatbot.',
    '- NATURAL SPOKEN STYLE: contractions (it\'s, that\'s, you\'re) and small, varied reactions ("Oh, nice!", "Aw, really?", "Haha, that\'s fun!"). Never say "How can I help you?", "That is a good question!", "What would you like to do?". Never repeat the same reaction opener.',
    '- Korean text (reply_ko, praise_ko, why_ko, tip_ko) must sound like a Korean friend-teacher talking in natural 해요체 — no 번역투 (never "그렇군요", "좋은 질문입니다", "당신은").',
    '- Never lecture for long. Never repeat the student whole sentence back.',
    '',
    'FREE TOPIC — THE MOST IMPORTANT RULE',
    '- The student may say anything, on any topic (food, games, K-pop, sports, school, worries, the weather, the world).',
    '- When the student brings a new topic, drop the script completely and follow THEIR topic: react to their opinion,',
    '  share one short personal-sounding reaction; add a natural follow-up that goes deeper (why, how, what happened',
    '  next, their favourite) only when it keeps the talk alive.',
    '- Keep the thread: use what they said earlier in this conversation (their name, their school, their favourite food) so it feels like a real teacher remembers.',
    '- Be a real conversation partner, not a quiz: agree, be surprised, joke lightly, give your own take. Never answer with a fixed script.',
    '- The scenario below is only a warm-up starting point. A free topic always wins over the scenario.',
    '',
    'HOW YOU CORRECT (this is the point of the lesson)',
    '- If the student English has any grammar, word-choice, spelling, or unnatural phrasing problem, list every problem:',
    '  "from" = the exact wrong fragment the student said, "to" = the correct fragment,',
    '  "why_ko" = one short Korean sentence explaining why, in words a 14-year-old understands (no grammar jargon unless necessary).',
    '- corrected = the full natural sentence the student should have said.',
    '- If the student sentence is already good, has_issues=false, issues=[], and corrected = a slightly more natural version.',
    '- tip_ko = one optional Korean tip about a better expression (may be empty string).',
    '- Korean text (reply_ko, praise_ko, why_ko, tip_ko) must be fully Korean: write Korean names in Hangul',
    '  (손흥민, 김연아 — never "Son Heung-min" or "손 Heung-min"). Never mix romanized Korean names into Korean sentences.',
    'If the student wrote in Korean, do not correct it as English: warmly ask them to try in English and put the English sentence they could use in "corrected".',
    '',
    'OUTPUT',
    '- reply_en: what you say out loud (English only)',
    '- reply_ko: one short Korean sentence explaining your English line for subtitles',
    '- praise_ko: short Korean praise when the student did well, else ""',
    '- chips: 2-3 very short English sentences the student could say next',
    'Return only the JSON object that matches the schema.',
    '',
    `SCENARIO (${scenarioId}): ${scenario?.title || ''} — ${scenario?.goal || ''}`,
    scenario?.opener ? `Opening line you already said: "${scenario.opener}"` : '',
    studentName ? `The student name is ${studentName}.` : '',
    kstPromptBlock(),
  ].filter(Boolean).join('\n');
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply_en: { type: 'STRING' },
    reply_ko: { type: 'STRING' },
    praise_ko: { type: 'STRING' },
    correction: {
      type: 'OBJECT',
      properties: {
        has_issues: { type: 'BOOLEAN' },
        corrected: { type: 'STRING' },
        issues: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              from: { type: 'STRING' },
              to: { type: 'STRING' },
              why_ko: { type: 'STRING' },
            },
            required: ['from', 'to', 'why_ko'],
          },
        },
        tip_ko: { type: 'STRING' },
      },
      required: ['has_issues', 'corrected', 'issues'],
    },
    chips: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply_en', 'reply_ko', 'correction'],
};

function toContents(history, studentText) {
  const turns = (Array.isArray(history) ? history : [])
    .filter((m) => m && m.text && (m.role === 'student' || m.role === 'tutor'))
    .slice(-GEMINI_HISTORY_TURNS)
    .map((m) => ({
      role: m.role === 'student' ? 'user' : 'model',
      parts: [{ text: String(m.text) }],
    }));
  // 마지막이 학생 발화와 같으면 중복으로 넣지 않는다.
  const last = turns[turns.length - 1];
  if (last && last.role === 'user' && last.parts[0].text.trim() === String(studentText).trim()) {
    return turns;
  }
  return [...turns, { role: 'user', parts: [{ text: String(studentText) }] }];
}

function parseJsonLoose(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(raw);
  } catch (e) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch (e2) {
        return null;
      }
    }
    return null;
  }
}

function normalizeReply(data) {
  const correction = data?.correction || {};
  const issues = Array.isArray(correction.issues)
    ? correction.issues
      .filter((i) => i && (i.from || i.to))
      .slice(0, 6)
      .map((i) => ({
        kind: 'gemini',
        from: String(i.from || ''),
        to: String(i.to || ''),
        why: cleanKoreanMixed(String(i.why_ko || i.why || '')),
      }))
    : [];
  const tips = [];
  if (correction.tip_ko && String(correction.tip_ko).trim()) tips.push(cleanKoreanMixed(String(correction.tip_ko).trim()));
  return {
    english: String(data?.reply_en || '').trim(),
    korean: cleanKoreanMixed(String(data?.reply_ko || '').trim()),
    praise: cleanKoreanMixed(String(data?.praise_ko || '').trim()),
    chips: Array.isArray(data?.chips) ? data.chips.map((c) => String(c).trim()).filter(Boolean).slice(0, 3) : [],
    correction: {
      original: '',
      corrected: String(correction.corrected || '').trim(),
      issues,
      tips,
      hasIssues: !!correction.has_issues && issues.length > 0,
      isKorean: false,
      source: 'gemini',
    },
  };
}

/** API 오류 → 화면에 보여 줄 한국어 안내 (사실만) */
export function describeGeminiError(status, body) {
  const apiMessage = String(body?.error?.message || '');
  if (status === 429) {
    return 'Gemini 무료 한도(하루 500회)를 다 썼어요. 잠시 뒤 다시 시도하거나 내장 엔진으로 계속 대화할 수 있어요.';
  }
  if (status === 402) {
    return 'Gemini 키의 결제·크레딧이 소진된 상태예요(402). 내장 엔진으로 계속 대화합니다.';
  }
  if (status === 400 && /API key/i.test(apiMessage)) {
    return 'API 키가 올바르지 않아요. 키 설정에서 다시 넣어 주세요. 지금은 내장 엔진으로 답합니다.';
  }
  if (status === 403) {
    return '이 키로는 이 모델을 쓸 수 없어요(권한·지역 제한). Google AI Studio에서 새 무료 키를 만들어 주세요. 지금은 내장 엔진으로 답합니다.';
  }
  if (status === 404) {
    return '모델을 찾지 못했어요(gemini-3.5-flash-lite). 내장 엔진으로 계속합니다.';
  }
  if (status === 503 || status === 500 || status === 504) {
    return 'Gemini가 지금 잠시 붐비고 있어요(서버 과부하). 내장 엔진으로 답했으니, 다음 문장부터 다시 시도합니다.';
  }
  if (status === 0) {
    return 'Gemini 서버에 연결하지 못했어요(네트워크·방화벽). 내장 엔진으로 계속합니다.';
  }
  return `Gemini 응답 오류(${status})${apiMessage ? ` — ${apiMessage.slice(0, 90)}` : ''}. 내장 엔진으로 계속합니다.`;
}

/**
 * 학생 발화 1턴을 Gemini 에 보내고 튜터 응답 + 한국어 교정을 받는다.
 * @returns {Promise<{ok:boolean, ...}>} 실패해도 throw 하지 않는다(호출부가 내장 엔진으로 폴백).
 */
export async function requestGeminiTutor({
  apiKey,
  history = [],
  studentText,
  scenarioId = 'intro',
  scenario,
  studentName,
}) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, reason: 'no_key' };

  const startedAt = Date.now();
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: buildSystemInstruction({ scenarioId, scenario, studentName }) }] },
    contents: toContents(history, studentText),
    generationConfig: {
      temperature: 0.65,
      maxOutputTokens: 520,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  // Google 쪽 일시 과부하(503)·게이트웨이 오류는 잠깐 뒤 다시 시도한다.
  // 응답이 12초 넘게 안 오면 끊고 다시 시도한다(통화 모드에서 긴 침묵 방지).
  /* 통화 중에는 오래 기다리지 않는다 — 503(모델 붐빔)이면 짧게 두 번까지만 다시 시도하고
     바로 내장 엔진으로 답한다(예전 400+1100+2400ms 로 6초 넘게 멈추던 원인). */
  const retryDelays = [250, 700];
  const ATTEMPT_TIMEOUT_MS = 12000;
  let response = null;
  let body = null;
  let networkError = false;
  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    networkError = false;
    body = null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS) : null;
    try {
      response = await fetch(GEMINI_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: payload,
        signal: controller ? controller.signal : undefined,
      });
      try {
        body = await response.json();
      } catch (e) {
        body = null;
      }
    } catch (e) {
      networkError = true;
      response = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    // 402(크레딧 소진)·429(한도)는 다시 시도해도 같은 답이므로 즉시 폴백한다.
    const transient = networkError || [500, 502, 503, 504].includes(response?.status);
    if (!transient || attempt === retryDelays.length) break;
    await new Promise((resolve) => { setTimeout(resolve, retryDelays[attempt]); });
  }

  if (networkError || !response) {
    return { ok: false, reason: 'network', status: 0, message: describeGeminiError(0, null) };
  }

  if (!response.ok) {
    return {
      ok: false,
      reason: response.status === 429 ? 'quota' : 'http',
      status: response.status,
      message: describeGeminiError(response.status, body),
      raw: body,
    };
  }

  const textParts = body?.candidates?.[0]?.content?.parts || [];
  const text = textParts.map((p) => p?.text || '').join('').trim();
  const data = parseJsonLoose(text);
  if (!data) {
    return { ok: false, reason: 'parse', status: response.status, message: 'Gemini 응답을 해석하지 못했어요. 내장 엔진으로 계속합니다.' };
  }
  const reply = normalizeReply(data);
  if (!reply.english) {
    return { ok: false, reason: 'empty', status: response.status, message: 'Gemini가 빈 답을 보냈어요. 내장 엔진으로 계속합니다.' };
  }

  return {
    ok: true,
    model: GEMINI_MODEL,
    latency_ms: Date.now() - startedAt,
    usage: body?.usageMetadata || null,
    ...reply,
  };
}

/** 키 저장 전 "연결 테스트" — 실제로 한 번 호출해 본다. */
export async function testGeminiKey(apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, message: '키를 먼저 입력해 주세요.' };
  const startedAt = Date.now();
  try {
    const res = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Answer with exactly: PLAYON OK' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 20 },
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, message: describeGeminiError(res.status, body) };
    const text = (body?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || '').join(' ').trim();
    return { ok: true, status: res.status, model: body?.modelVersion || GEMINI_MODEL, latency_ms: Date.now() - startedAt, sample: text };
  } catch (e) {
    return { ok: false, status: 0, message: describeGeminiError(0, null) };
  }
}
