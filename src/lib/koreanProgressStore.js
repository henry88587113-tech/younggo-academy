/**
 * koreanProgressStore.js — 왕초보 한국어 6단계 이력의 '저장 전 검증'과 '집계' (순수 함수)
 *
 * 서버 함수(korean_saveProgress · korean_listAcademyProgress)와 배포 전 검사(qa-gate)가 함께 쓴다.
 * 외부 의존이 없어 node 에서 그대로 import 할 수 있다.
 *
 * 규칙
 *  · 카드 id·단계 id 는 교재(src/data/koreanCourse.js)에 있는 것만 받는다.
 *  · 점수는 0~100 정수, 도전 횟수는 0 이상으로 자른다.
 *  · '통과(known)' 카드는 '더 외우기(review)' 에서 뺀다.
 */
import { KOREAN_STAGES, getKoreanStage } from '../data/koreanCourse.js';

export const KOREAN_STAGE_IDS = KOREAN_STAGES.map((s) => s.id);

function clampInt(value, min, max) {
  const n = Math.round(Number(value) || 0);
  return Math.min(max, Math.max(min, n));
}

/** 교재에 있는 카드 id 만 남긴다 */
export function sanitizeIds(stage, ids) {
  const allowed = new Set((stage?.items || []).map((i) => i.id));
  const out = [];
  for (const raw of Array.isArray(ids) ? ids : []) {
    const id = String(raw || '');
    if (allowed.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** 요청 본문 → 저장할 문서 값 (검증 실패 시 { error }) */
export function buildProgressPatch(stage_id, body) {
  const stage = getKoreanStage(String(stage_id || ''));
  if (!stage) {
    return { error: { success: false, error_code: 'KOREAN-001', error_message: '알 수 없는 단계입니다.' } };
  }
  const known = sanitizeIds(stage, body?.known_ids);
  return {
    stage_id: stage.id,
    known_ids: known,
    review_ids: sanitizeIds(stage, body?.review_ids).filter((id) => !known.includes(id)),
    game_best: clampInt(body?.game_best, 0, 100),
    game_plays: clampInt(body?.game_plays, 0, 999),
  };
}

/** 저장 줄 하나를 화면용으로 정리 */
export function progressView(row) {
  return {
    stage_id: row.stage_id,
    known_ids: Array.isArray(row.known_ids) ? row.known_ids : [],
    review_ids: Array.isArray(row.review_ids) ? row.review_ids : [],
    game_best: Number(row.game_best) || 0,
    game_plays: Number(row.game_plays) || 0,
    last_at: row.last_at || row.updated_date || null,
  };
}

/** 학생 한 명의 단계별 통과 수 · 전체 외운 비율 */
export function summarizeStudent(rows) {
  const byStage = {};
  for (const stage of KOREAN_STAGES) byStage[stage.id] = 0;
  for (const row of rows || []) {
    if (byStage[row.stage_id] !== undefined) {
      byStage[row.stage_id] = Array.isArray(row.known_ids) ? row.known_ids.length : 0;
    }
  }
  const known = Object.values(byStage).reduce((sum, n) => sum + n, 0);
  const total = KOREAN_STAGES.reduce((sum, s) => sum + s.items.length, 0);
  return {
    known,
    total,
    percent: total ? Math.round((known / total) * 100) : 0,
    by_stage: byStage,
  };
}
