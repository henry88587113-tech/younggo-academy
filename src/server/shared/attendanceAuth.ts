/**
 * attendanceAuth (shared)
 * Attendance / Assignment 도메인 전용 인증/권한 resolver.
 *
 * 절대 원칙:
 *   - academyAuth.ts를 수정하지 않는다. (TEACHER 추가 금지)
 *   - academyAuth.ts의 resolveAcademyContext를 재사용하되, TEACHER 경로는
 *     이 모듈에서 독립적으로 처리한다.
 *   - request body의 academy_id / class_id / student_id를 신뢰하지 않는다.
 *   - academy_id는 서버 인증 관계(AcademyMember)에서만 도출한다.
 *
 * 관리 역할:
 *   - ACADEMY_OWNER  → 자기 학원 전체 Attendance 권한
 *   - ACADEMY_ADMIN  → 자기 학원 전체 Attendance 권한
 *   - TEACHER        → 담당 반(allowedClassIds)만 Attendance 권한
 *   - STUDENT        → manager 권한 없음 (조회는 별도 StudentPlayContext 사용)
 *   - HQ role        → 이 context에 자동 허용하지 않는다 (향후 별도 설계)
 *
 * 반환:
 *   - 에러: { error_code, error_message }
 *   - 정상 (OWNER/ADMIN): { user, membership, academy, actorRole, teacherProfile: null, allowedClassIds: null }
 *   - 정상 (TEACHER): { user, membership, academy, actorRole, teacherProfile, allowedClassIds }
 *
 * 에러 코드 prefix: ATTENDANCE-AUTH-0xx
 */

import { resolveAcademyContext } from './academyAuth.ts';

const ERROR_PREFIX = 'ATTENDANCE-AUTH';

/**
 * resolveAttendanceManagerContext
 * Attendance / Assignment 관리 권한을 서버 단에서 결정한다.
 *
 * 처리 순서:
 *   1. 인증 확인 (base44.auth.me)
 *   2. AcademyMember 조회 → ACTIVE membership 필터링
 *   3. ACADEMY_OWNER / ACADEMY_ADMIN 우선 처리 (resolveAcademyContext 재사용)
 *   4. TEACHER 처리 (독립 경로: TeacherProfile → AcademyClass.teacher_id)
 *   5. STUDENT / 기타 → manager 권한 없음
 */
export async function resolveAttendanceManagerContext(base44) {
  // 1. 인증 확인
  const user = await base44.auth.me();
  if (!user) {
    return { error_code: ERROR_PREFIX + '-001', error_message: '인증되지 않은 사용자입니다.' };
  }

  const svc = base44.asServiceRole;

  // 2. AcademyMember 조회
  const all = await svc.entities.AcademyMember.filter({ user_id: user.id });
  if (!all || all.length === 0) {
    return {
      error_code: ERROR_PREFIX + '-002',
      error_message: '소속 학원 정보가 없습니다.',
    };
  }

  const active = all.filter((m) => m.status === 'ACTIVE');
  if (active.length === 0) {
    return {
      error_code: ERROR_PREFIX + '-003',
      error_message: '활성 상태인 학원 멤버십이 없습니다. (MEMBERSHIP-INACTIVE)',
    };
  }

  // 3. ACADEMY_OWNER / ACADEMY_ADMIN 우선 처리
  //    resolveAcademyContext를 재사용하여 안전한 tenant resolution 수행.
  //    단, resolveAcademyContext는 TEACHER를 거부하므로 TEACHER 경로는 별도 처리.
  const adminMemberships = active.filter(
    (m) => m.role === 'ACADEMY_OWNER' || m.role === 'ACADEMY_ADMIN'
  );

  if (adminMemberships.length > 0) {
    // 다중 학원 admin membership 안전성 검사
    if (adminMemberships.length > 1) {
      const academyIds = new Set(adminMemberships.map((m) => m.academy_id));
      if (academyIds.size > 1) {
        return {
          error_code: ERROR_PREFIX + '-004',
          error_message: '여러 학원 관리자 멤버십이 존재합니다. (MULTIPLE-ACADEMY-MEMBERSHIP)',
        };
      }
    }

    // resolveAcademyContext 재사용 (academy 상태 검증 포함)
    const ctx = await resolveAcademyContext(base44);
    if (ctx.error_code) {
      return { error_code: ctx.error_code, error_message: ctx.error_message };
    }

    return {
      user: ctx.user,
      membership: ctx.membership,
      academy: ctx.academy,
      actorRole: ctx.role,
      teacherProfile: null,
      allowedClassIds: null, // null = 전체 academy scope
    };
  }

  // 4. TEACHER 처리 (독립 경로)
  const teacherMemberships = active.filter((m) => m.role === 'TEACHER');
  if (teacherMemberships.length === 0) {
    // STUDENT 또는 기타 role → manager 권한 없음
    return {
      error_code: ERROR_PREFIX + '-005',
      error_message: '출석 관리 권한이 필요합니다. (ROLE-NOT-ALLOWED)',
    };
  }

  // 다중 학원 TEACHER membership 안전성 검사
  if (teacherMemberships.length > 1) {
    const academyIds = new Set(teacherMemberships.map((m) => m.academy_id));
    if (academyIds.size > 1) {
      return {
        error_code: ERROR_PREFIX + '-006',
        error_message: '여러 학원 강사 멤버십이 존재합니다. (MULTIPLE-ACADEMY-MEMBERSHIP)',
      };
    }
  }

  const membership = teacherMemberships[0];
  const academyId = membership.academy_id;

  // 4a. Academy 존재 및 상태 확인
  let academy = null;
  try {
    academy = await svc.entities.Academy.get(academyId);
  } catch (e) {
    academy = null;
  }
  if (!academy) {
    return {
      error_code: ERROR_PREFIX + '-007',
      error_message: '학원 정보를 찾을 수 없습니다. (ACADEMY-NOT-FOUND)',
    };
  }
  if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
    return {
      error_code: ERROR_PREFIX + '-008',
      error_message: '해당 학원은 접근이 제한된 상태입니다. (ACADEMY-SUSPENDED)',
    };
  }

  // 4b. TeacherProfile 조회 (같은 academy_id + user_id)
  const profiles = await svc.entities.TeacherProfile.filter({
    user_id: user.id,
    academy_id: academyId,
  });
  if (!profiles || profiles.length === 0) {
    return {
      error_code: ERROR_PREFIX + '-009',
      error_message: '강사 프로필이 없습니다. (TEACHER-PROFILE-NOT-FOUND)',
    };
  }
  if (profiles.length > 1) {
    return {
      error_code: ERROR_PREFIX + '-010',
      error_message: '강사 프로필이 여러 개 존재합니다. (MULTIPLE-TEACHER-PROFILES)',
    };
  }

  const teacherProfile = profiles[0];

  // 4c. TeacherProfile 상태 확인
  if (teacherProfile.status !== 'ACTIVE') {
    return {
      error_code: ERROR_PREFIX + '-011',
      error_message: '강사 프로필이 활성 상태가 아닙니다. (TEACHER-PROFILE-INACTIVE)',
    };
  }

  // 4d. TeacherProfile academy_id 일치 확인 (이중 검증)
  if (teacherProfile.academy_id !== academyId) {
    return {
      error_code: ERROR_PREFIX + '-012',
      error_message: '강사 프로필의 학원 정보가 일치하지 않습니다. (ACADEMY-MISMATCH)',
    };
  }

  // 4e. 담당 반(allowedClassIds) 조회
  //     AcademyClass.teacher_id = teacherProfile.id 인 같은 academy의 반 목록
  const classes = await svc.entities.AcademyClass.filter({
    academy_id: academyId,
    teacher_id: teacherProfile.id,
  });

  // 담당 반이 없는 경우: Attendance 관리 권한 없음
  if (!classes || classes.length === 0) {
    return {
      error_code: ERROR_PREFIX + '-013',
      error_message: '담당 반이 없습니다. 출석 관리 권한이 없습니다. (NO-ASSIGNED-CLASSES)',
    };
  }

  // Cross-Academy 방지: academy_id 필터 결과이므로 다른 학원 반은 포함되지 않음
  const allowedClassIds = classes.map((c) => c.id);

  return {
    user,
    membership,
    academy,
    actorRole: 'TEACHER',
    teacherProfile,
    allowedClassIds,
  };
}

/**
 * canManageAttendanceClass
 * 주어진 classId에 대한 Attendance 관리 권한 여부를 판정하는 pure helper.
 *
 * 정책:
 *   - OWNER/ADMIN (allowedClassIds === null) → 전체 academy scope → true
 *   - TEACHER → allowedClassIds에 포함된 classId만 true
 *
 * 반환: boolean
 */
export function canManageAttendanceClass(context, classId) {
  if (!context || !classId) return false;
  if (context.allowedClassIds === null) return true; // OWNER/ADMIN
  return context.allowedClassIds.includes(classId);
}