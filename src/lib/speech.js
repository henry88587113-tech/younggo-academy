/**
 * speech.js — 브라우저 Web Speech API 로 영어 발음을 재생한다.
 * GAME-009(듣고 정답 선택)는 오디오 파일 없이도 실제 듣기 문제로 플레이된다.
 */

let cachedVoices = [];

function loadVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length) cachedVoices = voices;
  return cachedVoices;
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => loadVoices();
}

export function speechSupported() {
  return typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function' && !!window.speechSynthesis;
}

export function pickEnglishVoice() {
  const voices = loadVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => /^en[-_]US/i.test(v.lang) && /Google|Samantha|Microsoft|Zira/i.test(v.name)) ||
    voices.find((v) => /^en[-_]US/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

/**
 * @param {string} text 영어 발화문
 * @param {string} lang 'en-US'
 * @returns {boolean} 재생 요청 성공 여부 (브라우저 미지원 시 false)
 */
export function speakEnglish(text, lang = 'en-US') {
  const value = String(text || '').trim();
  if (!value || !speechSupported()) return false;
  try {
    const utter = new SpeechSynthesisUtterance(value);
    utter.lang = lang;
    utter.rate = 0.85;
    utter.pitch = 1;
    const voice = pickEnglishVoice();
    if (voice) utter.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    return true;
  } catch (e) {
    return false;
  }
}

export function stopSpeaking() {
  if (speechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {
      /* noop */
    }
  }
}
