/**
 * learningAnalytics (shared)
 * 학원 학습통계 집계 공통 모듈.
 * academy_id는 항상 membership에서 도출하며, 요청 body의 academy_id는 무시한다.
 * 통계는 GameResult 원장 기반으로만 계산한다 (StudentProfile에 집계값 저장 안 함).
 *
 * 에러 코드:
 *   ANALYTICS-001 CLASS-NOT-FOUND
 *   ANALYTICS-002 CROSS-ACADEMY-CLASS-DENIED
 *   ANALYTICS-003 SERVER-ERROR
 *   ANALYTICS-004 GAME-RESULT-RANGE-OVERFLOW (분할 불가능 구간에서 5000건 한도 도달)
 */
import { resolveAcademy, getJsonBody, fail } from './academyPeople.ts';

export { resolveAcademy, getJsonBody, fail };

const MAX_GAME_RESULTS = 5000;
const MIN_RANGE_MS = 1000;
const MAX_STUDENTS = 2000;
const MAX_CLASSES = 500;

/**
 * 기간 필터 해석.
 * @returns { days: number|null, cutoff: Date|null }
 */
export function resolveDateRange(date_filter) {
  if (date_filter === '7d') {
    return { days: 7, cutoff: new Date(Date.now() - 7 * 86400000) };
  }
  if (date_filter === '30d') {
    return { days: 30, cutoff: new Date(Date.now() - 30 * 86400000) };
  }
  if (date_filter === '90d') {
    return { days: 90, cutoff: new Date(Date.now() - 90 * 86400000) };
  }
  return { days: null, cutoff: null };
}

/**
 * GameResult 리스트를 기간으로 필터링.
 */
export function filterByDate(results, cutoff) {
  if (!cutoff) return results;
  return results.filter((r) => {
    const dt = r.completed_at || r.created_date;
    return dt && new Date(dt) >= cutoff;
  });
}

/**
 * GameResult 리스트를 game_code로 필터링.
 */
export function filterByGame(results, game_code) {
  if (!game_code) return results;
  return results.filter((r) => r.game_code === game_code);
}

/**
 * GameResult 리스트 집계.
 * accuracy = total_correct / total_questions * 100 (세션 평균 아님)
 */
export function aggregateGameResults(results) {
  const total_plays = results.length;
  const total_questions = results.reduce((s, r) => s + (r.total_questions || 0), 0);
  const total_correct = results.reduce((s, r) => s + (r.correct_count || 0), 0);
  const total_wrong = results.reduce((s, r) => s + (r.wrong_count || 0), 0);
  const overall_accuracy = total_questions > 0
    ? Math.round((total_correct / total_questions) * 10000) / 100
    : 0;
  const total_learning_time = results.reduce((s, r) => s + (r.duration_seconds || 0), 0);
  return { total_plays, total_questions, total_correct, total_wrong, overall_accuracy, total_learning_time };
}

/**
 * 학원의 GameResult를 기간 range partition으로 안전하게 수집 후 게임 필터링.
 * date_filter(ALL|7d|30d)를 query의 created_date range에 직접 적용한다.
 * 각 구간이 5000건(SDK 한도)에 도달하면 절반으로 분할하여 재귀 조회하고,
 * id 기준 Set으로 중복을 방지한다.
 * 분할 불가능한 최소 단위(MIN_RANGE_MS)에서도 5000건에 도달하면 error를 발생시킨다
 * (silent truncation 금지).
 */
async function fetchGameResultsInRange(svc, academy_id, start, end, seenIds, accumulator) {
  const results = await svc.entities.GameResult.filter(
    { academy_id, created_date: { $gte: start.toISOString(), $lt: end.toISOString() } },
    '-created_date',
    MAX_GAME_RESULTS
  );

  if (results.length < MAX_GAME_RESULTS) {
    for (const r of results) {
      if (!seenIds.has(r.id)) {
        seenIds.add(r.id);
        accumulator.push(r);
      }
    }
    return;
  }

  const rangeMs = end.getTime() - start.getTime();
  if (rangeMs <= MIN_RANGE_MS) {
    throw new Error(
      `ANALYTICS-004: GameResult 구간(${start.toISOString()} ~ ${end.toISOString()})이 ` +
      `분할 불가능한 최소 단위에서도 5000건 한도에 도달했습니다. 관리자에게 문의하세요.`
    );
  }

  const mid = new Date(start.getTime() + Math.floor(rangeMs / 2));
  await fetchGameResultsInRange(svc, academy_id, start, mid, seenIds, accumulator);
  await fetchGameResultsInRange(svc, academy_id, mid, end, seenIds, accumulator);
}

export async function fetchAcademyGameResults(svc, academy_id, { date_filter, game_code } = {}) {
  const { cutoff } = resolveDateRange(date_filter);
  const end = new Date();
  const start = cutoff || new Date(0);

  const seenIds = new Set();
  const accumulator = [];
  await fetchGameResultsInRange(svc, academy_id, start, end, seenIds, accumulator);

  return filterByGame(accumulator, game_code);
}

/**
 * 학원의 모든 StudentProfile을 맵으로 구성.
 */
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

/**
 * 학원의 모든 AcademyClass를 맵으로 구성.
 */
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
      teacher_id: c.teacher_id || null,
      status: c.status,
    };
  }
  return map;
}

/**
 * 학원의 모든 TeacherProfile을 맵으로 구성.
 */
export async function buildTeacherMap(svc, academy_id) {
  const teachers = await svc.entities.TeacherProfile.filter(
    { academy_id },
    null,
    MAX_CLASSES
  );
  const map = {};
  for (const t of teachers) {
    map[t.id] = { teacher_name: t.teacher_name, teacher_code: t.teacher_code };
  }
  return map;
}

/**
 * game_code 배열로 GameCatalog 맵 구성.
 */
export async function buildGameCatalogMap(svc, gameCodes) {
  const map = {};
  for (const gc of gameCodes) {
    try {
      const games = await svc.entities.GameCatalog.filter({ game_code: gc });
      if (games.length > 0) map[gc] = games[0].game_name;
    } catch (e) {
      /* ignore */
    }
  }
  return map;
}

/**
 * class_id가 현재 academy 소속인지 검증.
 */
export async function validateClassInAcademy(svc, class_id, academy_id) {
  if (!class_id) {
    return { error: fail('ANALYTICS-001', '반 ID가 필요합니다.') };
  }
  let cls;
  try {
    cls = await svc.entities.AcademyClass.get(class_id);
  } catch (e) {
    return { error: fail('ANALYTICS-001', '반을 찾을 수 없습니다.') };
  }
  if (!cls) {
    return { error: fail('ANALYTICS-001', '반을 찾을 수 없습니다.') };
  }
  if (cls.academy_id !== academy_id) {
    return { error: fail('ANALYTICS-002', '다른 학원 반에 대한 접근이 거부되었습니다.') };
  }
  return { cls };
}

/**
 * GameResult 리스트를 날짜별(YYYY-MM-DD)로 그룹화.
 */
export function groupByDate(results) {
  const byDate = {};
  for (const r of results) {
    const dt = r.completed_at || r.created_date;
    if (!dt) continue;
    const d = new Date(dt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!byDate[key]) {
      byDate[key] = [];
    }
    byDate[key].push(r);
  }
  return byDate;
}

/**
 * 학생별 집계.
 * @returns { student_id: { total_plays, total_questions, total_correct, total_wrong, overall_accuracy, total_learning_time, last_learning_date } }
 */
export function aggregateByStudent(results) {
  const byStudent = {};
  for (const r of results) {
    const sid = r.student_id;
    if (!sid) continue;
    if (!byStudent[sid]) {
      byStudent[sid] = {
        total_plays: 0,
        total_questions: 0,
        total_correct: 0,
        total_wrong: 0,
        total_learning_time: 0,
        last_learning_date: null,
      };
    }
    const agg = byStudent[sid];
    agg.total_plays += 1;
    agg.total_questions += r.total_questions || 0;
    agg.total_correct += r.correct_count || 0;
    agg.total_wrong += r.wrong_count || 0;
    agg.total_learning_time += r.duration_seconds || 0;
    const dt = r.completed_at || r.created_date;
    if (dt && (!agg.last_learning_date || new Date(dt) > new Date(agg.last_learning_date))) {
      agg.last_learning_date = dt;
    }
  }
  for (const sid of Object.keys(byStudent)) {
    const agg = byStudent[sid];
    agg.overall_accuracy = agg.total_questions > 0
      ? Math.round((agg.total_correct / agg.total_questions) * 10000) / 100
      : 0;
  }
  return byStudent;
}