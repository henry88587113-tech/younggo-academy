/**
 * classBattleQuestions.js — 수업 대결방 문제 만들기 (순수 함수)
 *
 * 원칙
 *  · **오늘 배운 단원에서만** 나온다.
 *      한국어 — 웹진 단원의 이해 확인 3문제 + 그 단원 교재 카드(낱말·표현)로 만든 문제
 *      영어   — 학원이 고른 레벨(초등·중등·고등·수능)의 4지선다 문항
 *  · 방 문서(ClassBattleRoom)에 문제를 통째로 담는다 → 학생·중계화면은 방 문서 1건만 읽으면 된다(읽기 비용 최소).
 *  · 같은 seed → 같은 문제(검수·재현), seed 없으면 매번 섞는다.
 *  · 한국어 방에는 영어 문항이, 영어 방에는 한국어 문항이 절대 섞이지 않는다.
 */
import { getKoreanUnit, unitsForLevel, unitCheckQuestions, koreanStepLabel } from '../data/koreanWebzine.js';
import { KOREAN_STAGES } from '../data/koreanCourse.js';
import { buildLevelQuestions, SCHOOL_LEVEL_TAGS } from '../data/questionBank.js';

export const BATTLE_DEFAULT_COUNT = 10;

function makeRng(seed = 20261217) {
  let a = Number(seed) >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistractors(pool, answer, rng, count = 3) {
  const out = [];
  for (const value of shuffled(pool, rng)) {
    const v = String(value || '').trim();
    if (!v || v === answer || out.includes(v)) continue;
    out.push(v);
    if (out.length >= count) break;
  }
  return out;
}

function toQuestion({ id, q, options, answer, why }) {
  const clean = (options || []).map((o) => String(o || '').trim()).filter(Boolean);
  const answerText = String(answer || '').trim();
  if (!q || clean.length < 2 || !answerText) return null;
  const finalOptions = clean.includes(answerText) ? clean : [answerText, ...clean].slice(0, 4);
  return {
    id: String(id),
    q: String(q),
    options: finalOptions.slice(0, 4),
    answer: answerText,
    why: String(why || ''),
  };
}

/* ─────────────────────────── 한국어: 웹진 단원 ─────────────────────────── */

/** 단원에 들어 있는 교재 카드 (6단계 카드에서 단원이 지정한 card id 만) */
function cardsOfUnit(unit) {
  const byId = {};
  for (const stage of KOREAN_STAGES) {
    for (const item of stage.items || []) byId[item.id] = { ...item, stage_id: stage.id };
  }
  return (unit?.cards || []).map((id) => byId[id]).filter(Boolean);
}

/** 카드 전체(다른 단원 보기용) — 보기(distractor)를 만들 때만 쓴다 */
function allCards() {
  const out = [];
  for (const stage of KOREAN_STAGES) for (const item of stage.items || []) out.push(item);
  return out;
}

/**
 * 한국어 단원 하나로 대결 문제를 만든다.
 * @param {string} unitId 웹진 단원 id (b1, i2 …)
 * @param {{ count?: number, seed?: number }} opts
 */
export function buildKoreanBattleQuestions(unitId, opts = {}) {
  const unit = getKoreanUnit(unitId);
  if (!unit) return [];
  const count = Math.max(3, Math.min(20, Number(opts.count) || BATTLE_DEFAULT_COUNT));
  const rng = makeRng(opts.seed ?? (Date.now() % 2147483647));
  const out = [];

  // ① 단원 이해 확인 3문제 — 단원의 핵심을 그대로 묻는다(보기 순서는 단원별 고정).
  for (const q of unitCheckQuestions(unit)) {
    const item = toQuestion({ id: `kc-${q.id}`, q: q.q, options: q.options, answer: q.answer, why: q.why });
    if (item) out.push(item);
  }

  // ② 교재 카드로 만든 문제 — 그 단원 카드만 정답이 되고, 보기는 같은 단원 카드 → 전체 카드 순으로 채운다.
  const own = cardsOfUnit(unit);
  const everyone = allCards();
  const ownKo = own.map((c) => c.ko);
  const ownRom = own.map((c) => c.rom);
  const allRom = everyone.map((c) => c.rom);
  const allKo = everyone.map((c) => c.ko);

  for (const card of shuffled(own, rng)) {
    if (out.length >= count) break;
    if (card.rom) {
      const options = [card.rom, ...pickDistractors(ownRom.length >= 4 ? ownRom : allRom, card.rom, rng)];
      const item = toQuestion({
        id: `kc-rom-${card.id}`,
        q: `‘${card.ko}’의 로마자 표기로 알맞은 것은?`,
        options,
        answer: card.rom,
        why: `${card.ko} = ${card.rom}`,
      });
      if (item) out.push(item);
    }
    if (out.length >= count) break;
    if (card.ko) {
      const hint = String(card.en || '').split('—')[0].trim();
      const options = [card.ko, ...pickDistractors(ownKo.length >= 4 ? ownKo : allKo, card.ko, rng)];
      const item = toQuestion({
        id: `kc-mean-${card.id}`,
        q: hint ? `‘${hint}’에 해당하는 한국어는?` : `다음 설명에 해당하는 한국어는? ${card.note || ''}`,
        options,
        answer: card.ko,
        why: `${card.ko} — ${card.en || ''}`,
      });
      if (item) out.push(item);
    }
  }

  return shuffled(out, rng).slice(0, count);
}

/** 원장 화면의 단원 선택 목록 — 반(level)별 */
export function battleKoreanUnits(level) {
  const list = level ? unitsForLevel(level) : unitsForLevel('beginner').concat(unitsForLevel('intermediate'));
  return list.map((u) => ({
    id: u.id,
    level: u.level,
    no: u.no,
    step: koreanStepLabel(u),
    step_en: u.step_en || '',
    emoji: u.emoji,
    title: u.title,
    title_en: u.title_en || u.title,
    minutes: u.minutes,
  }));
}

/* ─────────────────────────── 영어: 레벨 문제은행 ─────────────────────────── */

export const BATTLE_LEVELS = (SCHOOL_LEVEL_TAGS || ['초등', '중등', '고등', '수능']).map((tag) => ({ id: tag, label: tag }));

function mcqFromRow(row) {
  const options = [row.option_1, row.option_2, row.option_3, row.option_4].map((o) => String(o || '').trim()).filter(Boolean);
  if (options.length < 2) return null;
  return toQuestion({
    id: row.id,
    q: row.question_text,
    options,
    answer: row.answer,
    why: row.explanation || '',
  });
}

/**
 * 영어 레벨 하나로 대결 문제를 만든다.
 *  · 보기(option_1~4)가 있는 4지선다 문항만 쓴다(타이핑·어순 문제는 대결방에 맞지 않는다).
 * @param {string} levelTag 초등 | 중등 | 고등 | 수능
 */
export function buildEnglishBattleQuestions(levelTag, opts = {}) {
  const tag = BATTLE_LEVELS.some((l) => l.id === levelTag) ? levelTag : '중등';
  const count = Math.max(3, Math.min(20, Number(opts.count) || BATTLE_DEFAULT_COUNT));
  const rng = makeRng(opts.seed ?? (Date.now() % 2147483647));
  const rows = buildLevelQuestions(tag) || [];
  const pool = rows
    .filter((r) => String(r.question_type || '').toUpperCase() !== 'WORD_TYPING')
    .filter((r) => r.option_1 && r.option_2 && r.option_3 && r.option_4)
    .map(mcqFromRow)
    .filter(Boolean);
  return shuffled(pool, rng).slice(0, count);
}

/** 방 만들기 전에 "문제가 몇 개 준비됐는지" 보여 준다 */
export function battleQuestionPreview({ track, unitId, level, count = BATTLE_DEFAULT_COUNT }) {
  const questions = track === 'korean'
    ? buildKoreanBattleQuestions(unitId, { count })
    : buildEnglishBattleQuestions(level, { count });
  return questions.length;
}

export default buildKoreanBattleQuestions;
