/**
 * ranking (shared)
 * 학원 내부 랭킹 서비스 공통 모듈.
 * academy_id는 항상 membership에서 도출하며, 요청 body의 academy_id는 무시한다.
 * 랭킹은 GameResult 원장 기반으로만 계산한다 (StudentProfile에 rank 저장 안 함, RankingSnapshot 생성 금지).
 *
 * 랭킹 V1 기준:
 *   ranking_score = 선택 기간 내 GameResult.score 합계
 *   동점 1순위: 전체 정확도 DESC
 *   동점 2순위: 총 학습시간 ASC (짧을수록 상위)
 *   동점 3순위: 최근 완료 시각 DESC (최근일수록 상위)
 *   최종 안정 정렬: student_id ASC
 *
 * 에러 코드:
 *   RANKING-001 CLASS-NOT-FOUND / GAME-NOT-FOUND
 *   RANKING-002 CROSS-ACADEMY-CLASS-DENIED
 *   RANKING-003 INVALID-PERIOD
 *   RANKING-004 SERVER-ERROR
 */
import { resolveAcademy, getJsonBody, fail } from './academyPeople.ts';
import { resolveStudentPlayContext } from './studentPlayAuth.ts';

export { resolveAcademy, getJsonBody, fail };

const MAX_GAME_RESULTS = 5000;
const MAX_STUDENTS = 2000;
const MAX_CLASSES = 500;

export function isValidPeriod(period) {
  return ['DAILY', 'WEEKLY', 'MONTHLY', 'ALL_TIME'].includes(period);
}

/**
 * 기간별 cutoff 계산.
 * DAILY: 오늘 00:00:00
 * WEEKLY: 7일 전
 * MONTHLY: 30일 전
 * ALL_TIME: null
 */
export function resolveRankingDateRange(period) {
  const now = Date.now();
  if (period === 'DAILY') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { cutoff: start };
  }
  if (period === 'WEEKLY') {
    return { cutoff: new Date(now - 7 * 86400000) };
  }
  if (period === 'MONTHLY') {
    return { cutoff: new Date(now - 30 * 86400000) };
  }
  return { cutoff: null };
}

export function filterResultsByDate(results, cutoff) {
  if (!cutoff) return results;
  return results.filter((r) => {
    const dt = r.completed_at || r.created_date;
    return dt && new Date(dt) >= cutoff;
  });
}

export function filterResultsByGame(results, game_code) {
  if (!game_code) return results;
  return results.filter((r) => r.game_code === game_code);
}

export function filterResultsByStudentIds(results, studentIds) {
  if (!studentIds || studentIds.size === 0) return [];
  return results.filter((r) => studentIds.has(r.student_id));
}

/**
 * GameResult 리스트를 학생별로 집계하여 랭킹 엔트리 생성.
 */
export function buildRankingEntries(results) {
  const byStudent = {};
  for (const r of results) {
    const sid = r.student_id;
    if (!sid) continue;
    if (!byStudent[sid]) {
      byStudent[sid] = {
        student_id: sid,
        ranking_score: 0,
        total_plays: 0,
        total_questions: 0,
        total_correct: 0,
        total_wrong: 0,
        total_learning_time: 0,
        last_completed_at: null,
      };
    }
    const e = byStudent[sid];
    e.ranking_score += r.score || 0;
    e.total_plays += 1;
    e.total_questions += r.total_questions || 0;
    e.total_correct += r.correct_count || 0;
    e.total_wrong += r.wrong_count || 0;
    e.total_learning_time += r.duration_seconds || 0;
    const dt = r.completed_at || r.created_date;
    if (dt && (!e.last_completed_at || new Date(dt) > new Date(e.last_completed_at))) {
      e.last_completed_at = dt;
    }
  }
  for (const sid of Object.keys(byStudent)) {
    const e = byStudent[sid];
    e.overall_accuracy = e.total_questions > 0
      ? Math.round((e.total_correct / e.total_questions) * 10000) / 100
      : 0;
  }
  return Object.values(byStudent);
}

/**
 * 랭킹 정렬:
 * 1. ranking_score DESC
 * 2. overall_accuracy DESC
 * 3. total_learning_time ASC
 * 4. last_completed_at DESC
 * 5. student_id ASC (안정 정렬)
 */
export function sortRankingEntries(entries) {
  return entries.sort((a, b) => {
    if (b.ranking_score !== a.ranking_score) return b.ranking_score - a.ranking_score;
    if (b.overall_accuracy !== a.overall_accuracy) return b.overall_accuracy - a.overall_accuracy;
    if (a.total_learning_time !== b.total_learning_time) return a.total_learning_time - b.total_learning_time;
    const aTime = a.last_completed_at ? new Date(a.last_completed_at).getTime() : 0;
    const bTime = b.last_completed_at ? new Date(b.last_completed_at).getTime() : 0;
    if (bTime !== aTime) return bTime - aTime;
    return a.student_id < b.student_id ? -1 : a.student_id > b.student_id ? 1 : 0;
  });
}

/**
 * 정렬된 엔트리에 1부터 시작하는 순위 부여.
 */
export function assignRanks(sortedEntries) {
  return sortedEntries.map((e, i) => ({ ...e, rank: i + 1 }));
}

export async function fetchAcademyGameResults(svc, academy_id) {
  return await svc.entities.GameResult.filter(
    { academy_id },
    '-created_date',
    MAX_GAME_RESULTS
  );
}

export async function buildStudentMap(svc, academy_id) {
  const students = await svc.entities.StudentProfile.filter(
    { academy_id },
    null,
    MAX_STUDENTS
  );
  const map = {};
  for (const s of students) {
    map[s.id] = {
      student_name: s.student_name,
      student_number: s.student_number,
      nickname: s.nickname,
      class_id: s.class_id || null,
      status: s.status,
      level: s.level,
    };
  }
  return map;
}

export async function buildClassMap(svc, academy_id) {
  const classes = await svc.entities.AcademyClass.filter(
    { academy_id },
    null,
    MAX_CLASSES
  );
  const map = {};
  for (const c of classes) {
    map[c.id] = {
      class_name: c.class_name,
      class_code: c.class_code,
    };
  }
  return map;
}

export async function validateClassInAcademy(svc, class_id, academy_id) {
  if (!class_id) {
    return { error: fail('RANKING-001', '반 ID가 필요합니다.') };
  }
  let cls;
  try {
    cls = await svc.entities.AcademyClass.get(class_id);
  } catch (e) {
    return { error: fail('RANKING-001', '반을 찾을 수 없습니다.') };
  }
  if (!cls) {
    return { error: fail('RANKING-001', '반을 찾을 수 없습니다.') };
  }
  if (cls.academy_id !== academy_id) {
    return { error: fail('RANKING-002', '다른 학원 반에 대한 접근이 거부되었습니다.') };
  }
  return { cls };
}

/**
 * Student Portal 랭킹 컨텍스트 해석.
 * student_id, academy_id, class_id 모두 서버에서 결정한다.
 */
export async function resolveStudentRankingContext(base44) {
  const result = await resolveStudentPlayContext(base44);
  if (result.error_code) {
    return {
      error: {
        success: false,
        error_code: result.error_code,
        error_message: result.error_message,
      },
    };
  }
  const { profile, academy } = result;
  return {
    student_id: profile.id,
    academy_id: academy.id,
    class_id: profile.class_id || null,
    svc: base44.asServiceRole,
  };
}

export function paginate(items, limit, offset) {
  return items.slice(offset, offset + limit);
}