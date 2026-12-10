/**
 * sessionBridge.js — 실제 Firebase 로그인 사용자와 데모 세션 사이의 다리.
 *
 * localSession(데모 역할)과 firestoreDb(Firebase Auth)가 서로를 직접 import 하면
 * 순환 참조가 생기므로, 아주 작은 상태 저장소를 하나 두고 양쪽이 이것만 본다.
 */
let realUser = null;
let endRealAuth = null; // Firebase 로그아웃 처리기 (firestoreDb 가 등록)
const listeners = new Set();

export function getRealUser() {
  return realUser;
}

export function setRealUser(user) {
  realUser = user || null;
  for (const fn of listeners) {
    try {
      fn(realUser);
    } catch (e) {
      /* noop */
    }
  }
}

export function onRealUserChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function registerRealSignOut(handler) {
  endRealAuth = handler;
}

/** 데모 역할 전환·로그아웃처럼 '실제 로그인'을 끝내야 하는 순간에 호출한다. */
export async function endRealSession() {
  setRealUser(null);
  if (endRealAuth) {
    try {
      await endRealAuth();
    } catch (e) {
      /* noop */
    }
  }
}
