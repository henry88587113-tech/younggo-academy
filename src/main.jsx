import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App.jsx';
import '@/index.css';
import { initDataStore } from '@/api/firestoreDb.js';

/**
 * 부팅 순서
 *  1) Firebase(Firestore + 익명 세션) 연결, 필요하면 시드 1회 주입
 *  2) 세션에 필요한 컬렉션(User·Academy·AcademyMember)을 읽어 메모리 미러 구성
 *  3) 그 다음에 React 앱을 그린다 → 첫 화면부터 실서버 데이터가 보인다.
 * 연결에 실패하면 자동으로 localStorage 데모 모드로 내려앉는다.
 */
async function boot() {
  const root = ReactDOM.createRoot(document.getElementById('root'));
  try {
    await initDataStore();
  } catch (error) {
    console.warn('[PLAYON] 데이터 저장소 초기화 실패 — 로컬 모드로 시작합니다.', error);
  }
  root.render(<App />);
}

boot();
