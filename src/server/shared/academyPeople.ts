/**
 * academyPeople (shared)
 * Student/Teacher/Class 백엔드 함수 공용 헬퍼.
 * academy_id 는 항상 membership 에서 도출하며, 요청 body/URL 의 academy_id 는 무시한다.
 */
import { resolveAcademyContext } from './academyAuth.ts';

export async function resolveAcademy(base44) {
  const result = await resolveAcademyContext(base44);
  if (result.error_code) {
    return {
      error: {
        success: false,
        error_code: result.error_code,
        error_message: result.error_message,
      },
    };
  }
  return { academy_id: result.membership.academy_id, svc: base44.asServiceRole };
}

export async function getJsonBody(req) {
  try {
    return await req.json();
  } catch (e) {
    return {};
  }
}

export function fail(error_code, error_message) {
  return { success: false, error_code, error_message };
}

/**
 * 레코드가 현재 academy_id 에 속하는지 검증.
 * - notFoundCode: 레코드가 없을 때
 * - crossCode: 다른 학원 소속일 때
 */
export async function assertOwnAcademy(
  svc,
  entityName,
  id,
  academy_id,
  notFoundCode,
  crossCode
) {
  let record;
  try {
    record = await svc.entities[entityName].get(id);
  } catch (e) {
    return { error: fail(notFoundCode, '레코드를 찾을 수 없습니다.') };
  }
  if (!record) {
    return { error: fail(notFoundCode, '레코드를 찾을 수 없습니다.') };
  }
  if (record.academy_id !== academy_id) {
    return {
      error: fail(
        crossCode,
        '다른 학원 데이터에 대한 접근이 거부되었습니다. (' + crossCode + ')'
      ),
    };
  }
  return { record };
}

/**
 * class_id 가 현재 academy 소속인지 검증 (학생 배정/수정용).
 */
export async function assertClassInAcademy(svc, class_id, academy_id) {
  if (!class_id) return { ok: true, class_id: null };
  let cls;
  try {
    cls = await svc.entities.AcademyClass.get(class_id);
  } catch (e) {
    cls = null;
  }
  if (!cls || cls.academy_id !== academy_id) {
    return {
      error: fail(
        'CLASS-003',
        '다른 학원 반에 대한 접근이 거부되었습니다. (CROSS-ACADEMY-CLASS-DENIED)'
      ),
    };
  }
  return { ok: true, class_id, cls };
}

/**
 * teacher_id 가 현재 academy 소속인지 검증 (반 담당강사 배정용).
 */
export async function assertTeacherInAcademy(svc, teacher_id, academy_id) {
  if (!teacher_id) return { ok: true, teacher_id: null };
  let teacher;
  try {
    teacher = await svc.entities.TeacherProfile.get(teacher_id);
  } catch (e) {
    teacher = null;
  }
  if (!teacher || teacher.academy_id !== academy_id) {
    return {
      error: fail(
        'TEACHER-003',
        '다른 학원 강사에 대한 접근이 거부되었습니다. (CROSS-ACADEMY-TEACHER-DENIED)'
      ),
    };
  }
  return { ok: true, teacher_id, teacher };
}