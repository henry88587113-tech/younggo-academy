/**
 * localSession.js — 데모 세션(역할 전환) 관리.
 *
 * Base44 인증 대신, 시드 데이터에 들어 있는 데모 사용자로 로그인 상태를 흉내 낸다.
 * 역할 전환은 DemoRoleSwitcher(우하단 데모 배지)에서 한 번의 클릭으로 이루어진다.
 */
import { getDb } from './demoDb.js';

const SESSION_KEY = 'younggo_academy_demo_role_v1';

export const DEMO_ROLES = [
  {
    key: 'hq',
    label: '본사 슈퍼관리자',
    description: '플레이온 본사 · 전체 학원 운영 관리',
    user_id: 'u_hq_admin',
    home: '/hq/dashboard',
  },
  {
    key: 'owner',
    label: '학원 원장',
    description: '에이스 영어학원 · 원장 대시보드',
    user_id: 'u_owner_ace',
    home: '/academy/dashboard',
  },
  {
    key: 'teacher',
    label: '학원 선생님',
    description: '에이스 영어학원 · 출석/과제 관리',
    user_id: 'u_teacher_ace1',
    home: '/academy/assignments',
  },
  {
    key: 'student',
    label: '학생',
    description: '에이스 영어학원 · 박주은 학생',
    user_id: 'u_student_demo',
    home: '/student/home',
  },
];

const listeners = new Set();
let navigateFn = null;

export function registerNavigator(fn) {
  navigateFn = fn;
}

export function navigate(path) {
  if (navigateFn) navigateFn(path);
  else window.location.assign(path);
}

export function getDemoRoleKey() {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored === 'guest') return 'guest';
    if (DEMO_ROLES.some((r) => r.key === stored)) return stored;
  } catch (e) {
    /* noop */
  }
  return 'hq'; // 데모 기본값: 본사 관리자로 로그인된 상태
}

export function setDemoRoleKey(key) {
  try {
    localStorage.setItem(SESSION_KEY, key);
  } catch (e) {
    /* noop */
  }
  emit();
}

export function getDemoRole() {
  const key = getDemoRoleKey();
  return DEMO_ROLES.find((r) => r.key === key) || null;
}

export function currentUser() {
  const role = getDemoRole();
  if (!role) return null;
  const db = getDb();
  const user = db.User.find((u) => u.id === role.user_id);
  if (!user) return null;
  return {
    ...user,
    full_name: user.full_name,
    is_demo_role: role.key,
    demo_role_label: role.label,
  };
}

export function setUserByEmail(email) {
  const db = getDb();
  const target = db.User.find((u) => (u.email || '').toLowerCase() === String(email || '').toLowerCase());
  if (!target) return null;
  const role = DEMO_ROLES.find((r) => r.user_id === target.id);
  if (role) {
    setDemoRoleKey(role.key);
  } else {
    // 데모 역할 목록에 없는 계정은 본사 관리자 세션으로 대체하지 않고 그대로 표시한다.
    setDemoRoleKey('hq');
  }
  return currentUser();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) {
    try {
      fn(getDemoRoleKey());
    } catch (e) {
      /* noop */
    }
  }
}

export function logoutAndGo(path = '/login') {
  setDemoRoleKey('guest');
  navigate(path);
}
