/**
 * tutorSpeech.js — AI 아바타 튜터 전용 음성 유틸.
 *
 * 음성은 두 단계로 동작한다.
 *  1) 성우 음성(우선) — younggo-voice-api(Edge-TTS)에서 MP3 를 받아 재생한다. (voiceTts.js)
 *     Ava(영어) = en-US-JennyNeural, 한국어 안내 = ko-KR-SunHiNeural
 *     (다국어 성우 AvaMultilingual 은 이 서버에서 합성이 7배 느려 2026-12-15 교체)
 *     · 첫 구절 58자 · 그 뒤 120자(문장 경계) 분할 → 첫소리를 빨리 내고, 재생 동안 다음 문장을 병렬로 미리 받는다.
 *     · 첫 구절 4.5초 · 뒤 문장 14초 타임아웃(넘으면 브라우저 음성으로 즉시 폴백).
 *  2) 브라우저 내장 음성(자동 폴백) — 네트워크·타임아웃·재생 실패 시
 *     곧바로 speechSynthesis 로 이어 읽어 아바타가 절대 먹통이 되지 않게 한다.
 *     (ttsEngine 의 취소→간격→speak 안전 장치를 그대로 쓴다: Android Chrome 무음 문제 흡수)
 *
 * 그 밖에
 *  · 입 모양(립싱크) 신호 — 성우 음성은 실제 재생 위치에 맞춘 에너지를 주고,
 *    폴백은 예상 발화 시간만큼 "가상 발화" 타임라인을 돌려 아바타가 멈추지 않는다(자막은 항상 보인다).
 *  · 음성 인식(SpeechRecognition) 지원 여부·인식기 생성, 마이크 권한 1회 확정, 인앱 브라우저 감지
 */

import {
  ttsSupported as engineTtsSupported,
  speakText,
  cancelSpeech,
  pickVoice,
  waitForVoices,
} from './ttsEngine.js';
import {
  speakVoiceApi,
  stopVoiceAudio,
  unlockAudioPlayback,
  estimateVoiceMs,
  voiceAudioSupported,
} from './voiceTts.js';
import { syntheticLipSyncLevel } from './lipSync.js';

export { pickVoice, waitForVoices };

/**
 * 이 기기에서 음성이 나올 수 있는지.
 *  · 성우 MP3(Audio) 가 되면 브라우저 내장 음성(speechSynthesis)이 없어도 말할 수 있다.
 *    (헤드리스·일부 인앱 브라우저는 speechSynthesis 자체가 없다 — 그때 'TTS 미지원'으로 잘못 표시하던 문제)
 *  · 둘 다 안 될 때만 미지원으로 본다.
 */
export function ttsSupported() {
  return voiceAudioSupported() || engineTtsSupported();
}

export function recognitionSupported() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * 모바일 브라우저에서 첫 사용자 제스처 안에서 호출해 두면 이후 자동 재생이 막히지 않는다.
 * (AudioContext·공용 Audio 엘리먼트 잠금 해제 + 브라우저 내장 음성 워밍업)
 */
export function primeSpeech() {
  unlockAudioPlayback();
  if (!engineTtsSupported()) return;
  try {
    window.speechSynthesis.getVoices();
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    speakText({ text: '.', lang: 'en-US', volume: 0, rate: 1 });
  } catch (e) {
    /* noop */
  }
}

/** 단어 수로 발화 시간을 어림한다 (ms) */
export function estimateSpeechMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1400, Math.min(14000, words * 330 + 700));
}

/** 0.94 같은 배율 → 성우 API 의 '-6%' 형식 */
function toApiRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const pct = Math.round((n - 1) * 100);
  if (pct === 0) return '+0%';
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

/**
 * 브라우저 내장 음성(speechSynthesis)으로 읽는다. — 폴백 전용
 * onStart 는 부르지 않는다(상위 speakTutor 가 이미 불렀다).
 */
function speakBrowser({ text, lang = 'en-US', onEnergy, onEnd, onSilent, rate = 0.94 }) {
  const value = String(text || '').trim();
  const durationMs = estimateSpeechMs(value);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  if (!value) {
    onEnd?.();
    return { cancel: () => {}, durationMs: 0 };
  }

  let finished = false;
  let raf = 0;
  let realHandle = null;
  let realStarted = false;
  let realEnded = false;
  let silentNotified = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onEnergy?.(0);
    onEnd?.();
  };

  // 1) 가상 발화 타임라인 — 실제 음성 유무와 무관하게 입이 움직인다.
  const startedAt = now();
  const tick = () => {
    if (finished) return;
    const ms = now() - startedAt;
    const t = ms / 1000;
    // 말하는 리듬을 흉내내는 파형 (0.06 ~ 1) — 브라우저 내장 음성은 소리를 직접 읽을 수 없다
    onEnergy?.(Math.max(0.06, syntheticLipSyncLevel(t)));
    // 실제 음성이 예상보다 길게 이어지면 그 끝까지 입을 움직인다(최대 2.2배).
    const realStillPlaying = realStarted && !realEnded;
    if (ms >= durationMs && (!realStillPlaying || ms >= durationMs * 2.2)) {
      finish();
      return;
    }
    if (ms >= durationMs * 2.2) {
      finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // 2) 실제 음성 — 실패해도 위 타임라인은 그대로 돈다.
  //    (성우 MP3 가 아니라 '브라우저 내장 음성'으로 읽는 단계이므로 엔진 지원 여부로 판단)
  if (engineTtsSupported()) {
    realHandle = speakText({
      text: value,
      lang,
      rate,
      pitch: lang.startsWith('ko') ? 1.0 : 1.02,
      onStart: () => {
        realStarted = true;
      },
      onEnd: () => {
        realEnded = true;
        // 음성 장치가 없는 환경(헤드리스)에서는 onend 가 즉시 온다.
        // 예상 시간의 절반도 안 됐다면 무시하고 가상 타임라인이 끝날 때까지 립싱크를 유지한다.
        const elapsed = now() - startedAt;
        if (elapsed >= durationMs * 0.5) finish();
      },
      onError: () => {
        realEnded = true;
      },
      onSilent: () => {
        if (silentNotified) return;
        silentNotified = true;
        onSilent?.();
      },
    });
  } else {
    onSilent?.();
  }

  return {
    durationMs,
    cancel: () => {
      try {
        realHandle?.cancel();
      } catch (e) {
        /* noop */
      }
      finish();
    },
  };
}

/**
 * 문장을 소리 내어 읽는다. 성우 음성 우선, 실패하면 브라우저 음성으로 자동 폴백.
 * @param {object} opts
 * @param {string} opts.text 읽을 문장
 * @param {string} [opts.lang='en-US'] 발화 언어 (한국어 팁은 'ko-KR')
 * @param {string} [opts.voice] 성우 이름 강제 지정(선택)
 * @param {number} [opts.rate=0.94] 발화 속도 배율 (0.75 · 1 …)
 * @param {(energy:number)=>void} [opts.onEnergy] 입 모양 세기 (0~1)
 * @param {()=>void} [opts.onStart]
 * @param {()=>void} [opts.onEnd]
 * @param {()=>void} [opts.onSilent] 실제 음성이 시작되지 않을 때 (기기 음량·무음모드 안내용)
 * @param {(engine:'api'|'browser')=>void} [opts.onEngine] 실제로 쓰인 음성 엔진
 * @returns {{cancel:()=>void, durationMs:number, engine:string}}
 */
export function speakTutor({
  text, lang = 'en-US', voice, onEnergy, onStart, onEnd, onSilent, onEngine, onChunk, rate = 0.94,
}) {
  const value = String(text || '').trim();
  if (!value) {
    onEnd?.();
    return { cancel: () => {}, durationMs: 0, engine: 'none' };
  }

  onStart?.();

  let cancelled = false;
  let engine = 'api';
  let active = null;
  const browserRate = Number.isFinite(Number(rate)) ? Number(rate) : 0.94;
  const apiRate = toApiRate(rate) || (lang.startsWith('ko') ? '-4%' : '-6%');

  const useBrowser = (remaining) => {
    if (cancelled) return;
    engine = 'browser';
    onEngine?.('browser');
    onChunk?.(String(remaining || value));
    active = speakBrowser({
      text: remaining || value,
      lang,
      rate: browserRate,
      onEnergy,
      onSilent,
      onEnd: () => {
        if (!cancelled) onEnd?.();
      },
    });
  };

  // 성우 음성은 사용자 제스처 안에서 오디오 잠금이 풀려 있어야 재생된다.
  unlockAudioPlayback();

  const apiHandle = speakVoiceApi({
    text: value,
    lang,
    voice,
    rate: apiRate,
    onEnergy,
    onChunk,
    onEnd: () => {
      if (!cancelled) onEnd?.();
    },
    onError: (err, info) => {
      if (cancelled) return;
      // 어떤 이유로든 성우 음성이 실패하면 즉시 브라우저 내장 음성으로 이어 읽는다.
      if (typeof console !== 'undefined') {
        console.warn('[tutorSpeech] 성우 음성 실패 → 브라우저 음성으로 폴백:', err?.message || err);
      }
      useBrowser(info?.remaining);
    },
  });
  active = apiHandle;
  onEngine?.('api');

  return {
    durationMs: apiHandle.durationMs || estimateVoiceMs(value),
    get engine() { return engine; },
    cancel: () => {
      cancelled = true;
      try { apiHandle.cancel(); } catch (e) { /* noop */ }
      try { active?.cancel?.(); } catch (e) { /* noop */ }
    },
  };
}

/** 한국어 안내·교정 팁 (통화 모드) */
export function speakKorean(opts) {
  // 한국어는 성우 기본 속도(-4%)가 가장 자연스럽다. rate 를 넘기면 그 값을 쓴다.
  return speakTutor({ ...opts, lang: 'ko-KR' });
}

export function stopTutorSpeech() {
  try {
    stopVoiceAudio();
  } catch (e) {
    /* noop */
  }
  try {
    cancelSpeech();
  } catch (e) {
    /* noop */
  }
}

/**
 * 마이크 권한을 "이번 한 번만" 확정한다.
 *  - 이미 granted 면 그대로 통과 (권한 팝업 없음)
 *  - 아직 물어본 적 없으면 getUserMedia 로 1회만 물어보고, 트랙은 즉시 닫는다.
 *  - denied 면 즉시 안내 문구를 돌려준다.
 * ※ 반드시 사용자 제스처(버튼 클릭) 안에서 호출해야 팝업이 뜬다.
 */
export async function ensureMicPermission() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav) return { ok: false, state: 'unavailable', message: '마이크를 사용할 수 없는 환경이에요.' };

  let state = '';
  try {
    if (nav.permissions?.query) {
      const status = await nav.permissions.query({ name: 'microphone' });
      state = status.state || '';
      if (state === 'granted') return { ok: true, state };
      if (state === 'denied') {
        return {
          ok: false,
          state,
          message: '마이크 권한이 차단돼 있어요. 주소창 옆 자물쇠(사이트 설정) → 마이크 → 허용으로 바꾼 뒤 다시 시도해 주세요.',
        };
      }
    }
  } catch (e) {
    /* permissions API 미지원 — 아래 getUserMedia 로 확인 */
  }

  if (!nav.mediaDevices?.getUserMedia) {
    // getUserMedia 가 없어도 SpeechRecognition 이 자체적으로 권한을 물을 수 있다.
    return { ok: true, state: state || 'unknown' };
  }

  try {
    const stream = await nav.mediaDevices.getUserMedia({ audio: true });
    try {
      stream.getTracks().forEach((track) => track.stop());
    } catch (e) {
      /* noop */
    }
    return { ok: true, state: 'granted' };
  } catch (e) {
    const name = e?.name || '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return {
        ok: false,
        state: 'denied',
        message: '마이크 권한이 허용되지 않았어요. 주소창의 자물쇠(사이트 설정)에서 마이크를 허용한 뒤 다시 시도해 주세요.',
      };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return { ok: false, state: 'no-device', message: '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.' };
    }
    return { ok: false, state: 'error', message: '마이크를 열지 못했어요. 브라우저 설정에서 마이크를 확인해 주세요.' };
  }
}

/** 카카오톡·네이버·인스타그램 등 인앱 브라우저인지 — 여기서는 마이크 권한이 매번 다시 뜬다. */
export function detectInAppBrowser() {
  if (typeof navigator === 'undefined') return { inApp: false, name: '' };
  const ua = navigator.userAgent || '';
  if (/KAKAOTALK/i.test(ua)) return { inApp: true, name: '카카오톡' };
  if (/NAVER\(inapp|NAVER\(|NAVER_/i.test(ua)) return { inApp: true, name: '네이버' };
  if (/Instagram/i.test(ua)) return { inApp: true, name: '인스타그램' };
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return { inApp: true, name: '페이스북' };
  if (/\bLine\//i.test(ua)) return { inApp: true, name: '라인' };
  if (/; wv\)/i.test(ua)) return { inApp: true, name: '앱' };
  return { inApp: false, name: '' };
}

/**
 * 영어 음성 인식기를 만든다. 미지원 브라우저에서는 null.
 * @param {object} opts
 * @param {(text:string, isFinal:boolean)=>void} opts.onResult
 * @param {()=>void} [opts.onEnd]
 * @param {(message:string, code:string)=>void} [opts.onError]
 * @param {boolean} [opts.continuous=false] 통화 모드에서 true 로 두면 문장이 끝나도 계속 듣는다
 * @param {boolean} [opts.fullSession=false] true 면 onResult 3번째 인자로 '이 세션에서 들린 문장 전체'를 준다.
 *   (조각만 이어 붙이면 중간결과→최종결과로 바뀔 때 같은 말이 두 번 들어가므로, 통화 모드는 전체 문장을 쓴다)
 */
export function createRecognizer({ onResult, onEnd, onError, continuous = false, isBlocked = null, fullSession = false }) {
  if (!recognitionSupported()) return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Ctor();
  // 🎵 마이크(음성 인식) 활성 중 → 배경음악 0% (완전 음소거 · 에코/오인식 방지), 끝나면 부드럽게 복귀
  const stopMicDuck = () => { try { window.__bgm?.setMicActive?.(false); } catch (e) { /* noop */ } };
  try {
    const bgm = typeof window !== 'undefined' ? window.__bgm : null;
    if (bgm && typeof bgm.setMicActive === 'function') {
      const _start = rec.start.bind(rec);
      rec.start = (...a) => { bgm.setMicActive(true); try { return _start(...a); } catch (e) { bgm.setMicActive(false); throw e; } };
      const _stop = rec.stop.bind(rec);
      rec.stop = (...a) => { try { return _stop(...a); } finally { bgm.setMicActive(false); } };
      const _abort = rec.abort.bind(rec);
      rec.abort = (...a) => { try { return _abort(...a); } finally { bgm.setMicActive(false); } };
    }
  } catch (e) { /* noop */ }
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = continuous;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    // AI 가 말하는 중·답을 만드는 중이면 결과를 버린다(스피커 소리를 자기 말로 듣는 자문자답 차단)
    if (typeof isBlocked === 'function' && isBlocked()) return;
    let text = '';
    let whole = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      const part = String(event.results[i]?.[0]?.transcript || '').trim();
      if (!part) continue;
      // 조각을 붙일 때는 반드시 띄어 쓴다 — 그냥 이어 붙이면 "aboutmy weekend" 처럼 낱말이 붙어 버린다
      whole = whole ? `${whole} ${part}` : part;
      if (i >= event.resultIndex) {
        text = text ? `${text} ${part}` : part;
        if (event.results[i].isFinal) isFinal = true;
      }
    }
    onResult?.(text.trim(), isFinal, fullSession ? whole.trim() : undefined);
  };
  rec.onerror = (event) => {
    stopMicDuck();
    const code = event?.error || 'unknown';
    const message = code === 'not-allowed' || code === 'service-not-allowed'
      ? '마이크 권한이 꺼져 있어요. 주소창의 자물쇠(사이트 설정) → 마이크 → 허용으로 바꾼 뒤 다시 시도해 주세요.'
      : code === 'no-speech'
        ? '소리가 잘 안 들렸어요. 한 번 더 말해 주세요.'
        : code === 'audio-capture'
          ? '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.'
          : code === 'network'
            ? '음성 인식 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
            : '음성 인식이 잠시 멈췄어요. 텍스트로 입력해도 됩니다.';
    onError?.(message, code);
  };
  rec.onend = () => { stopMicDuck(); onEnd?.(); };

  return rec;
}