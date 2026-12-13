/**
 * speech.js — 브라우저 Web Speech API 로 영어 발음을 재생한다.
 * GAME-009(듣고 정답 선택)는 오디오 파일 없이도 실제 듣기 문제로 플레이된다.
 *
 * 실제 재생은 ttsEngine 이 맡는다. (Android Chrome 에서 cancel() 직후 speak() 하면
 * 무음으로 씹히는 문제, 발화 객체 GC, 늦게 채워지는 보이스 목록을 거기서 처리한다)
 */

import { speakText, cancelSpeech, pickVoice, ttsSupported as engineTtsSupported } from './ttsEngine.js';

export function speechSupported() {
  return engineTtsSupported();
}

/** 영어 발음에 어울리는 보이스 (없으면 null → 브라우저 기본 음성) */
export function pickEnglishVoice() {
  return pickVoice('en-US');
}

/**
 * @param {string} text 영어 발화문
 * @param {string} lang 'en-US'
 * @returns {boolean} 재생 요청 성공 여부 (브라우저 미지원 시 false)
 */
export function speakEnglish(text, lang = 'en-US') {
  const value = String(text || '').trim();
  if (!value || !speechSupported()) return false;
  speakText({ text: value, lang, rate: 0.85, pitch: 1 });
  return true;
}

/** 한국어 발화 — 발음 안내·문제 읽어 주기 */
export function speakSentence(text, lang = 'en-US', rate = 0.85) {
  const value = String(text || '').trim();
  if (!value || !speechSupported()) return false;
  speakText({ text: value, lang, rate, pitch: 1 });
  return true;
}

export function stopSpeaking() {
  cancelSpeech();
}
