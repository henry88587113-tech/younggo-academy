/**
 * koreanCourse.js (lib) — 코리언클릭 국제교육원 왕초보 6단계의 학습 진행·저장·퀴즈.
 *
 * 진행 상태는 단계(stage) 하나당 한 덩어리다.
 *   { stage_id, known_ids:[], review_ids:[], game_best, game_plays, last_at }
 *
 * 저장 위치는 두 갈래다.
 *  · 로그인 학생  → Firestore `KoreanProgress` (korean_getMyProgress / korean_saveProgress)
 *                   → 학생 마이페이지 · 원장 통합관리 대시보드에 그대로 남는다.
 *  · 로그인 없음  → 이 브라우저(localStorage)에만 저장 (미팅 시연·해외 무료 수업용)
 *
 * 진행 계산·퀴즈 생성은 koreanProgressMath.js 에 있다 (브라우저·서버·qa-gate 가 함께 쓰는 순수 함수).
 */
import { base44 } from '@/api/base44Client';
import { KOREAN_STAGES, getKoreanStage, koreanSpeechText } from '@/data/koreanCourse.js';
import {
  emptyStageProgress, normalizeStageProgress, progressMap,
} from './koreanProgressMath.js';

export {
  emptyStageProgress, normalizeStageProgress, progressMap, knownCount, masteryPercent,
  courseTotals, buildStageQuiz, quizScore,
} from './koreanProgressMath.js';

export const KOREAN_ACADEMY_CODE = 'koreanclick';
const GUEST_KEY = 'playon_korean_progress_v1';

/** 이 학원이 한국어 트랙인가 — Academy.track === 'KOREAN' 또는 코드가 koreanclick */
export function isKoreanTrack(academy) {
  if (!academy) return false;
  if (String(academy.track || '').toUpperCase() === 'KOREAN') return true;
  return String(academy.academy_code || '').trim().toLowerCase() === KOREAN_ACADEMY_CODE;
}

/* ------------------------------------------------------------------ */
/* 학습자(로그인 없이 이름만)                                          */
/* ------------------------------------------------------------------ */

const LEARNER_KEY = 'playon_korean_learner_v1';

function randomId(len = 24) {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < len; i += 1) out += hex[Math.floor(Math.random() * 16)];
  return out;
}

/** 이 브라우저의 학습자 카드 — { id, name } (name 이 비면 아직 이름을 넣지 않은 것) */
export function loadLearner() {
  try {
    const raw = localStorage.getItem(LEARNER_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && /^[a-z0-9]{12,32}$/.test(String(parsed.id || ''))) {
      return { id: String(parsed.id), name: String(parsed.name || '') };
    }
  } catch (e) {
    /* 저장소를 못 쓰면 매번 새 id */
  }
  return { id: randomId(), name: '' };
}

export function saveLearner({ id, name }) {
  const value = { id: String(id || randomId()), name: String(name || '').trim().slice(0, 20) };
  try {
    localStorage.setItem(LEARNER_KEY, JSON.stringify(value));
  } catch (e) {
    /* noop */
  }
  return value;
}

/** 로그인 없이 배우는 학습자의 이력을 학원에 저장한다 (이름을 넣었을 때만) */
export function korean_saveLearnerProgress({ academyCode, learnerId, learnerName, stageProgress }) {
  return invoke('korean_saveLearnerProgress', {
    academy_code: academyCode,
    learner_id: learnerId,
    learner_name: learnerName,
    stage_id: stageProgress.stage_id,
    known_ids: stageProgress.known_ids,
    review_ids: stageProgress.review_ids,
    game_best: stageProgress.game_best,
    game_plays: stageProgress.game_plays,
  });
}

/* ------------------------------------------------------------------ */
/* 저장 — 로그인 없음(localStorage)                                    */
/* ------------------------------------------------------------------ */

function guestAll() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
}

/** @param {string} academyCode @returns {object} stage_id → 진행 */
export function loadGuestProgress(academyCode) {
  const all = guestAll();
  const bucket = all[String(academyCode || KOREAN_ACADEMY_CODE)] || {};
  return progressMap(Object.values(bucket));
}

export function saveGuestProgress(academyCode, stageProgress) {
  try {
    const all = guestAll();
    const code = String(academyCode || KOREAN_ACADEMY_CODE);
    const bucket = { ...(all[code] || {}) };
    bucket[stageProgress.stage_id] = { ...stageProgress, last_at: new Date().toISOString() };
    all[code] = bucket;
    localStorage.setItem(GUEST_KEY, JSON.stringify(all));
  } catch (e) {
    /* 저장소가 막혀 있어도 화면은 계속 동작한다 */
  }
}

/* ------------------------------------------------------------------ */
/* 저장 — 로그인 학생 (Firestore · 서버 함수)                          */
/* ------------------------------------------------------------------ */

async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res?.data ?? res;
  } catch (e) {
    return { success: false, error_code: 'INVOKE-FAILED', error_message: e?.message || '요청에 실패했습니다.' };
  }
}

export const korean_getMyProgress = () => invoke('korean_getMyProgress', {});
export const korean_listAcademyProgress = () => invoke('korean_listAcademyProgress', {});

/** 본사 전용 — 직영 가맹점(코리언클릭 국제교육원) 세팅 · 운영 현황 */
export const korean_setupDirectAcademy = () => invoke('korean_setupDirectAcademy', {});
export const korean_hqProgress = (academy_code) => invoke('korean_hqProgress', { academy_code });

/** 단계 진행 한 덩어리를 서버에 저장한다 (학생 본인 것만) */
export async function korean_saveProgress(stageProgress) {
  return invoke('korean_saveProgress', {
    stage_id: stageProgress.stage_id,
    known_ids: stageProgress.known_ids,
    review_ids: stageProgress.review_ids,
    game_best: stageProgress.game_best,
    game_plays: stageProgress.game_plays,
  });
}
