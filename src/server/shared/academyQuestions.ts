/**
 * academyQuestions (shared)
 * Question Bank / GameCatalog / AcademyGameConfig 백엔드 함수 공용 헬퍼.
 * academy_id 는 항상 membership 에서 도출하며, 요청 body/URL 의 academy_id 는 무시한다.
 *
 * owner_type 공식 값: GLOBAL / ACADEMY / TEST
 *   - GLOBAL  : 본사 공통 문제, academy_id=null, HQ만 쓰기 가능, 학원은 READ only
 *   - ACADEMY : 학원 소유 문제, academy_id 필수, 해당 학원만 쓰기 가능
 *   - TEST    : 테스트 전용, 운영 게임에서 자동 사용하지 않는다
 */
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy } from './academyPeople.ts';
import { resolveHQContext } from './hqAuth.ts';

export { resolveAcademy, getJsonBody, fail, assertOwnAcademy };

/**
 * resolveHQ (호환 wrapper)
 * HQ 권한 판정은 base44/shared/hqAuth.ts의 resolveHQContext로 위임한다.
 * 기존 Backend Function들이 { svc, user } 반환값을 사용하므로 동일한 시그니처를 유지한다.
 * 추가로 role, auth_source를 포함한다 (기존 코드에 영향 없음).
 *
 * 반환: { svc, user, role, auth_source } 또는 { error: { success, error_code, error_message } }
 */
export async function resolveHQ(base44) {
  const ctx = await resolveHQContext(base44);
  if (ctx.error) return ctx;
  return {
    svc: ctx.svc,
    user: ctx.user,
    role: ctx.role,
    auth_source: ctx.auth_source,
  };
}

/**
 * Question 쓰기 권한 검증 (학원 사용자용).
 * - GLOBAL / TEST : 읽기 전용 (QUESTION-004 GLOBAL-QUESTION-READ-ONLY)
 * - 다른 학원 소속  : 거부 (QUESTION-003 CROSS-ACADEMY-QUESTION-DENIED)
 * - 소유 학원      : 허용
 */
export async function assertQuestionWritable(svc, id, academy_id) {
  let record;
  try {
    record = await svc.entities.Question.get(id);
  } catch (e) {
    return { error: fail('QUESTION-001', '문제를 찾을 수 없습니다.') };
  }
  if (!record) {
    return { error: fail('QUESTION-001', '문제를 찾을 수 없습니다.') };
  }
  if (record.owner_type === 'GLOBAL') {
    return {
      error: fail('QUESTION-004', 'GLOBAL 문제는 읽기 전용입니다. (GLOBAL-QUESTION-READ-ONLY)'),
    };
  }
  if (record.owner_type === 'TEST') {
    return {
      error: fail('QUESTION-004', 'TEST 문제는 운영에서 수정할 수 없습니다. (GLOBAL-QUESTION-READ-ONLY)'),
    };
  }
  if (record.academy_id !== academy_id) {
    return {
      error: fail('QUESTION-003', '다른 학원 문제에 대한 접근이 거부되었습니다. (CROSS-ACADEMY-QUESTION-DENIED)'),
    };
  }
  return { record };
}

/**
 * 학원용 문제 조회: GLOBAL + 자기 학원 ACADEMY 만 반환.
 * TEST 문제는 제외.
 * status 필터가 없으면 모든 status 를 반환한다(관리 화면용).
 * 게임 실행 측에서 status='ACTIVE' 를 명시적으로 전달한다.
 */
export async function listQuestionsForAcademy(svc, academy_id, filters = {}, page = 1, page_size = 100) {
  const baseGlobal = { owner_type: 'GLOBAL' };
  const baseAc = { owner_type: 'ACADEMY', academy_id };
  if (filters.game_code) {
    baseGlobal.game_code = filters.game_code;
    baseAc.game_code = filters.game_code;
  }
  if (filters.status) {
    baseGlobal.status = filters.status;
    baseAc.status = filters.status;
  }
  if (filters.category) {
    baseGlobal.category = filters.category;
    baseAc.category = filters.category;
  }
  if (filters.level) {
    baseGlobal.level = filters.level;
    baseAc.level = filters.level;
  }
  if (filters.level_tag) {
    baseGlobal.level_tag = filters.level_tag;
    baseAc.level_tag = filters.level_tag;
  }
  const limit = Math.min(page * page_size, 500);
  const [hq, ac] = await Promise.all([
    svc.entities.Question.filter(baseGlobal, '-created_date', limit),
    svc.entities.Question.filter(baseAc, '-created_date', limit),
  ]);
  const all = [...hq, ...ac];
  const start = (page - 1) * page_size;
  return {
    questions: all.slice(start, start + page_size),
    total: all.length,
    page,
    page_size,
  };
}

/**
 * HQ용 전체 문제 조회: GLOBAL + ACADEMY + TEST 모두 조회.
 * 필터: owner_type, academy_id, game_code, question_type, status, category, search.
 */
export async function listAllQuestionsForHQ(svc, filters = {}, page = 1, page_size = 50) {
  const query = {};
  if (filters.owner_type) query.owner_type = filters.owner_type;
  if (filters.academy_id) query.academy_id = filters.academy_id;
  if (filters.game_code) query.game_code = filters.game_code;
  if (filters.question_type) query.question_type = filters.question_type;
  if (filters.status) query.status = filters.status;
  if (filters.category) query.category = filters.category;
  if (filters.level_tag) query.level_tag = filters.level_tag;
  let questions = await svc.entities.Question.filter(query, '-created_date');
  if (filters.search) {
    const s = String(filters.search).toLowerCase();
    questions = questions.filter(
      (q) =>
        (q.question_text || '').toLowerCase().includes(s) ||
        (q.answer || '').toLowerCase().includes(s)
    );
  }
  const start = (page - 1) * page_size;
  return {
    questions: questions.slice(start, start + page_size),
    total: questions.length,
    page,
    page_size,
  };
}