/**
 * koreanStudy.js — 코리언클릭 국제교육원 학습 기록(웹진 예습·게임·주간 달성)
 *
 * 저장 두 갈래 (기존 왕초보 6단계와 같은 원칙)
 *  · 이 브라우저(localStorage) — 로그인 없이 링크만 받은 학습자도 바로 쓴다.
 *  · 학원(Firestore)         — 이름을 넣으면 서버에도 남겨 원장·강사 화면에 보인다.
 *                              (korean_saveStudy 함수가 실패해도 화면은 계속 동작한다)
 *
 * 이 파일의 계산 함수는 브라우저 저장소에 기대지 않는다. (qa-gate 가 그대로 검사)
 *
 * 기록 모양
 *   events : [{ at, date:'YYYY-MM-DD', kind:'prep'|'review'|'game'|'test', unit_id, stage_id, minutes, score }]
 *   units  : { [unitId]: { prep_at, check_score, minutes, attempts, review_at } }
 *   games  : { [stageId]: { best, plays, last_at } }
 */

import { KOREAN_LEVELS, KOREAN_UNITS, getKoreanUnit, unitsForLevel } from '../data/koreanWebzine.js';
import { KOREAN_STAGES } from '../data/koreanCourse.js';

export const WEEK_GOAL_DAYS = 3;
export const WEEK_GOAL_MINUTES = 60;
export const DAY_GOAL_MINUTES = 10; // 하루 10분 이상 = 그날 학습한 날

const ENROLL_KEY = 'playon_korean_enrollment_v1';
const STUDY_KEY = 'playon_korean_study_v2';
const MAX_EVENTS = 500;

/* ------------------------------------------------------------------ */
/* 날짜 — 주는 월요일 시작 (한국 학원 주간)                            */
/* ------------------------------------------------------------------ */

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 그 주 월요일 00:00 */
export function weekStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay(); // 0=일
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return d;
}

const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
const DAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 이번 주 7일 — { key, label, label_en, date, isToday, isFuture } */
export function weekDays(now = new Date()) {
  const start = weekStart(now);
  const today = dayKey(now);
  return DAY_LABELS.map((label, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = dayKey(d);
    return {
      key,
      label,
      label_en: DAY_LABELS_EN[i],
      date: d,
      isToday: key === today,
      isFuture: key > today,
    };
  });
}

/* ------------------------------------------------------------------ */
/* 주간 계산 (순수 함수)                                              */
/* ------------------------------------------------------------------ */

/**
 * 이번 주 학습 달성 — 주 3회(하루 10분 이상 학습한 날) + 주 60분
 * @param {object} study loadStudy() 모양
 * @param {Date} now
 */
export function weeklyStats(study, now = new Date()) {
  const events = Array.isArray(study?.events) ? study.events : [];
  const days = weekDays(now).map((day) => {
    const own = events.filter((e) => e.date === day.key);
    const minutes = own.reduce((sum, e) => sum + Math.max(0, Number(e.minutes) || 0), 0);
    const units = own.filter((e) => e.kind === 'prep' && e.unit_id).map((e) => e.unit_id);
    return {
      ...day,
      minutes,
      units,
      games: own.filter((e) => e.kind === 'game').length,
      achieved: minutes >= DAY_GOAL_MINUTES,
    };
  });
  const totalMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const achievedDays = days.filter((d) => d.achieved).length;
  const metDays = achievedDays >= WEEK_GOAL_DAYS;
  const metMinutes = totalMinutes >= WEEK_GOAL_MINUTES;
  return {
    days,
    achievedDays,
    totalMinutes,
    goalDays: WEEK_GOAL_DAYS,
    goalMinutes: WEEK_GOAL_MINUTES,
    dayGoal: DAY_GOAL_MINUTES,
    metDays,
    metMinutes,
    red: !(metDays && metMinutes),
    percentDays: Math.round((achievedDays / WEEK_GOAL_DAYS) * 100),
    percentMinutes: Math.round((totalMinutes / WEEK_GOAL_MINUTES) * 100),
    maxMinutes: Math.max(WEEK_GOAL_MINUTES, ...days.map((d) => d.minutes)),
  };
}

/** 오늘 기록된 학습 시간 */
export function todayMinutes(study, now = new Date()) {
  const key = dayKey(now);
  return (study?.events || []).filter((e) => e.date === key).reduce((s, e) => s + (Number(e.minutes) || 0), 0);
}

/** 최근 활동 (화면 표시용) */
export function recentActivity(study, limit = 6) {
  const events = [...(study?.events || [])];
  events.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return events.slice(0, limit).map((e) => {
    const unit = e.unit_id ? getKoreanUnit(e.unit_id) : null;
    const stage = e.stage_id ? KOREAN_STAGES.find((s) => s.id === e.stage_id) : null;
    const label = unit ? `${unit.emoji} ${unit.title}` : stage ? `${stage.emoji} ${stage.title}` : e.kind === 'test' ? '레벨테스트' : '학습';
    return { ...e, label };
  });
}

/** 단원 학습 상태 — { done, checkScore, minutes, attempts } */
export function unitProgress(study, unitId) {
  const row = study?.units?.[unitId];
  return {
    done: !!row?.prep_at,
    prep_at: row?.prep_at || null,
    checkScore: Number(row?.check_score) || 0,
    minutes: Number(row?.minutes) || 0,
    attempts: Number(row?.attempts) || 0,
    reviewed: !!row?.review_at,
  };
}

/** 배정된 반의 단원 완료 수 */
export function levelCompletion(study, level) {
  const units = unitsForLevel(level);
  const done = units.filter((u) => unitProgress(study, u.id).done).length;
  return { done, total: units.length, percent: units.length ? Math.round((done / units.length) * 100) : 0, units };
}

/** 랭킹 점수 — 단원 이해 확인(최대 40) + 게임 최고점 합(최대 50) + 수업 대결 최고점(최대 10) … 100점 만점으로 자른다 */
export function rankingScore(study, enrollment) {
  const units = unitsForLevel(enrollment?.level || 'beginner');
  const checkSum = units.reduce((sum, u) => sum + (unitProgress(study, u.id).checkScore || 0), 0);
  const checkPart = units.length ? (checkSum / (units.length * 100)) * 40 : 0;
  const bests = KOREAN_STAGES.map((s) => Number(study?.games?.[s.id]?.best) || 0);
  const gamePart = Math.min(50, (bests.reduce((a, b) => a + b, 0) / 600) * 50);
  // 수업 대결방(battle) 최고 점수 — 100점이면 10점. 한 번도 안 했으면 0.
  const battleBests = Object.values(study?.battles || {}).map((v) => Number(v?.best) || 0);
  const battlePart = battleBests.length ? Math.min(10, Math.max(...battleBests) / 10) : 0;
  return Math.round(Math.min(100, checkPart + gamePart + battlePart));
}

/* ------------------------------------------------------------------ */
/* 저장 — 이 브라우저                                                  */
/* ------------------------------------------------------------------ */

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장소가 막혀 있어도 화면은 계속 동작한다 */
  }
}

const EMPTY_STUDY = () => ({ events: [], units: {}, games: {}, battles: {}, mistakes: {}, updated_at: null });

/** @param {string} academyCode */
export function loadStudy(academyCode = 'koreanclick') {
  const all = readJson(STUDY_KEY);
  const bucket = all[String(academyCode)] || null;
  if (!bucket) return EMPTY_STUDY();
  return {
    events: Array.isArray(bucket.events) ? bucket.events : [],
    units: bucket.units && typeof bucket.units === 'object' ? bucket.units : {},
    games: bucket.games && typeof bucket.games === 'object' ? bucket.games : {},
    battles: bucket.battles && typeof bucket.battles === 'object' ? bucket.battles : {},
    mistakes: bucket.mistakes && typeof bucket.mistakes === 'object' ? bucket.mistakes : {},
    updated_at: bucket.updated_at || null,
  };
}

function saveStudy(academyCode, study) {
  const all = readJson(STUDY_KEY);
  all[String(academyCode)] = { ...study, updated_at: new Date().toISOString() };
  writeJson(STUDY_KEY, all);
  return study;
}

function pushEvent(study, event) {
  const events = [...study.events, event];
  // 오래된 기록은 버린다 (브라우저 저장소가 무한히 커지지 않게)
  if (events.length > MAX_EVENTS) events.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return { ...study, events: events.slice(-MAX_EVENTS) };
}

/** 웹진 단원 이해 확인 통과 → 예습 완료 */
export function recordUnitComplete(academyCode, { unitId, minutes, checkScore, at = new Date() }) {
  const unit = getKoreanUnit(unitId);
  if (!unit) return loadStudy(academyCode);
  const study = loadStudy(academyCode);
  const minutesValue = Math.max(1, Math.min(30, Math.round(Number(minutes) || 1)));
  const score = Math.max(0, Math.min(100, Math.round(Number(checkScore) || 0)));
  const prev = study.units[unitId] || {};
  const units = {
    ...study.units,
    [unitId]: {
      prep_at: prev.prep_at || at.toISOString(),
      check_score: Math.max(Number(prev.check_score) || 0, score),
      minutes: (Number(prev.minutes) || 0) + minutesValue,
      attempts: (Number(prev.attempts) || 0) + 1,
      review_at: at.toISOString(),
    },
  };
  const next = pushEvent({ ...study, units }, {
    at: at.toISOString(),
    date: dayKey(at),
    kind: 'prep',
    unit_id: unitId,
    minutes: minutesValue,
    score,
  });
  return saveStudy(academyCode, next);
}

/** 단원 복습(다시 읽기) — 시간만 기록 */
export function recordReview(academyCode, { unitId, minutes, at = new Date() }) {
  const unit = getKoreanUnit(unitId);
  if (!unit) return loadStudy(academyCode);
  const study = loadStudy(academyCode);
  const minutesValue = Math.max(1, Math.min(20, Math.round(Number(minutes) || 1)));
  const prev = study.units[unitId] || {};
  const units = { ...study.units, [unitId]: { ...prev, review_at: at.toISOString(), minutes: (Number(prev.minutes) || 0) + minutesValue } };
  const next = pushEvent({ ...study, units }, {
    at: at.toISOString(), date: dayKey(at), kind: 'review', unit_id: unitId, minutes: minutesValue, score: null,
  });
  return saveStudy(academyCode, next);
}

/** 게임 한 판 — 점수·시간을 이력·랭킹에 합산하고, 틀린 카드는 오답노트에 모은다 */
export function recordGameResult(academyCode, { stageId, score, minutes = 2, wrongIds = [], at = new Date() }) {
  const stage = KOREAN_STAGES.find((s) => s.id === stageId);
  if (!stage) return loadStudy(academyCode);
  const study = loadStudy(academyCode);
  const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const minutesValue = Math.max(1, Math.min(20, Math.round(Number(minutes) || 2)));
  const prev = study.games[stageId] || { best: 0, plays: 0 };
  const games = {
    ...study.games,
    [stageId]: { best: Math.max(Number(prev.best) || 0, value), plays: (Number(prev.plays) || 0) + 1, last_at: at.toISOString() },
  };
  const prevWrong = Array.isArray(study.mistakes?.[stageId]) ? study.mistakes[stageId] : [];
  const mistakes = {
    ...(study.mistakes || {}),
    [stageId]: Array.from(new Set([...wrongIds.map(String), ...prevWrong])).slice(0, 60),
  };
  const next = pushEvent({ ...study, games, mistakes }, {
    at: at.toISOString(), date: dayKey(at), kind: 'game', stage_id: stageId, minutes: minutesValue, score: value,
  });
  return saveStudy(academyCode, next);
}

/**
 * '하나 쌤' 아바타 말하기 연습 한 판 — 주 1회 완료 판정에 쓰인다 (2026-12-18)
 *  · kind 'speak' 이벤트로 남긴다. 초급=5문장 자기소개(intro), 중급=5분 대화(talk).
 *  · 이벤트 모양: { at, date, kind:'speak', minutes, score:100, mode }
 */
export function recordAvatarPractice(academyCode, { minutes = 5, mode = 'intro', level = '', at = new Date() } = {}) {
  const study = loadStudy(academyCode);
  const value = Math.max(1, Math.min(10, Math.round(Number(minutes) || 5)));
  const next = pushEvent(study, {
    at: at.toISOString(),
    date: dayKey(at),
    kind: 'speak',
    minutes: value,
    score: 100,
    mode: String(mode || 'intro'),
    level: String(level || ''),
  });
  return saveStudy(academyCode, next);
}

/**
 * 수업 대결방(battle) 한 판 — 점수를 이력·랭킹에 남긴다.
 *  · 점수는 0~100(맞힌 비율). 같은 단원 대결은 최고점만 랭킹에 반영된다.
 */
export function recordBattleResult(academyCode, { unitId, score, minutes = 3, at = new Date() }) {
  const unit = getKoreanUnit(unitId);
  if (!unit) return loadStudy(academyCode);
  const study = loadStudy(academyCode);
  const value = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const minutesValue = Math.max(1, Math.min(20, Math.round(Number(minutes) || 3)));
  const prev = (study.battles || {})[unitId] || { best: 0, plays: 0 };
  const battles = {
    ...(study.battles || {}),
    [unitId]: { best: Math.max(Number(prev.best) || 0, value), plays: (Number(prev.plays) || 0) + 1, last_at: at.toISOString() },
  };
  const next = pushEvent({ ...study, battles }, {
    at: at.toISOString(), date: dayKey(at), kind: 'battle', unit_id: unitId, minutes: minutesValue, score: value,
  });
  return saveStudy(academyCode, next);
}

/** 레벨테스트 응시 기록 */
export function recordLevelTest(academyCode, { score, level, at = new Date() }) {
  const study = loadStudy(academyCode);
  const next = pushEvent(study, {
    at: at.toISOString(), date: dayKey(at), kind: 'test', minutes: 3, score: Math.round(Number(score) || 0), level,
  });
  return saveStudy(academyCode, next);
}

/* ------------------------------------------------------------------ */
/* 등록(반 배정) — 이 브라우저                                        */
/* ------------------------------------------------------------------ */

export function loadEnrollment(academyCode = 'koreanclick') {
  const all = readJson(ENROLL_KEY);
  const row = all[String(academyCode)] || null;
  if (!row || !KOREAN_LEVELS[row.level]) return null;
  return {
    learnerId: String(row.learnerId || ''),
    name: String(row.name || '').slice(0, 20),
    nationality: String(row.nationality || '').slice(0, 40),
    level: row.level,
    levelScore: Number(row.levelScore) || 0,
    bySection: row.bySection || row.domains || {},
    domains: row.domains || row.bySection || {},
    weak: Array.isArray(row.weak) ? row.weak : [],
    partA: row.partA || null,
    partB: row.partB || null,
    testAt: row.testAt || null,
    joinedAt: row.joinedAt || null,
    classSlot: KOREAN_LEVELS[row.level].slot,
  };
}

export function saveEnrollment(academyCode, enrollment) {
  const all = readJson(ENROLL_KEY);
  const prev = all[String(academyCode)] || {};
  const level = KOREAN_LEVELS[enrollment.level] ? enrollment.level : 'beginner';
  const next = {
    ...prev,
    learnerId: String(enrollment.learnerId || prev.learnerId || '').slice(0, 32),
    name: String(enrollment.name || prev.name || '').trim().slice(0, 20),
    nationality: String(enrollment.nationality ?? prev.nationality ?? '').trim().slice(0, 40),
    level,
    levelScore: Math.max(0, Math.min(100, Math.round(Number(enrollment.levelScore) || 0))),
    bySection: enrollment.bySection || enrollment.domains || prev.bySection || {},
    domains: enrollment.domains || enrollment.bySection || prev.domains || {},
    weak: Array.isArray(enrollment.weak) ? enrollment.weak : (prev.weak || []),
    partA: enrollment.partA || prev.partA || null,
    partB: enrollment.partB || prev.partB || null,
    testAt: enrollment.testAt || prev.testAt || new Date().toISOString(),
    joinedAt: prev.joinedAt || enrollment.joinedAt || new Date().toISOString(),
    classSlot: KOREAN_LEVELS[level].slot,
  };
  all[String(academyCode)] = next;
  writeJson(ENROLL_KEY, all);
  return loadEnrollment(academyCode);
}

/** 학원에 올리기(서버) — 실패해도 화면은 그대로 */
export async function syncLearnerRemote(payload) {
  try {
    const { base44 } = await import('@/api/base44Client');
    const res = await base44.functions.invoke('korean_saveStudy', payload);
    const data = res?.data ?? res;
    return { ok: !!data?.success, data };
  } catch (error) {
    return { ok: false, error: error?.message || '동기화 실패' };
  }
}

/** 화면 표시용 — 등록 + 학습 기록을 한 번에 */
export function loadKoreanProfile(academyCode = 'koreanclick') {
  const enrollment = loadEnrollment(academyCode);
  const study = loadStudy(academyCode);
  const level = enrollment?.level || null;
  const weekly = weeklyStats(study);
  return {
    enrollment,
    study,
    level,
    levelInfo: level ? KOREAN_LEVELS[level] : null,
    weekly,
    completion: levelCompletion(study, level || 'beginner'),
    score: rankingScore(study, enrollment),
  };
}

/** 반별 단원 목록 (배정 전이면 초급) */
export function unitsForEnrollment(enrollment) {
  return unitsForLevel(enrollment?.level || 'beginner');
}

export { KOREAN_LEVELS, KOREAN_UNITS, unitsForLevel, getKoreanUnit };
