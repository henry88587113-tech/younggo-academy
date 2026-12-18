/**
 * escapeRank (shared)
 * 방탈출 전용 랭킹('🔑 방탈랭킹') 서버 공통 모듈.
 *
 * 일반 게임 누적 랭킹(GameResult)과는 완전히 분리된 EscapeRecord 컬렉션만 읽는다.
 * academy_id / student_id 는 항상 로그인(원장·학생)에서 도출한다.
 *  - 학원 랭킹: resolveAcademy → ranking_getEscapeLeaderboard
 *  - 학생 랭킹: resolveStudentRankingContext → ranking_getEscapeMyRank
 *  - 완주 저장: resolveStudentPlayContext → escape_saveRecord
 */
import {
  ESCAPE_COURSE_ALL,
  normalizeEscapeCourseFilter,
  buildEscapeRanking,
} from '../../lib/escapeRanking.js';

export const MAX_ESCAPE_RECORDS = 20000;
export const MAX_ESCAPE_STUDENTS = 2000;
export const MAX_ESCAPE_CLASSES = 500;

export { ESCAPE_COURSE_ALL, normalizeEscapeCourseFilter, buildEscapeRanking };

export async function fetchAcademyEscapeRecords(svc, academy_id) {
  return await svc.entities.EscapeRecord.filter({ academy_id }, '-created_date', MAX_ESCAPE_RECORDS);
}

/**
 * 랭킹 엔트리에 학생 이름·번호·반 이름을 붙인다.
 * selfStudentId 를 넘기면 학생 화면용 is_me 를 함께 넣는다.
 */
export function attachEscapeStudentInfo(ranked, { studentMap, classMap, selfStudentId = null }) {
  return (ranked || []).map((e) => {
    const s = studentMap[e.student_id] || {};
    const row = {
      rank: e.rank,
      student_id: e.student_id,
      student_name: s.student_name || '-',
      student_number: s.student_number || '-',
      nickname: s.nickname || null,
      class_id: s.class_id || null,
      class_name: s.class_id ? (classMap[s.class_id]?.class_name || '-') : '-',
      level: s.level || null,
      best_ms: e.best_ms,
      best_score: e.best_score,
      escape_count: e.escape_count,
      last_completed_at: e.last_completed_at,
    };
    if (selfStudentId !== null) row.is_me = e.student_id === selfStudentId;
    return row;
  });
}
