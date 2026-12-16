/**
 * koreanProgressMath.js — 왕초보 한국어 6단계의 순수 계산 (브라우저·서버 함수·qa-gate 공용)
 *
 * 여기에는 외부 의존(브라우저 저장소·Firebase·React)이 없다.
 *  · 진행 상태 모양과 정리(normalize)
 *  · 단계별·전체 외운 비율
 *  · 단계 카드로 4지선다 게임 문항 만들기
 *
 * 저장은 lib/koreanCourse.js(로그인 없음 → localStorage, 로그인 학생 → 서버 함수)가 맡는다.
 */
import { KOREAN_STAGES, getKoreanStage } from '../data/koreanCourse.js';

export function emptyStageProgress(stageId) {
  return { stage_id: stageId, known_ids: [], review_ids: [], game_best: 0, game_plays: 0, last_at: null };
}

function cleanIds(value, stage) {
  const allowed = new Set((stage?.items || []).map((i) => i.id));
  const list = Array.isArray(value) ? value : [];
  const out = [];
  for (const id of list) {
    const v = String(id || '');
    if (allowed.has(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

/** 서버·저장소에서 읽은 줄을 화면이 쓰는 모양으로 정리한다 */
export function normalizeStageProgress(row, stageId) {
  const stage = getKoreanStage(row?.stage_id || stageId);
  const sid = stage?.id || stageId;
  if (!stage) return emptyStageProgress(sid);
  return {
    stage_id: sid,
    known_ids: cleanIds(row?.known_ids, stage),
    review_ids: cleanIds(row?.review_ids, stage),
    game_best: Math.max(0, Math.min(100, Number(row?.game_best) || 0)),
    game_plays: Math.max(0, Number(row?.game_plays) || 0),
    last_at: row?.last_at || row?.updated_date || null,
  };
}

/** 줄 목록 → { stage_id: 진행 } (없는 단계는 빈 상태로 채운다) */
export function progressMap(rows) {
  const map = {};
  for (const stage of KOREAN_STAGES) map[stage.id] = emptyStageProgress(stage.id);
  for (const row of Array.isArray(rows) ? rows : []) {
    const next = normalizeStageProgress(row, row?.stage_id);
    if (next && map[next.stage_id]) map[next.stage_id] = next;
  }
  return map;
}

export function knownCount(progress) {
  return (progress?.known_ids || []).length;
}

export function masteryPercent(progress, stage) {
  const total = (stage?.items || []).length || 0;
  if (!total) return 0;
  return Math.round((knownCount(progress) / total) * 100);
}

export function courseTotals(map) {
  let known = 0;
  let total = 0;
  let passedStages = 0;
  for (const stage of KOREAN_STAGES) {
    const p = map?.[stage.id] || emptyStageProgress(stage.id);
    const k = Math.min(knownCount(p), stage.items.length);
    known += k;
    total += stage.items.length;
    if (k >= stage.items.length) passedStages += 1;
  }
  return { known, total, percent: total ? Math.round((known / total) * 100) : 0, passedStages, stages: KOREAN_STAGES.length };
}

/* ------------------------------------------------------------------ */
/* 게임 문항                                                          */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 단계 카드로 4지선다 게임 문항을 만든다.
 *  - kind 'meaning' : 한국어를 보고 영어 뜻 고르기
 *  - kind 'korean'  : 영어 뜻을 보고 한국어 고르기
 *  - kind 'listen'  : 소리를 듣고 영어 뜻 고르기 (TTS)
 * 정답이 보기에 정확히 1개가 되도록 같은 뜻(표기)의 카드는 보기에서 뺀다.
 *
 * @param {object} stage
 * @param {{count?:number, seed?:number}} [opts]
 */
export function buildStageQuiz(stage, opts = {}) {
  if (!stage || !Array.isArray(stage.items) || stage.items.length < 4) return [];
  const count = Math.max(1, Math.min(Number(opts.count) || 10, stage.items.length));
  const seed = Number.isFinite(opts.seed) ? Number(opts.seed) : 20261217;
  const rand = mulberry32(seed);
  const pool = shuffle(stage.items, rand).slice(0, count);

  return pool.map((item, index) => {
    const kinds = ['meaning', 'korean', 'listen'];
    const kind = kinds[index % kinds.length];
    // 'korean' 은 영어 뜻을 보고 한국어를 고르는 문제라서 문제·정답의 방향이 뒤집힌다
    const prompt = kind === 'korean' ? item.en : item.ko;
    const answerText = kind === 'korean' ? item.ko : item.en;
    const field = kind === 'korean' ? 'ko' : 'en';
    const others = [];
    for (const other of shuffle(stage.items, rand)) {
      if (other.id === item.id) continue;
      const text = other[field];
      if (!text) continue;
      if (String(text).trim() === String(answerText).trim()) continue;
      if (others.some((o) => String(o).trim() === String(text).trim())) continue;
      others.push(text);
      if (others.length === 3) break;
    }
    if (others.length < 3) return null; // 보기를 4개로 못 채우면 내지 않는다
    const options = shuffle([answerText, ...others], rand);
    return {
      id: `q-${stage.id}-${item.id}`,
      kind,
      stage_id: stage.id,
      item_id: item.id,
      prompt,
      speakText: String(item.tts || item.ko || '').trim(),
      answer: answerText,
      options,
      answerIndex: options.findIndex((o) => o === answerText),
      hint: item.rom || '',
      note: item.note || '',
    };
  }).filter((q) => q && q.answerIndex >= 0);
}

/** 퀴즈 점수(0~100) */
export function quizScore(correct, total) {
  if (!total) return 0;
  return Math.round((correct / total) * 100);
}
