/**
 * accountLinking (shared)
 * StudentProfile / TeacherProfile 과 실제 Base44 로그인 User 사이의 연결을
 * 안전한 Backend Function을 통해서만 관리하기 위한 공통 모듈.
 *
 * V1 정책:
 * 1. Profile은 로그인 계정 없이 생성 가능 (user_id: null)
 * 2. 실제 로그인 계정 연결 시 AcademyMember가 생성 또는 재활성화됨
 * 3. 한 User → 한 StudentProfile / 한 TeacherProfile
 * 4. 한 User → 한 학원의 STUDENT membership (다른 학원 STUDENT membership 금지)
 * 5. 역할 카테고리 중복 금지 (ACADEMY_OWNER + STUDENT 등)
 *
 * 003-D 정책 (SUSPENDED 자동 재활성화 차단):
 * - SUSPENDED membership은 Account Linking으로 ACTIVE로 재활성화되지 않는다.
 * - INACTIVE membership은 기존 동작 유지 (ACTIVE로 복구).
 * - SUSPENDED 충돌 시 Profile.user_id 변경 전에 즉시 거부된다.
 *
 * 에러 코드 prefix:
 *   STUDENT-ACCOUNT-003 ~ STUDENT-ACCOUNT-008
 *   TEACHER-ACCOUNT-003 ~ TEACHER-ACCOUNT-008
 *
 * academy_id는 절대로 요청값에서 신뢰하지 않는다.
 * resolveAcademyContext / resolveAcademy 를 통해 membership에서 도출한다.
 */

/**
 * 이메일 정규화: trim + lowercase
 */
export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * 이메일로 Base44 User 조회.
 * 사용자가 없으면 null 반환.
 */
export async function findUserByEmail(svc, email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const users = await svc.entities.User.filter({ email: normalized });
  if (!users || users.length === 0) return null;
  return users[0];
}

/**
 * Profile(profileId)이 현재 academy 소속인지 검증.
 * cross-academy 접근 시 안전한 에러 메시지를 반환한다.
 *
 * profileEntityName: 'StudentProfile' 또는 'TeacherProfile'
 * notFoundCode / crossCode: 에러 코드
 */
export async function assertProfileInAcademy(
  svc,
  profileEntityName,
  profileId,
  academyId,
  notFoundCode,
  crossCode
) {
  if (!profileId) {
    return { error: { success: false, error_code: notFoundCode, error_message: '프로필 ID가 필요합니다.' } };
  }
  let profile;
  try {
    profile = await svc.entities[profileEntityName].get(profileId);
  } catch (e) {
    return { error: { success: false, error_code: notFoundCode, error_message: '프로필을 찾을 수 없습니다.' } };
  }
  if (!profile) {
    return { error: { success: false, error_code: notFoundCode, error_message: '프로필을 찾을 수 없습니다.' } };
  }
  if (profile.academy_id !== academyId) {
    return { error: { success: false, error_code: crossCode, error_message: '다른 학원 데이터에 대한 접근이 거부되었습니다.' } };
  }
  return { profile };
}

/**
 * Profile.user_id 중복 연결 검사.
 * targetUserId와 연결된 동일한 Profile entity가 이미 있는지 확인한다.
 * (V1: 한 User → 한 StudentProfile / 한 TeacherProfile)
 *
 * profileEntityName: 'StudentProfile' 또는 'TeacherProfile'
 * errorCode: 중복 발견 시 에러 코드
 */
export async function checkProfileAlreadyLinked(
  svc,
  profileEntityName,
  targetUserId,
  errorCode
) {
  const existing = await svc.entities[profileEntityName].filter({ user_id: targetUserId });
  if (existing && existing.length > 0) {
    return {
      error: {
        success: false,
        error_code: errorCode,
        error_message: '이미 연결된 프로필이 존재합니다.',
      },
    };
  }
  return { ok: true };
}

/**
 * User의 기존 AcademyMember 전체 조회 (모든 상태).
 */
export async function getUserMemberships(svc, userId) {
  const all = await svc.entities.AcademyMember.filter({ user_id: userId });
  return all || [];
}

/**
 * V1 역할 충돌 검증.
 * targetRole: 'STUDENT' 또는 'TEACHER'
 *
 * 검증 항목:
 * 1. 다른 학원의 동일 역할 ACTIVE membership 존재 → MULTI-ACADEMY-DENIED
 * 2. 다른 역할 카테고리의 ACTIVE membership 존재 → ROLE-CONFLICT
 *
 * 같은 학원 + 같은 역할의 기존 membership은 허용 (재사용 대상).
 * 같은 학원 + 다른 역할의 membership도 ROLE-CONFLICT (역할 카테고리 중복 금지).
 *
 * 에러 코드 prefix를 받아서 동적 에러 코드를 생성한다.
 *
 * 반환: { ok: true } 또는 { error }
 */
export async function validateRoleConflict(
  svc,
  targetUserId,
  academyId,
  targetRole,
  prefix
) {
  const all = await getUserMemberships(svc, targetUserId);
  const active = all.filter((m) => m.status === 'ACTIVE');

  // 1. 다른 학원의 동일 역할 membership 검사
  const sameRoleOtherAcademy = active.find(
    (m) => m.role === targetRole && m.academy_id !== academyId
  );
  if (sameRoleOtherAcademy) {
    const multiCode = targetRole === 'STUDENT' ? 'MULTI-ACADEMY-STUDENT-DENIED' : 'MULTI-ACADEMY-TEACHER-DENIED';
    return {
      error: {
        success: false,
        error_code: prefix + '006',
        error_message: '다른 학원의 ' + targetRole + ' 멤버십이 이미 존재합니다. (' + multiCode + ')',
      },
    };
  }

  // 2. 다른 역할 카테고리의 ACTIVE membership 검사
  //    같은 학원이든 다른 학원이든 역할 카테고리 중복은 금지
  const otherRoleConflict = active.find((m) => m.role !== targetRole);
  if (otherRoleConflict) {
    return {
      error: {
        success: false,
        error_code: prefix + '007',
        error_message: '이미 다른 역할(' + otherRoleConflict.role + ')의 멤버십이 존재합니다. (ROLE-CONFLICT)',
      },
    };
  }

  return { ok: true };
}

/**
 * 같은 학원 + 같은 역할의 기존 membership을 찾는다.
 * ACTIVE이면 재사용, INACTIVE/SUSPENDED이면 복구 대상.
 *
 * 반환: { existing: membership | null }
 */
export async function findExistingMembership(svc, userId, academyId, role) {
  const all = await getUserMemberships(svc, userId);
  return all.find((m) => m.academy_id === academyId && m.role === role) || null;
}

/**
 * AcademyMember 생성 또는 재활성화.
 *
 * - 같은 학원 + 같은 역할의 ACTIVE membership이 있으면 재사용 (idempotent)
 * - SUSPENDED이면 자동 재활성화 금지 → ACCOUNT-LINK-MEMBERSHIP-SUSPENDED (003-D)
 * - INACTIVE이면 ACTIVE로 복구 (현재 동작 유지, 003-D에서 변경 없음)
 * - 없으면 새로 생성
 *
 * 003-D 정책: SUSPENDED는 명시적인 정지 상태다.
 * Account Linking은 계정을 연결하는 기능이지 정지된 계정을 재활성화하는 기능이 아니다.
 *
 * 반환: { membership_id, membership, created } 또는 { error }
 */
export async function ensureMembership(svc, userId, academyId, role) {
  const existing = await findExistingMembership(svc, userId, academyId, role);

  if (existing) {
    if (existing.status === 'ACTIVE') {
      // 이미 ACTIVE → 재사용 (idempotent)
      return { membership_id: existing.id, membership: existing, created: false };
    }
    if (existing.status === 'SUSPENDED') {
      // SUSPENDED → 자동 재활성화 금지 (003-D)
      // membership.status, role, Profile.user_id 모두 변경 없음
      return {
        error: {
          success: false,
          error_code: 'ACCOUNT-LINK-MEMBERSHIP-SUSPENDED',
          error_message: '정지된 계정은 계정 연결로 다시 활성화할 수 없습니다. 학원 관리자에게 문의해 주세요.',
        },
      };
    }
    // INACTIVE → ACTIVE로 복구 (현재 동작 유지, 003-D에서 변경 없음)
    const updated = await svc.entities.AcademyMember.update(existing.id, { status: 'ACTIVE' });
    return { membership_id: updated.id, membership: updated, created: false };
  }

  // 새로 생성
  const created = await svc.entities.AcademyMember.create({
    user_id: userId,
    academy_id: academyId,
    role: role,
    status: 'ACTIVE',
  });
  return { membership_id: created.id, membership: created, created: true };
}

/**
 * Account linking 공통 처리 함수.
 * student_linkAccount / teacher_linkAccount 양쪽에서 사용.
 *
 * 파라미터:
 *   svc: asServiceRole client
 *   academyId: 서버에서 도출한 academy_id (resolveAcademy 결과)
 *   profileId: StudentProfile.id 또는 TeacherProfile.id
 *   profileEmail: 연결할 사용자 이메일
 *   profileEntityName: 'StudentProfile' 또는 'TeacherProfile'
 *   targetRole: 'STUDENT' 또는 'TEACHER'
 *   prefix: 에러 코드 prefix ('STUDENT-ACCOUNT-' 또는 'TEACHER-ACCOUNT-')
 *
 * 반환: { success, data } 또는 { success: false, error_code, error_message }
 */
export async function linkAccountToUser(params) {
  const {
    svc,
    academyId,
    profileId,
    profileEmail,
    profileEntityName,
    targetRole,
    prefix,
  } = params;

  // 1. Profile 소속 검증 (cross-academy 방지)
  const profileCheck = await assertProfileInAcademy(
    svc,
    profileEntityName,
    profileId,
    academyId,
    prefix + '003',
    prefix + '003'
  );
  if (profileCheck.error) return profileCheck.error;
  const profile = profileCheck.profile;

  // 2. 이미 user_id가 연결되어 있는지 확인
  if (profile.user_id) {
    // 이미 연결됨 — idempotent 처리는 호출부에서 user_email 일치 여부로 판단
    return {
      success: false,
      error_code: prefix + '004',
      error_message: '이미 로그인 계정이 연결되어 있습니다. (' + (targetRole === 'STUDENT' ? 'STUDENT-ALREADY-LINKED' : 'TEACHER-ALREADY-LINKED') + ')',
    };
  }

  // 3. 이메일 정규화
  const normalizedEmail = normalizeEmail(profileEmail);
  if (!normalizedEmail) {
    return {
      success: false,
      error_code: prefix + '005',
      error_message: '이메일이 필요합니다.',
    };
  }

  // 4. Base44 User 조회
  const targetUser = await findUserByEmail(svc, normalizedEmail);
  if (!targetUser) {
    return {
      success: false,
      error_code: prefix + '005',
      error_message: '해당 이메일의 가입 사용자를 찾을 수 없습니다. ' + (targetRole === 'STUDENT' ? '학생' : '강사') + '이 먼저 회원가입을 완료해야 합니다.',
    };
  }

  // 5. 역할 충돌 검증 (다른 학원 동일 역할, 다른 역할 카테고리)
  const conflictCheck = await validateRoleConflict(svc, targetUser.id, academyId, targetRole, prefix);
  if (conflictCheck.error) return conflictCheck.error;

  // 6. Profile 중복 연결 검사 (한 User → 한 Profile)
  const dupProfileCheck = await checkProfileAlreadyLinked(
    svc,
    profileEntityName,
    targetUser.id,
    prefix + '008'
  );
  if (dupProfileCheck.error) return dupProfileCheck.error;

  // 7. AcademyMember 생성 또는 재활성화
  //    SUSPENDED 충돌 시 Profile.user_id 변경 전에 즉시 거부 (003-D)
  const membershipResult = await ensureMembership(svc, targetUser.id, academyId, targetRole);
  if (membershipResult.error) return membershipResult.error;

  // 8. Profile 연결
  await svc.entities[profileEntityName].update(profileId, { user_id: targetUser.id });

  // 9. 성공 응답 (순수 JSON primitive만 반환)
  return {
    success: true,
    data: {
      profile_id: profileId,
      user_id: targetUser.id,
      user_email: normalizedEmail,
      membership_id: membershipResult.membership_id,
      academy_id: academyId,
      role: targetRole,
      link_status: 'LINKED',
    },
  };
}