/**
 * tutorSpeech.js — AI 사람 선생님 튜터 전용 음성 유틸.
 *
 * 세 가지를 담당한다.
 *  1) 영어 TTS 재생 + 입 모양(립싱크) 신호
 *     - 실제 음성은 ttsEngine(취소·간격·보이스 대기·재시도 안전 엔진)에 맡긴다.
 *       (Android Chrome 에서 cancel() 직후 speak() 하면 무음이 되는 문제를 여기서 흡수)
 *     - 음성이 없는 환경(헤드리스·음소거·차단)에서도 아바타가 멈추지 않도록 가상 발화 타임라인을 함께 돌린다.
 *       (자막으로 내용은 항상 보인다)
 *     - 실제 음성이 1.6초 안에 시작되지 않으면 onSilent 로 알려 화면이 안내를 띄우게 한다.
 *  2) 한국어 TTS — 실시간 음성 대화(통화) 모드에서 짧은 교정 팁을 한국어로 읽는다.
 *  3) 음성 인식(SpeechRecognition) 지원 여부·인식기 생성, 마이크 권한 1회 확정, 인앱 브라우저 감지
 */

import {
  ttsSupported as engineTtsSupported,
  speakText,
  cancelSpeech,
  pickVoice,
  waitForVoices,
} from './ttsEngine.js';

export { pickVoice, waitForVoices };

export function ttsSupported() {
  return engineTtsSupported();
}

export function recognitionSupported() {
  if (typeof window === 'undefined') return false;
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * 모바일 브라우저에서 첫 사용자 제스처 안에서 호출해 두면 이후 자동 재생이 막히지 않는다.
 * (무음 발화 1회 + 일시정지 해제)
 */
export function primeSpeech() {
  if (!ttsSupported()) return;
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

/**
 * 문장을 소리 내어 읽는다.
 * @param {object} opts
 * @param {string} opts.text 읽을 문장
 * @param {string} [opts.lang='en-US'] 발화 언어 (한국어 팁은 'ko-KR')
 * @param {(energy:number)=>void} [opts.onEnergy] 입 모양 세기 (0~1)
 * @param {()=>void} [opts.onStart]
 * @param {()=>void} [opts.onEnd]
 * @param {()=>void} [opts.onSilent] 실제 음성이 시작되지 않을 때 (기기 음량·무음모드 안내용)
 * @returns {{cancel:()=>void, durationMs:number}}
 */
export function speakTutor({ text, lang = 'en-US', onEnergy, onStart, onEnd, onSilent, rate = 0.94 }) {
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

  onStart?.();

  // 1) 가상 발화 타임라인 — 실제 음성 유무와 무관하게 입이 움직인다.
  const startedAt = now();
  const tick = () => {
    if (finished) return;
    const ms = now() - startedAt;
    const t = ms / 1000;
    // 말하는 리듬을 흉내내는 파형 (0.15 ~ 1)
    const pulse = Math.abs(Math.sin(t * 9.4)) * 0.62 + Math.abs(Math.sin(t * 21.7)) * 0.28;
    onEnergy?.(Math.min(1, 0.18 + pulse));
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
  if (ttsSupported()) {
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

/** 한국어 안내·교정 팁 (통화 모드) */
export function speakKorean(opts) {
  return speakTutor({ rate: 1.02, ...opts, lang: 'ko-KR' });
}

export function stopTutorSpeech() {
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
 */
export function createRecognizer({ onResult, onEnd, onError, continuous = false }) {
  if (!recognitionSupported()) return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = continuous;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    let text = '';
    let isFinal = false;
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      text += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    onResult?.(text.trim(), isFinal);
  };
  rec.onerror = (event) => {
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
  rec.onend = () => onEnd?.();

  return rec;
}
