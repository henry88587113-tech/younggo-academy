import { base44 } from '@/api/base44Client';

/**
 * 로그인 후 역할별 리다이렉트 대상을 결정한다.
 * AcademyMember.role 을 기준으로 영고 비즈니스 역할을 판단하며,
 * Base44 user.role === 'admin' 은 HQ 호환 fallback 으로만 사용한다.
 *
 * 우선순위 (단일 카테고리인 경우만 자동 이동):
 *   HQ_SUPER_ADMIN / HQ_ADMIN        → /hq/dashboard
 *   ACADEMY_OWNER / AADEMY_ADMIN    → /academy/dashboard
 *   STUDENT                          → /student/home
 *   TEACHER                          → 별도 포털 없음 (오류 처리)
 *
 * 역할 카테고리가 2개 이상이면 자동 이동하지 않고 오류를 반환한다.
 */

const HQ_ROLES = ['HQ_SUPER_ADMIN', 'HQ_ADMIN'];
const ACADEMY_ROLES = ['ACADEMY_OWNER', 'ACADEMY_ADMIN'];
const STUDENT_ROLES = ['STUDENT'];
const TEACHER_ROLES = ['TEACHER'];

function categorize(memberships) {
  const roles = memberships.map((m) => m.role);
  const categories = new Set();
  for (const r of roles) {
    if (HQ_ROLES.includes(r)) categories.add('HQ');
    else if (ACADEMY_ROLES.includes(r)) categories.add('ACADEMY');
    else if (STUDENT_ROLES.includes(r)) categories.add('STUDENT');
    else if (TEACHER_ROLES.includes(r)) categories.add('TEACHER');
  }
  return categories;
}

export async function resolveLoginDestination() {
  try {
    const res = await base44.functions.invoke('auth_getMyRole', {});
    const data = res.data || res;

    if (!data || !data.success) {
      return {
        destination: null,
        error: data?.error_message || '역할 확인에 실패했습니다.',
      };
    }

    const { memberships, base44_role } = data.data;
    const categories = categorize(memberships || []);

    // 단일 카테고리 → 해당 페이지로 이동
    if (categories.size === 1) {
      const cat = [...categories][0];
      if (cat === 'HQ') return { destination: '/hq/dashboard', error: null };
      if (cat === 'ACADEMY') return { destination: '/academy/dashboard', error: null };
      if (cat === 'STUDENT') return { destination: '/student/home', error: null };
      if (cat === 'TEACHER')
        return { destination: '/academy/assignments', error: null };
    }

    // 다중 카테고리 → 자동 이동 금지
    if (categories.size > 1) {
      return {
        destination: null,
        error: '여러 역할이 할당되어 있습니다. 관리자에게 문의하세요.',
      };
    }

    // 멤버십 없음 → HQ 호환 fallback
    if (base44_role === 'admin') {
      return { destination: '/hq/dashboard', error: null };
    }

    // 역할 전혀 없음
    return {
      destination: null,
      error: '할당된 역할이 없습니다. 관리자에게 문의하세요.',
    };
  } catch (e) {
    return {
      destination: null,
      error: e.message || '역할 확인 중 오류가 발생했습니다.',
    };
  }
}