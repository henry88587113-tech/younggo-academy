/**
 * escapeRanking.js — 방탈출 전용 랭킹('🔑 방탈랭킹') 집계 공통 규칙
 *
 * 일반 게임 누적 랭킹(GameResult.score 합산)과 섞지 않는다.
 * 방탈출 완주 기록(EscapeRecord)만 코스별로 모아 학생별로
 *   · 최단 탈출 시간(빠른 순)  best_ms
 *   · 최고 점수               best_score
 *   · 탈출 횟수               escape_count
 * 를 계산한다.
 *
 * 서버 함수(escape_saveRecord · ranking_getEscapeLeaderboard · ranking_getEscapeMyRank)와
 * 화면(AcademyRanking · StudentRanking), qa-gate 가 모두 이 파일의 규칙 하나를 쓴다.
 */
import { ESCAPE_COURSES } from './escapeMaze.js';

export const ESCAPE_RECORD_COURSES = ESCAPE_COURSES.map((c) => c.id);
export const ESCAPE_RECORD_MODES = ['solo', 'duel', 'class'];
export const ESCAPE_COURSE_ALL = 'ALL';
export const ESCAPE_RECORD_MIN_MS = 500;
export const ESCAPE_RECORD_MAX_MS = 6 * 60 * 60 * 1000;

/** 유효한 방탈출 코스(초등·중등·고등·수능)인가 */
export function isEscapeCourse(value) {
  return ESCAPE_RECORD_COURSES.includes(String(value || ''));
}

/** 코스 필터 값 정리 — 'ALL' 또는 유효한 코스 id. 잘못된 값이면 null */
export function normalizeEscapeCourseFilter(value) {
  const v = String(value || ESCAPE_COURSE_ALL);
  if (!v || v === ESCAPE_COURSE_ALL) return ESCAPE_COURSE_ALL;
  return isEscapeCourse(v) ? v : null;
}

/** 화면에 보여 줄 코스 이름 */
export function escapeCourseTitle(course) {
  if (!course || course === ESCAPE_COURSE_ALL) return '전체 코스';
  return `${course} 코스`;
}

/**
 * 방탈출 완주 기록 입력 검증 (서버 저장 전 · qa-gate 공용)
 * 클라이언트가 보낸 값은 형식만 검사하고, student_id / academy_id 는 서버가 로그인에서 결정한다.
 */
export function validateEscapeRecordInput(input) {
  const src = input && typeof input === 'object' ? input : {};
  const course = String(src.course || '');
  if (!isEscapeCourse(course)) {
    return { ok: false, error_code: 'ESCAPE-RANK-001', error_message: '유효하지 않은 방탈출 코스입니다.' };
  }
  const escapeMs = Number(src.escape_ms);
  if (!Number.isFinite(escapeMs) || escapeMs < ESCAPE_RECORD_MIN_MS || escapeMs > ESCAPE_RECORD_MAX_MS) {
    return { ok: false, error_code: 'ESCAPE-RANK-002', error_message: '탈출 시간이 올바르지 않습니다.' };
  }
  const score = Number(src.score);
  if (!Number.isFinite(score) || score < 0 || score > 100000) {
    return { ok: false, error_code: 'ESCAPE-RANK-002', error_message: '점수가 올바르지 않습니다.' };
  }
  const doors = Number(src.doors);
  const correct = Number(src.correct);
  const wrong = Number(src.wrong);
  if ([doors, correct, wrong].some((n) => !Number.isFinite(n) || n < 0 || n > 500)) {
    return { ok: false, error_code: 'ESCAPE-RANK-002', error_message: '문·문제 수가 올바르지 않습니다.' };
  }
  const mode = ESCAPE_RECORD_MODES.includes(src.mode) ? src.mode : 'solo';
  const runId = String(src.run_id || '').trim().slice(0, 80);
  return {
    ok: true,
    value: {
      course,
      escape_ms: Math.round(escapeMs),
      score: Math.round(score),
      doors: Math.round(doors),
      correct: Math.round(correct),
      wrong: Math.round(wrong),
      mode,
      run_id: runId,
    },
  };
}

function timeOf(value) {
  if (!value) return 0;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : 0;
}

/**
 * 방탈출 완주 기록 → 학생별 방탈랭킹 엔트리(정렬 + 순위 포함)
 *  - 최단 탈출 시간: 그 학생의 완주 중 가장 빠른 escape_ms
 *  - 최고 점수: 완주 판 중 가장 높은 score
 *  - 탈출 횟수: 완주 기록 수
 * 정렬: 최단 탈출 시간 빠른 순 → 최고 점수 높은 순 → 탈출 횟수 많은 순 → 최근 완주 → student_id
 */
export function buildEscapeRanking(records, { course = ESCAPE_COURSE_ALL } = {}) {
  const filterCourse = normalizeEscapeCourseFilter(course);
  const byStudent = {};
  for (const r of (records || [])) {
    if (!r || !r.student_id) continue;
    if (filterCourse !== ESCAPE_COURSE_ALL && r.course !== filterCourse) continue;
    const ms = Number(r.escape_ms);
    if (!isEscapeCourse(r.course) || !Number.isFinite(ms) || ms <= 0) continue;
    const sid = String(r.student_id);
    if (!byStudent[sid]) {
      byStudent[sid] = {
        student_id: sid,
        best_ms: ms,
        best_score: Number(r.score) || 0,
        escape_count: 0,
        last_completed_at: null,
      };
    }
    const e = byStudent[sid];
    e.escape_count += 1;
    if (ms < e.best_ms) e.best_ms = ms;
    if ((Number(r.score) || 0) > e.best_score) e.best_score = Number(r.score) || 0;
    const at = r.completed_at || r.created_date || null;
    if (at && timeOf(at) > timeOf(e.last_completed_at)) e.last_completed_at = at;
  }
  const sorted = Object.values(byStudent).sort((a, b) => {
    if (a.best_ms !== b.best_ms) return a.best_ms - b.best_ms;
    if (b.best_score !== a.best_score) return b.best_score - a.best_score;
    if (b.escape_count !== a.escape_count) return b.escape_count - a.escape_count;
    const at = timeOf(a.last_completed_at);
    const bt = timeOf(b.last_completed_at);
    if (bt !== at) return bt - at;
    return a.student_id < b.student_id ? -1 : a.student_id > b.student_id ? 1 : 0;
  });
  return sorted.map((e, i) => ({ ...e, rank: i + 1 }));
}
