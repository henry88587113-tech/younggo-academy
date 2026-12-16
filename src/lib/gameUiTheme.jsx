/**
 * gameUiTheme.jsx — 플레이온(PLAYON) 학습게임 UI 테마(A/B/C) 저장·실시간 동기화.
 *
 *  · 기본값은 시안 A (클린 화이트).  (2026-12-16 성헌님: "기본은 전부 A안으로 해줘")
 *  · 원장·본사가 고르면 localStorage 에 즉시 저장하고, 플레이온 전용 Firestore
 *    (`playon-academy`, `_meta/game_ui_theme` 문서)에도 저장한다.
 *  · 학생·게임 화면은 그 문서를 onSnapshot 으로 구독하므로, 관리자가 바꾸면
 *    새로고침 없이 모든 학생의 게임창 테마가 바뀐다.
 *
 *  화면 적용: <html data-game-theme="A|B|C"> → src/game-ui.css 의 토큰이 바뀐다.
 */
import React, { useEffect, useState } from 'react';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '@/api/firebase';

export const THEME_STORAGE_KEY = 'playon_game_ui_theme_v1';
export const THEME_SETTING_COLLECTION = '_meta';
export const THEME_SETTING_ID = 'game_ui_theme';
export const DEFAULT_THEME = 'A';

export const GAME_UI_THEMES = [
  {
    id: 'A',
    name: '시안 A · 클린 화이트',
    short: '클린 화이트',
    desc: '순백 배경 / 모던 교실형 — 학생 개인 폰·태블릿, 학부모 화면에 좋아요 (기본)',
    swatch: ['#F4F7FB', '#FFFFFF', '#12B76A', '#0FA760'],
  },
  {
    id: 'B',
    name: '시안 B · 전자칠판 고가독성',
    short: '전자칠판 고가독성',
    desc: '초대형 글씨 · 2×2 컬러 번호 배지 · 아이보리/소프트블루 — 교실 전자칠판·대형 태블릿',
    swatch: ['#E9F0FA', '#FFFDF6', '#2E6FE0', '#F0A62E'],
  },
  {
    id: 'C',
    name: '시안 C · 프리미엄 네이비',
    short: '프리미엄 네이비',
    desc: '네이비 상단 바 #0C1A38→#1B3468 + 골드 라인 — 상담·B2B 제안·학부모 리포트',
    swatch: ['#0C1A38', '#1B3468', '#C9A227', '#3B4FE0'],
  },
];

export function isValidTheme(id) {
  return GAME_UI_THEMES.some((t) => t.id === id);
}

export function normalizeTheme(id) {
  const key = String(id || '').trim().toUpperCase();
  return isValidTheme(key) ? key : DEFAULT_THEME;
}

export function themeMeta(id) {
  return GAME_UI_THEMES.find((t) => t.id === normalizeTheme(id)) || GAME_UI_THEMES[0];
}

function readLocalTheme() {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && isValidTheme(raw)) return raw;
  } catch (e) {
    /* 저장소를 못 쓰는 브라우저(사생활 모드) — 기본값으로 */
  }
  return DEFAULT_THEME;
}

let currentTheme = readLocalTheme();
let savingFlag = false;
const listeners = new Set();

function applyToDocument(theme) {
  if (typeof document === 'undefined') return;
  try {
    document.documentElement.setAttribute('data-game-theme', theme);
  } catch (e) {
    /* noop */
  }
}

applyToDocument(currentTheme);

function emit() {
  applyToDocument(currentTheme);
  for (const fn of Array.from(listeners)) {
    try { fn(currentTheme); } catch (e) { /* noop */ }
  }
}

export function getGameUiTheme() {
  return currentTheme;
}

export function subscribeGameUiTheme(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** 로컬(localStorage)에만 즉시 반영 — 화면은 바로 바뀐다. */
export function setLocalGameUiTheme(id) {
  const next = normalizeTheme(id);
  currentTheme = next;
  try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch (e) { /* noop */ }
  emit();
  return next;
}

// ── Firestore 실시간 구독 ────────────────────────────────────────────────
function settingRef() {
  if (!FIREBASE_ENABLED) return null;
  const db = getFbDb();
  if (!db) return null;
  return doc(db, THEME_SETTING_COLLECTION, THEME_SETTING_ID);
}

let firestoreUnsub = null;
let firestoreInitPromise = null;

async function pullRemoteTheme() {
  try {
    const ref = settingRef();
    if (!ref) return currentTheme;
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() || {};
      if (isValidTheme(data.theme) && data.theme !== currentTheme) {
        setLocalGameUiTheme(data.theme);
      }
    }
  } catch (e) {
    // 규칙·네트워크 문제 시 로컬값 유지
  }
  return currentTheme;
}

function startFirestoreWatch() {
  if (firestoreUnsub || typeof window === 'undefined') return;
  if (firestoreInitPromise) return;
  firestoreInitPromise = (async () => {
    try {
      const ref = settingRef();
      if (!ref) return;
      // 문서가 없으면 기본값(A)을 만들어 둔다 — 새 학원·새 프로젝트에서도 A로 시작.
      try {
        const snap = await getDoc(ref);
        if (!snap.exists() && !savingFlag) {
          await setDoc(ref, {
            id: THEME_SETTING_ID,
            theme: currentTheme,
            updated_at: new Date().toISOString(),
            updated_by: 'system-default',
          }, { merge: true });
        }
      } catch (e) { /* 쓰기 권한이 없어도 구독은 계속 */ }

      firestoreUnsub = onSnapshot(ref, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() || {};
        if (isValidTheme(data.theme) && data.theme !== currentTheme) {
          setLocalGameUiTheme(data.theme);
        }
      }, () => { /* 권한·네트워크 오류는 조용히 무시 */ });
    } catch (e) {
      /* noop */
    }
  })();
}

/**
 * 관리자 저장 — localStorage + Firestore `_meta/game_ui_theme` 문서.
 * @returns {Promise<{ok:boolean, theme:string, error?:string}>}
 */
export async function saveGameUiTheme(id, updatedBy = 'admin') {
  const next = normalizeTheme(id);
  savingFlag = true;
  setLocalGameUiTheme(next);
  let ok = false;
  let error = '';
  const payload = {
    id: THEME_SETTING_ID,
    theme: next,
    updated_at: new Date().toISOString(),
    updated_by: updatedBy || 'admin',
  };
  try {
    const ref = settingRef();
    if (!ref) throw new Error('Firestore 가 꺼져 있습니다(로컬 모드).');
    await setDoc(ref, payload, { merge: true });
    ok = true;
  } catch (e) {
    // 익명 세션이 막 깨어난 순간일 수 있어 한 번 더 시도한다.
    try {
      await new Promise((r) => setTimeout(r, 900));
      const ref = settingRef();
      if (!ref) throw new Error('Firestore 가 꺼져 있습니다(로컬 모드).');
      await setDoc(ref, payload, { merge: true });
      ok = true;
    } catch (e2) {
      error = e2?.code || e2?.message || String(e2);
    }
  } finally {
    setTimeout(() => { savingFlag = false; }, 500);
  }
  return { ok, theme: next, error };
}

/** 앱 시작 시 한 번 호출. */
export function initGameUiThemeSync() {
  startFirestoreWatch();
  if (typeof window !== 'undefined' && !window.__playonThemeStorageBound) {
    window.__playonThemeStorageBound = true;
    window.addEventListener('storage', (ev) => {
      if (ev.key !== THEME_STORAGE_KEY) return;
      if (ev.newValue && isValidTheme(ev.newValue) && ev.newValue !== currentTheme) {
        currentTheme = ev.newValue;
        emit();
      }
    });
  }
  pullRemoteTheme();
}

// ── React ────────────────────────────────────────────────────────────────
export function useGameUiTheme() {
  const [theme, setTheme] = useState(currentTheme);
  useEffect(() => {
    setTheme(currentTheme);
    return subscribeGameUiTheme(setTheme);
  }, []);
  return theme;
}

const GameUiThemeContext = React.createContext(currentTheme);

export function GameUiThemeProvider({ children }) {
  const [theme, setTheme] = useState(currentTheme);
  useEffect(() => {
    initGameUiThemeSync();
    const off = subscribeGameUiTheme(setTheme);
    return off;
  }, []);
  useEffect(() => {
    applyToDocument(theme);
  }, [theme]);
  return <GameUiThemeContext.Provider value={theme}>{children}</GameUiThemeContext.Provider>;
}

export function useGameUiThemeContext() {
  return React.useContext(GameUiThemeContext);
}

export { pullRemoteTheme };
