/**
 * koreanSpeech.js — 웹진 카드·문장을 한국어 소리로 읽어 준다
 *
 * 성헌님 참고 이미지의 카드 교재처럼 "글자·단어·문장을 누르면 바로 소리"가 나야 한다.
 *  · 성우 음성(younggo-voice-api) MP3 를 먼저 시도하고, 안 되면 브라우저 음성(ko-KR)으로 넘어간다.
 *  · 두 갈래 모두 gameAudio.js 한 곳에서 처리한다(게임 듣기 문제와 같은 경로).
 */
import { playEnglishAudio, gameAudioSupported } from './gameAudio.js';

/** 한국어 한 마디를 읽어 준다. 재생할 수 없으면 false */
export function speakKorean(text) {
  const value = String(text || '').trim();
  if (!value || !gameAudioSupported()) return false;
  playEnglishAudio(value, { lang: 'ko-KR', rate: '-10%' });
  return true;
}

export { gameAudioSupported };
