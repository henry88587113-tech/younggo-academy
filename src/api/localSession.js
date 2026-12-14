/**
 * localSession.js — 데모 세션(역할 전환) 관리.
 *
 * Base44 인증 대신, 시드 데이터에 들어 있는 데모 사용자로 로그인 상태를 흉내 낸다.
 * 역할 전환은 DemoRoleSwitcher(우하단 데모 배지)에서 한 번의 클릭으로 이루어진다.
 */
import { getDb } from './demoDb.js';
import { getRealUser, onRealUserChange } from './sessionBridge.js';

// v2 — 저장 키를 올려, 예전 버전이 브라우저에 남겨 둔 데모 역할(본사·원장·학생)도 초기화한다.
// (첫 방문·기존 방문 모두 로그아웃(guest) 상태로 시작하고, 역할은 우하단 데모 배지에서 직접 고른다.)
const SESSION_KEY = 'younggo_academy_demo_role_v2';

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

// 실제 Firebase 로그인 사용자가 생기면 데모 역할보다 우선한다.
onRealUserChange(() => emit());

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
    if (listDemoRoles().some((r) => r.key === stored)) return stored;
  } catch (e) {
    /* noop */
  }
  // 기본값은 로그아웃(guest). 본사·원장·학생 화면은 본사 관리자 접속 번호(PIN)로만 열린다.
  return 'guest';
}

/**
 * listDemoRoles()
 * 고정 데모 역할 4종 + 가맹 승인으로 새로 만들어진 학원의 원장 계정.
 * 가맹 승인 → 원장님 콘솔 링크(#/academy/dashboard?academy=CODE)를 열면
 * 그 학원 원장 역할로 전환되어 실제 화면을 확인할 수 있다.
 */
export function listDemoRoles() {
  const roles = [...DEMO_ROLES];
  try {
    const db = getDb();
    const members = (db.AcademyMember || []).filter(
      (m) => m.role === 'ACADEMY_OWNER' && m.status === 'ACTIVE'
    );
    for (const m of members) {
      if (roles.some((r) => r.user_id === m.user_id)) continue;
      const user = (db.User || []).find((u) => u.id === m.user_id);
      const academy = (db.Academy || []).find((a) => a.id === m.academy_id);
      if (!user || !academy) continue;
      roles.push({
        key: `owner:${user.id}`,
        label: `원장 · ${academy.academy_name}`,
        description: `${academy.academy_code} · 원장 콘솔`,
        user_id: user.id,
        home: '/academy/dashboard',
        academy_code: academy.academy_code,
      });
    }
  } catch (e) {
    /* 데모 저장소를 읽지 못하면 기본 역할만 쓴다 */
  }
  return roles;
}

/** 학원 코드로 그 학원 원장 데모 역할을 찾는다. (가맹 승인 직후 콘솔 링크용) */
export function findDemoOwnerRoleByAcademyCode(academyCode) {
  const code = String(academyCode || '').toLowerCase();
  if (!code) return null;
  return (
    listDemoRoles().find(
      (r) => r.academy_code && String(r.academy_code).toLowerCase() === code
    ) || null
  );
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
  if (getRealUser()) return null; // 실제 로그인 중에는 데모 역할 없음
  const key = getDemoRoleKey();
  return listDemoRoles().find((r) => r.key === key) || null;
}

export function currentUser() {
  const real = getRealUser();
  if (real) {
    return {
      ...real,
      full_name: real.full_name || real.email,
      is_real_session: true,
      is_demo_role: null,
      demo_role_label: '실제 로그인',
    };
  }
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
  const role = listDemoRoles().find((r) => r.user_id === target.id);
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
