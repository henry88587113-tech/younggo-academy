/**
 * gameAudio.js — 게임 문제 음성 재생 (듣기 문제 · 단어 발음)
 *
 * 왜 필요한가
 *  · 예전 듣기 문제(GAME-009)는 브라우저 내장 음성(Web Speech)만 썼다.
 *    기기에 영어 음성이 없거나, 안드로이드 크롬이 발화를 조용히 씹으면 "소리가 안 나는" 문제가 됐다.
 *  · AI 아바타에서 이미 검증된 성우 음성(MP3, younggo-voice-api)을 먼저 쓰고,
 *    실패하면 브라우저 음성으로 자동 폴백한다. 둘 다 안 되면 화면이 안내를 띄운다.
 *
 * 사용
 *  playEnglishAudio(text, { onState })  // onState('voice'|'browser'|'error')
 *  stopEnglishAudio()
 */
import { speakVoiceApi, stopVoiceAudio, unlockAudioPlayback, voiceAudioSupported } from './voiceTts.js';
import { speakEnglish, stopSpeaking, speechSupported } from './speech.js';

let token = 0;

/**
 * 이 기기에서 게임 음성이 실제로 나올 수 있는지.
 *  · 성우 MP3(Audio) 가 되면 speechSynthesis 가 없어도 소리가 난다 → 지원으로 본다.
 *  · 둘 다 안 될 때만 화면이 "음성 재생 미지원" 안내를 띄운다.
 */
export function gameAudioSupported() {
  return voiceAudioSupported() || speechSupported();
}

/** 사용자 제스처(버튼) 안에서 호출 — 모바일 자동재생 잠금을 풀어 둔다 */
export function unlockGameAudio() {
  try {
    unlockAudioPlayback();
  } catch (e) {
    /* noop */
  }
}

/**
 * 영어 문장을 들려준다. 성우 음성 → 브라우저 음성 순서로 시도한다.
 * @param {string} text
 * @param {{lang?:string, rate?:string, onState?:(state:'voice'|'browser'|'error')=>void, onEnd?:()=>void}} [opts]
 */
export function playEnglishAudio(text, opts = {}) {
  const value = String(text || '').trim();
  const myToken = (token += 1);
  const lang = opts.lang || 'en-US';
  if (!value) {
    opts.onState?.('error');
    return;
  }

  const fallbackToBrowser = () => {
    if (myToken !== token) return;
    if (!speechSupported()) {
      opts.onState?.('error');
      return;
    }
    const ok = speakEnglish(value, lang);
    opts.onState?.(ok ? 'browser' : 'error');
  };

  try {
    opts.onState?.('voice');
    speakVoiceApi({
      text: value,
      lang,
      rate: opts.rate || '-6%',
      onEnd: () => {
        if (myToken === token) opts.onEnd?.();
      },
      onError: () => {
        // 성우 서버가 느리거나 막혔을 때 — 브라우저 음성으로 바로 대체 (재생은 계속된다)
        fallbackToBrowser();
      },
    });
  } catch (e) {
    fallbackToBrowser();
  }
}

/** 재생 중인 음성을 즉시 멈춘다 (문제 넘김·나가기) */
export function stopEnglishAudio() {
  token += 1;
  try {
    stopVoiceAudio();
  } catch (e) {
    /* noop */
  }
  try {
    stopSpeaking();
  } catch (e) {
    /* noop */
  }
}
