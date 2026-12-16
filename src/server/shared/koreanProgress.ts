/**
 * koreanProgress (shared) — 코리언클릭 국제교육원 왕초보 6단계 학습 이력
 *
 * 저장 모양 (KoreanProgress 컬렉션, 한 학생 × 한 단계당 문서 1개)
 *   { id: `${student_id}_${stage_id}`, academy_id, student_id, stage_id,
 *     known_ids:[], review_ids:[], game_best, game_plays, last_at,
 *     created_date, updated_date }
 *
 * 규칙
 *  · student_id · academy_id 는 로그인 세션(멤버십·학생 프로필)에서만 도출한다 (body 무시).
 *  · 카드 id·단계 id 는 교재에 있는 것만 받는다.
 *  · 검증·집계 규칙은 lib/koreanProgressStore.js 한 곳에 있다 (qa-gate 와 같은 코드로 검사).
 */
export {
  KOREAN_STAGE_IDS, sanitizeIds, buildProgressPatch, progressView, summarizeStudent,
} from '../../lib/koreanProgressStore.js';
