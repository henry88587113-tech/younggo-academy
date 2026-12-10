/**
 * academyAuth (shared)
 * Academy Portal 접근 컨텍스트를 서버 단에서 결정한다.
 * academy_id는 반드시 AcademyMember(membership)에서 도출한다.
 * URL / localStorage / 요청 body 의 academy_id 는 신뢰하지 않는다.
 *
 * 반환:
 *   - 에러: { error_code, error_message }
 *   - 정상: { user, membership, academy, role }
 */

export async function resolveAcademyContext(base44) {
  const user = await base44.auth.me();
  if (!user) {
    return { error_code: 'ACADEMY-AUTH-001', error_message: '인증되지 않은 사용자입니다.' };
  }

  const svc = base44.asServiceRole;
  const all = await svc.entities.AcademyMember.filter({ user_id: user.id });

  if (!all || all.length === 0) {
    return {
      error_code: 'ACADEMY-AUTH-002',
      error_message: '소속 학원 정보가 없습니다. 본사 또는 서비스 관리자에게 문의하세요.',
    };
  }

  const active = all.filter((m) => m.status === 'ACTIVE');
  if (active.length === 0) {
    return {
      error_code: 'ACADEMY-AUTH-004',
      error_message: '학원 멤버십이 활성 상태가 아닙니다. (MEMBERSHIP-INACTIVE)',
    };
  }

  // Academy admin context: only ACADEMY_OWNER/ACADEMY_ADMIN memberships qualify.
  // STUDENT/TEACHER memberships are ignored so an admin who also holds a non-admin
  // role in the same academy can still access the Academy Portal.
  const adminMemberships = active.filter(
    (m) => m.role === 'ACADEMY_OWNER' || m.role === 'ACADEMY_ADMIN'
  );
  if (adminMemberships.length === 0) {
    return {
      error_code: 'ACADEMY-AUTH-003',
      error_message: '학원 관리자 권한이 필요합니다. (ROLE-NOT-ALLOWED)',
    };
  }
  if (adminMemberships.length > 1) {
    const academyIds = new Set(adminMemberships.map((m) => m.academy_id));
    if (academyIds.size > 1) {
      return {
        error_code: 'ACADEMY-AUTH-007',
        error_message: '여러 학원 멤버십이 존재합니다. (MULTIPLE-ACADEMY-MEMBERSHIP)',
      };
    }
  }

  const membership = adminMemberships[0];
  const role = membership.role;

  let academy = null;
  try {
    academy = await svc.entities.Academy.get(membership.academy_id);
  } catch (e) {
    academy = null;
  }
  if (!academy) {
    return {
      error_code: 'ACADEMY-AUTH-005',
      error_message: '학원 정보를 찾을 수 없습니다. (ACADEMY-NOT-FOUND)',
    };
  }

  if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
    return {
      error_code: 'ACADEMY-AUTH-006',
      error_message: '해당 학원은 접근이 제한된 상태입니다. (ACADEMY-SUSPENDED)',
    };
  }

  return { user, membership, academy, role };
}