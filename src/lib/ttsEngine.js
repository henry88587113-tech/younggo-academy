/**
 * ttsEngine.js — 브라우저 음성 합성(TTS) 안전 엔진.
 *
 * 왜 따로 두나
 *  · Android Chrome·Safari 에서는 `speechSynthesis.cancel()` 을 부른 **같은 틱에** `speak()` 하면
 *    새 발화가 조용히 씹히거나(무음) 아예 시작되지 않는다. (가장 흔한 "목소리가 안 나와요" 원인)
 *  · 발화 객체(SpeechSynthesisUtterance)를 지역 변수로만 들고 있으면 GC 가 회수해 onend 가 오지 않는다.
 *  · 보이스 목록은 비동기로 늦게 채워진다(voiceschanged). 그 전에 utterance.voice 를 지정하면 무음 실패.
 *  · 특정 voice 를 지정했을 때만 실패하는 기기가 있어, 실패하면 lang 기본 음성으로 1회 재시도한다.
 *
 * 그래서 이 모듈은
 *  1) 취소 → (엔진이 놓을 때까지 대기) → 짧은 간격 → speak 순서를 보장하고,
 *  2) 발화 객체를 전역(activeUtterance)에 붙잡아 두며,
 *  3) 보이스를 캐시·대기하고, voice 지정 실패 시 기본 음성으로 재시도하며,
 *  4) 시작 신호가 일정 시간 없으면(무음) onSilent 로 알려 화면이 안내를 띄우게 한다.
 */

const CANCEL_GAP_MS = 120; // cancel() → speak() 사이 최소 간격 (안드로이드 크롬 무음 방지)
const IDLE_POLL_MS = 40;
const IDLE_TIMEOUT_MS = 700;
const VOICE_WAIT_MS = 900;
const START_PROBE_MS = 1600;

let voices = [];
let voicesBound = false;
let activeUtterance = null; // GC 방지 + 취소 대상
let generation = 0; // 발화 세대 — 이전 발화의 늦은 콜백을 무시한다
let lastCancelAt = 0; // 마지막 cancel() 시각 — 취소 직후 speak() 금지 간격 계산용

function synth() {
  return typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function ttsSupported() {
  return typeof window !== 'undefined'
    && typeof window.SpeechSynthesisUtterance === 'function'
    && !!synth();
}

function readVoices() {
  const s = synth();
  if (!s) return;
  try {
    const list = s.getVoices() || [];
    if (list.length) voices = list;
  } catch (e) {
    /* noop */
  }
}

function bindVoiceEvents() {
  if (voicesBound || !synth()) return;
  voicesBound = true;
  readVoices();
  try {
    if (typeof synth().addEventListener === 'function') synth().addEventListener('voiceschanged', readVoices);
  } catch (e) {
    /* noop */
  }
  try {
    // addEventListener 미지원 구형 엔진용 (다른 모듈도 이 훅을 쓸 수 있게 기존 핸들러를 감싼다)
    const prev = synth().onvoiceschanged;
    synth().onvoiceschanged = (...args) => {
      readVoices();
      if (typeof prev === 'function') prev(...args);
    };
  } catch (e) {
    /* noop */
  }
}

if (typeof window !== 'undefined') bindVoiceEvents();

/** 보이스 목록이 채워질 때까지(최대 timeoutMs) 기다린다. */
export function waitForVoices(timeoutMs = VOICE_WAIT_MS) {
  if (!ttsSupported()) return Promise.resolve([]);
  bindVoiceEvents();
  readVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      readVoices();
      if (voices.length || Date.now() - startedAt >= timeoutMs) {
        clearInterval(timer);
        resolve(voices);
      }
    }, 60);
  });
}

/** 언어에 맞는 보이스를 고른다. 없으면 null (브라우저 기본 음성). */
export function pickVoice(lang) {
  if (!ttsSupported()) return null;
  if (!voices.length) readVoices();
  if (!voices.length) return null;
  const base = String(lang || 'en-US').slice(0, 2).toLowerCase();
  if (base === 'ko') {
    return (
      voices.find((v) => /^ko[-_]KR/i.test(v.lang) && /Google|Yuna|Microsoft|SunHi|Heami/i.test(v.name)) ||
      voices.find((v) => /^ko/i.test(v.lang)) ||
      null
    );
  }
  return (
    voices.find((v) => /^en[-_]US/i.test(v.lang) && /Google|Samantha|Microsoft|Zira|Aria|Jenny|Ava/i.test(v.name)) ||
    voices.find((v) => /^en[-_]US/i.test(v.lang)) ||
    voices.find((v) => /^en[-_]GB/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

function waitUntilIdle(s, timeoutMs = IDLE_TIMEOUT_MS) {
  return new Promise((resolve) => {
    if (!s) return resolve();
    const startedAt = Date.now();
    const step = () => {
      let busy = false;
      try {
        busy = !!s.speaking || !!s.pending;
      } catch (e) {
        busy = false;
      }
      if (!busy || Date.now() - startedAt >= timeoutMs) return resolve();
      setTimeout(step, IDLE_POLL_MS);
    };
    step();
  });
}

/** 음성 엔진이 붙잡고 있는 발화를 모두 취소한다. */
export function cancelSpeech() {
  generation += 1;
  activeUtterance = null;
  const s = synth();
  if (!s) return;
  lastCancelAt = Date.now();
  try {
    s.cancel();
  } catch (e) {
    /* noop */
  }
}

function speakNow(token, live, cfg, dropVoice) {
  const s = synth();
  if (!s || !live()) return;
  let utter;
  try {
    utter = new window.SpeechSynthesisUtterance(cfg.text);
  } catch (e) {
    cfg.onError?.('create-failed');
    return;
  }
  utter.lang = cfg.lang;
  utter.rate = cfg.rate;
  utter.pitch = cfg.pitch;
  utter.volume = cfg.volume;

  let chosen = null;
  if (!dropVoice) {
    chosen = cfg.voice !== undefined ? cfg.voice : pickVoice(cfg.lang);
  }
  if (chosen) {
    try {
      utter.voice = chosen;
    } catch (e) {
      chosen = null;
    }
  }

  activeUtterance = utter; // ★ GC 방지

  let started = false;
  let done = false;
  let retriedVoice = false;
  let pauseWatch = 0;

  const probe = setTimeout(() => {
    if (!live() || started || done) return;
    // voice 지정이 원인일 수 있으니 언어 기본 음성으로 한 번만 다시 시도한다.
    if (chosen && !retriedVoice) {
      retriedVoice = true;
      try { s.cancel(); } catch (e) { /* noop */ }
      setTimeout(() => { if (live()) speakNow(token, live, cfg, true); }, 90);
      return;
    }
    cfg.onSilent?.();
  }, START_PROBE_MS);

  utter.onstart = () => {
    started = true;
    if (!live()) return;
    cfg.onStart?.();
  };
  utter.onend = () => {
    done = true;
    clearTimeout(probe);
    if (pauseWatch) clearInterval(pauseWatch);
    if (!live()) return;
    cfg.onEnd?.();
  };
  utter.onerror = (event) => {
    clearTimeout(probe);
    if (pauseWatch) clearInterval(pauseWatch);
    const code = event?.error || 'error';
    if (code === 'interrupted' || code === 'canceled') {
      done = true; // 우리가 취소한 발화 — 정상 흐름
      return;
    }
    if (chosen && !retriedVoice) {
      retriedVoice = true;
      setTimeout(() => { if (live()) speakNow(token, live, cfg, true); }, 90);
      return;
    }
    done = true;
    if (!live()) return;
    cfg.onError?.(code);
  };

  try {
    s.speak(utter);
  } catch (e) {
    clearTimeout(probe);
    if (live()) cfg.onError?.('speak-failed');
    return;
  }

  // 크롬은 긴 발화 중 스스로 paused 상태가 되는 경우가 있어, 발화 중에는 되살려 준다.
  if (pauseWatch) clearInterval(pauseWatch);
  pauseWatch = setInterval(() => {
    if (!live() || done) {
      clearInterval(pauseWatch);
      return;
    }
    try {
      if (s.paused) s.resume();
    } catch (e) {
      /* noop */
    }
  }, 4000);
}

/**
 * 문장을 소리 내어 읽는다. (취소·간격·보이스 대기·재시도까지 한 번에 처리)
 * @returns {{cancel:()=>void}}
 */
export function speakText(options = {}) {
  const cfg = {
    text: String(options.text || '').trim(),
    lang: options.lang || 'en-US',
    rate: Number.isFinite(options.rate) ? options.rate : 0.94,
    pitch: Number.isFinite(options.pitch) ? options.pitch : 1,
    volume: Number.isFinite(options.volume) ? options.volume : 1,
    voice: options.voice,
    gapMs: Number.isFinite(options.gapMs) ? options.gapMs : CANCEL_GAP_MS,
    onStart: options.onStart,
    onEnd: options.onEnd,
    onError: options.onError,
    onSilent: options.onSilent,
  };

  const token = (generation += 1);
  let cancelled = false;
  const live = () => !cancelled && token === generation;

  const handle = {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      if (token === generation) generation += 1;
      activeUtterance = null;
      const s = synth();
      if (s) {
        lastCancelAt = Date.now();
        try { s.cancel(); } catch (e) { /* noop */ }
      }
    },
  };

  if (!cfg.text) {
    cfg.onEnd?.();
    return handle;
  }
  const s = synth();
  if (!s || !ttsSupported()) {
    cfg.onError?.('unsupported');
    return handle;
  }

  (async () => {
    if (!voices.length) {
      await Promise.race([waitForVoices(), sleep(120)]); // 첫 발화를 너무 늦추지 않도록 최대 120ms
    }
    if (!live()) return;

    let busy = false;
    try {
      busy = !!s.speaking || !!s.pending;
    } catch (e) {
      busy = false;
    }

    if (busy) {
      try { s.cancel(); } catch (e) { /* noop */ }
      lastCancelAt = Date.now();
      await waitUntilIdle(s);
      if (!live()) return;
      await sleep(cfg.gapMs); // ★ cancel 직후 같은 틱 speak 금지
      if (!live()) return;
    }

    // 직전에 누가(패널·게임 화면) 취소했더라도 같은 틱에 speak 하지 않는다.
    const sinceCancel = Date.now() - lastCancelAt;
    if (lastCancelAt && sinceCancel < cfg.gapMs) {
      await sleep(cfg.gapMs - sinceCancel);
      if (!live()) return;
    }

    let paused = false;
    try {
      paused = !!s.paused;
    } catch (e) {
      paused = false;
    }
    if (paused) {
      try { s.resume(); } catch (e) { /* noop */ }
    }

    speakNow(token, live, cfg, false);
  })();

  // 예약된 발화가 남아 있지 않게 정리용 참조
  if (!activeUtterance) activeUtterance = null;
  return handle;
}
