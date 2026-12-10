/**
 * studentPlayAuth (shared)
 * Student Portal 플레이 컨텍스트를 서버 단에서 결정한다.
 * student_id, academy_id 모두 서버에서 결정하며 URL / localStorage / body 값을 신뢰하지 않는다.
 *
 * 관계: Authenticated User → AcademyMember(role=STUDENT) → StudentProfile.user_id → student_id → academy_id
 *
 * 반환:
 *   - 에러: { error_code, error_message }
 *   - 정상: { user, membership, profile, academy, classInfo }
 *
 * V1 정책:
 * - ACTIVE STUDENT membership이 2개 이상이면 STUDENT-PLAY-009 (MULTIPLE-STUDENT-MEMBERSHIPS) 반환
 * - StudentProfile 조회 시 membership.academy_id와 함께 필터링하여 academy_id 관계 명확화
 */

export async function resolveStudentPlayContext(base44) {
  // 1. 인증 확인
  const user = await base44.auth.me();
  if (!user) {
    return { error_code: 'STUDENT-PLAY-001', error_message: '인증되지 않은 사용자입니다.' };
  }

  const svc = base44.asServiceRole;

  // 2. AcademyMember 조회
  const allMemberships = await svc.entities.AcademyMember.filter({ user_id: user.id });
  if (!allMemberships || allMemberships.length === 0) {
    return { error_code: 'STUDENT-PLAY-002', error_message: '소속 학원 정보가 없습니다.' };
  }

  // 3. role = STUDENT 확인
  const studentMemberships = allMemberships.filter((m) => m.role === 'STUDENT');
  if (studentMemberships.length === 0) {
    return { error_code: 'STUDENT-PLAY-003', error_message: '학생 권한이 아닙니다.' };
  }

  // 4. ACTIVE 확인 (membership)
  const activeMemberships = studentMemberships.filter((m) => m.status === 'ACTIVE');
  if (activeMemberships.length === 0) {
    return { error_code: 'STUDENT-PLAY-006', error_message: '학생 멤버십이 활성 상태가 아닙니다.' };
  }

  // V1: ACTIVE STUDENT membership이 2개 이상이면 명시적으로 오류 반환
  // (첫 번째 membership을 임의 선택하지 않음)
  if (activeMemberships.length > 1) {
    return { error_code: 'STUDENT-PLAY-009', error_message: '학생 멤버십이 여러 개 존재합니다. (MULTIPLE-STUDENT-MEMBERSHIPS)' };
  }

  const membership = activeMemberships[0];

  // 5. StudentProfile 조회 (membership.academy_id와 함께 필터링)
  const profiles = await svc.entities.StudentProfile.filter({
    user_id: user.id,
    academy_id: membership.academy_id,
  });
  if (!profiles || profiles.length === 0) {
    return { error_code: 'STUDENT-PLAY-004', error_message: '학생 프로필이 없습니다.' };
  }
  if (profiles.length > 1) {
    return { error_code: 'STUDENT-PLAY-008', error_message: '학생 프로필이 여러 개 존재합니다.' };
  }

  const profile = profiles[0];

  // 6. StudentProfile 상태 확인
  if (profile.status !== 'ACTIVE') {
    return { error_code: 'STUDENT-PLAY-006', error_message: '학생 프로필이 활성 상태가 아닙니다.' };
  }

  // 7. StudentProfile academy_id 일치 확인 (이중 검증 — filter로 이미 일치하지만 명시적 확인)
  if (profile.academy_id !== membership.academy_id) {
    return { error_code: 'STUDENT-PLAY-005', error_message: '학원 정보가 일치하지 않습니다.' };
  }

  // 8. Academy 상태 확인
  let academy = null;
  try {
    academy = await svc.entities.Academy.get(membership.academy_id);
  } catch (e) {
    academy = null;
  }
  if (!academy) {
    return { error_code: 'STUDENT-PLAY-007', error_message: '학원 정보를 찾을 수 없습니다.' };
  }
  if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
    return { error_code: 'STUDENT-PLAY-007', error_message: '해당 학원은 접근이 제한된 상태입니다.' };
  }

  // 9. 반(Class) 정보 조회
  let classInfo = null;
  if (profile.class_id) {
    try {
      classInfo = await svc.entities.AcademyClass.get(profile.class_id);
    } catch (e) {
      classInfo = null;
    }
  }

  return { user, membership, profile, academy, classInfo };
}