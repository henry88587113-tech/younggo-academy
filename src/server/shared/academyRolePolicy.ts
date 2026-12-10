/**
 * academyRolePolicy (shared)
 * 관리자 역할 연결 정책. 학생/강사 계정을 관리자 계정으로 자동 덮어쓰지 않는다.
 *
 * 책임 분리:
 *   - accountLinking.ts: STUDENT / TEACHER 로그인 계정 연결 (student_linkAccount, teacher_linkAccount)
 *   - academyRolePolicy.ts: 관리자 역할 연결 정책 (academy_linkAdmin 전용)
 *
 * V2 정책 (003-C 전역 역할 충돌 검사):
 *   - 전역 STUDENT / TEACHER membership → ACADEMY_ADMIN/OWNER 연결 거부 (ADMIN-LINK-GLOBAL-ROLE-CONFLICT)
 *   - 전역 StudentProfile / TeacherProfile user_id 연결 → 관리자 연결 거부 (ADMIN-LINK-GLOBAL-ROLE-CONFLICT)
 *   - ACADEMY_OWNER → ACADEMY_ADMIN downgrade 금지
 *   - ACADEMY_ADMIN 중복 → idempotent (ALREADY_LINKED)
 */

/**
 * 관리자 역할 여부 (ACADEMY_OWNER, ACADEMY_ADMIN)
 */
export function isAdminRole(role) {
  return role === 'ACADEMY_OWNER' || role === 'ACADEMY_ADMIN';
}

/**
 * 학습 역할 여부 (STUDENT, TEACHER)
 */
export function isLearningRole(role) {
  return role === 'STUDENT' || role === 'TEACHER';
}

/**
 * 관리자 연결 역할 충돌 검증 (전역).
 * targetUser가 어느 학원에서든 학생/강사 역할을 가지고 있는지 확인한다.
 *
 * 검증 항목 (전역 - 모든 학원):
 * 1. 전역 STUDENT / TEACHER membership → ADMIN-LINK-GLOBAL-ROLE-CONFLICT
 * 2. 전역 StudentProfile.user_id 연결 → ADMIN-LINK-GLOBAL-ROLE-CONFLICT
 * 3. 전역 TeacherProfile.user_id 연결 → ADMIN-LINK-GLOBAL-ROLE-CONFLICT
 *
 * 정책:
 * - ACTIVE / INACTIVE / SUSPENDED 학습 membership 모두 충돌로 간주 (안전 우선)
 * - 기존 003-B 정책(같은 학원 STUDENT/TEACHER 거부)은 전역 검사로 자동 커버
 *
 * 데이터 변경 없음: 읽기 전용 검증.
 *
 * 반환: { ok: true } 또는 { error: { success, error_code, error_message } }
 */
export async function validateAdminLinkRole(svc, targetUserId, academyId) {
  // 1. 전역 AcademyMember 충돌 검사 (모든 학원)
  //    학생/강사 membership (ACTIVE/INACTIVE/SUSPENDED 모두) → 관리자 연결 거부
  const memberships = await svc.entities.AcademyMember.filter({ user_id: targetUserId });
  const learningMemberships = (memberships || []).filter((m) => isLearningRole(m.role));
  if (learningMemberships.length > 0) {
    return {
      error: {
        success: false,
        error_code: 'ADMIN-LINK-GLOBAL-ROLE-CONFLICT',
        error_message: '학생 또는 강사로 연결된 계정은 관리자 계정으로 사용할 수 없습니다. 별도의 관리자 계정을 사용해 주세요.',
      },
    };
  }

  // 2. 전역 StudentProfile 충돌 검사 (모든 학원)
  const studentProfiles = await svc.entities.StudentProfile.filter({ user_id: targetUserId });
  if (studentProfiles && studentProfiles.length > 0) {
    return {
      error: {
        success: false,
        error_code: 'ADMIN-LINK-GLOBAL-ROLE-CONFLICT',
        error_message: '학생 프로필이 연결된 계정은 관리자 계정으로 사용할 수 없습니다. 별도의 관리자 계정을 사용해 주세요.',
      },
    };
  }

  // 3. 전역 TeacherProfile 충돌 검사 (모든 학원)
  const teacherProfiles = await svc.entities.TeacherProfile.filter({ user_id: targetUserId });
  if (teacherProfiles && teacherProfiles.length > 0) {
    return {
      error: {
        success: false,
        error_code: 'ADMIN-LINK-GLOBAL-ROLE-CONFLICT',
        error_message: '강사 프로필이 연결된 계정은 관리자 계정으로 사용할 수 없습니다. 별도의 관리자 계정을 사용해 주세요.',
      },
    };
  }

  return { ok: true };
}