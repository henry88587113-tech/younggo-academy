/**
 * gameBestRecord.js — 이 기기 게임 최고 기록 (정답률)
 *
 * 왜 필요한가
 *  · "기기 신기록"을 축하(폭죽)하려면, 이전 최고 기록을 이 기기에 남겨야 한다.
 *  · 서버·계정 없이도 게임 하나를 끝낼 때마다 비교할 수 있게 localStorage 에만 저장한다.
 *    (개인정보 없음 · 다른 기기와 섞이지 않음 · 기록은 게임+레벨 단위)
 */
export const GAME_BEST_STORAGE_KEY = 'playon_game_best_v1';

/** 한 판으로 인정하는 최소 문항 수 — 2문항짜리 판이 '신기록'이 되지 않게 */
export const MIN_QUESTIONS_FOR_RECORD = 3;

export function bestRecordKey(gameCode, level) {
  return `${gameCode || 'GAME'}::${level || ''}`;
}

export function loadGameBests() {
  try {
    const raw = window.localStorage.getItem(GAME_BEST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveGameBests(bests) {
  try {
    window.localStorage.setItem(GAME_BEST_STORAGE_KEY, JSON.stringify(bests));
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * 한 판 결과를 기기 최고 기록과 비교한다. (기록이 더 좋으면 갱신)
 * @returns {{eligible:boolean, isNew:boolean, isFirst:boolean, prev:number|null, best:number, at:number}}
 */
export function recordGameBest(gameCode, level, { accuracy = 0, correct = 0, total = 0 } = {}) {
  const bests = loadGameBests();
  const key = bestRecordKey(gameCode, level);
  const prev = bests[key] || null;
  const prevAccuracy = prev ? Number(prev.accuracy) || 0 : null;
  const eligible = Number(total) >= MIN_QUESTIONS_FOR_RECORD;
  const isFirst = eligible && !prev;
  const isNew = eligible && (prevAccuracy === null || Number(accuracy) > prevAccuracy);
  if (isNew) {
    bests[key] = {
      accuracy: Number(accuracy) || 0,
      correct: Number(correct) || 0,
      total: Number(total) || 0,
      at: Date.now(),
    };
    saveGameBests(bests);
  }
  return { eligible, isNew, isFirst, prev: prevAccuracy, best: isNew ? Number(accuracy) || 0 : prevAccuracy, at: Date.now() };
}
