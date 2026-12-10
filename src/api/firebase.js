/**
 * firebase.js — 플레이온(PLAYON) 전용 Firebase 프로젝트 연결 정보.
 *
 * 프로젝트: playon-academy (Spark 무료 플랜 · asia-northeast3 서울)
 *   - Cloud Firestore (Standard, Native)
 *   - Authentication: 이메일/비밀번호 · Google · 익명(공개 페이지 자동 세션)
 *
 * Firebase Web 설정값은 공개되어도 되는 식별자다.
 * (보안은 Firestore 보안 규칙과 Authentication 이 담당한다 — firestore.rules 참고)
 *
 * 배틀링고(battlelingo) 프로젝트와는 완전히 분리된 별도 프로젝트다.
 */
import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ',
  authDomain: 'playon-academy.firebaseapp.com',
  projectId: 'playon-academy',
  storageBucket: 'playon-academy.firebasestorage.app',
  messagingSenderId: '380699138761',
  appId: '1:380699138761:web:09850d04335521b1648b18',
};

/** 설정을 비우면 자동으로 예전 localStorage 데모 모드로 돌아간다. */
export const FIREBASE_ENABLED = Boolean(firebaseConfig.projectId && firebaseConfig.apiKey);

let appInstance = null;

export function getFbApp() {
  if (!FIREBASE_ENABLED) return null;
  if (!appInstance) {
    appInstance = getApps()[0] || initializeApp(firebaseConfig);
  }
  return appInstance;
}

export function getFbAuth() {
  const app = getFbApp();
  return app ? getAuth(app) : null;
}

export function getFbDb() {
  const app = getFbApp();
  return app ? getFirestore(app) : null;
}
