import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App.jsx';
import '@/index.css';
import '@/game-ui.css';
import '@/lib/installux.js';
import { initDataStore } from '@/api/firestoreDb.js';
import { captureSalesRef } from '@/lib/salesLeads.js';
import { BugErrorBoundary, installBugButton, installErrorCollector } from '@/lib/errorReporter.js';
import { installAppInstallCounter } from '@/lib/appInstallCounter.js';
import { installSiteVisitCounter } from '@/lib/siteVisitCounter.js';
import { installLiveActivity } from '@/lib/liveActivityTracker.js';
import { installAiHelp } from '@/lib/aiHelpWidget.js';
import { initGameUiThemeSync } from '@/lib/gameUiTheme.jsx';
import { AI_HELP_SITE } from '@/lib/aiHelpSite.js';
// 🎵 무료 배경음악(Web Audio 합성 · ₩0) — 모든 게임 공통 · 첫 제스처에서 시작 · TTS/MP3/효과음 덕킹 · 마이크 음소거
import { initBgm } from '@/lib/bgmEngine.js';

initBgm({ storageKey: 'playon_bgm_v1', defaultMood: 'bright' });

/**
 * 부팅 순서
 *  1) 첫 화면에 바로 보이는 로딩 표시(스플래시)를 먼저 그린다 (네트워크 지연 대비)
 *  2) Firebase(Firestore + 익명 세션) 연결, 필요하면 시드 1회 주입
 *  3) 세션에 필요한 컬렉션(User·Academy·AcademyMember)을 읽어 메모리 미러 구성
 *  4) 그 다음에 React 앱을 그린다 → 첫 화면부터 실서버 데이터가 보인다.
 * 연결에 실패하거나 8초를 넘기면 자동으로 localStorage 데모 모드로 내려앉는다.
 */
// 실시간 오류 자동 수집 + 🐛 버그 신고 버튼 (관제탑 bmn-monitor 연동)
installErrorCollector({ site: 'playon' });
if (typeof document !== 'undefined') {
  if (document.body) installBugButton({ site: 'playon' });
  else document.addEventListener('DOMContentLoaded', () => installBugButton({ site: 'playon' }));
}

// 📲 앱 설치(다운로드) 카운터 — 홈 화면 앱으로 열렸거나 방금 설치했을 때 1기기 1회 기록(관제탑 숫자)
installAppInstallCounter({ site: 'playon' });

// 📊 방문자 카운터 — 1기기 1일 1회 (관제탑 「5대 사이트 방문자 · 가입자 현황」)
installSiteVisitCounter({ site: 'playon' });

// 👥 비로그인 포함 실제 사람 실시간 활동 — 관제탑 「실제 사람 실시간 활동」 (QA·로봇 자동 제외 · 개인정보 0)
installLiveActivity({
  site: 'playon',
  playRoutes: [
    /^\/academy\/games\/play\/[^/]+/,
    /^\/student\/games\/[^/]+/,
    /^\/student\/escape\/?$/,
    /^\/escape\/?$/,
    /^\/battle\/s\/[^/]+/,
    /^\/a\/[^/]+\/korean-games\/?$/,
    /^\/student\/korean-games\/?$/,
  ],
  completeRoutes: [/\/result(\/|$)/i],
});

// 💬 AI 안내 도우미 — 내장 FAQ(즉시) + 무료 LLM(0원) 폴백 (우하단 🐛 버튼 위에 뜬다)
if (typeof document !== 'undefined') {
  if (document.body) installAiHelp(AI_HELP_SITE);
  else document.addEventListener('DOMContentLoaded', () => installAiHelp(AI_HELP_SITE));
}

const rootEl = document.getElementById('root');

function showSplash() {
  if (!rootEl) return;
  rootEl.innerHTML = `
    <div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#ffffff;font-family:'Pretendard','Apple SD Gothic Neo',system-ui,sans-serif;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
        <div style="font-size:26px;font-weight:800;letter-spacing:-0.02em;color:#0f172a;">PLAYON<span style="color:#2563EB;">.</span></div>
        <div style="font-size:12.5px;color:#64748b;letter-spacing:0.02em;">게임으로 배우는 학원 플랫폼</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;color:#94a3b8;font-size:12px;">
        <span style="width:14px;height:14px;border:2px solid #cbd5e1;border-top-color:#2563EB;border-radius:50%;display:inline-block;animation:playon-spin 0.8s linear infinite;"></span>
        실서버에 연결하는 중…
      </div>
      <style>@keyframes playon-spin{to{transform:rotate(360deg)}}</style>
    </div>
  `;
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* 새 배포 직후 예전 화면이 남아 있으면, 예전 파일 이름의 조각(chunk)을 찾다가 404 가 난다.
   그때 한 번만 새로고침해 새 배포를 받아 온다(같은 꾬리 방지를 위해 30초 안에는 반복하지 않는다). */
try {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    const key = 'playon_preload_reload_at';
    let last = 0;
    try { last = Number(sessionStorage.getItem(key) || 0); } catch (e) { last = 0; }
    if (Date.now() - last < 30000) return;
    try { sessionStorage.setItem(key, String(Date.now())); } catch (e) { /* noop */ }
    window.location.reload();
  });
} catch (e) {
  /* noop */
}

async function boot() {
  // 학습게임 UI 테마(A/B/C) — 저장된 테마를 첫 화면부터 적용하고, 학원 설정 문서를 실시간 구독한다.
  try { initGameUiThemeSync(); } catch (e) { /* 테마를 못 읽어도 앱은 시작 */ }
  // 영업사원 링크(?ref=kim01)로 들어왔으면 코드를 남겨 둔다 — 가맹 신청이 그 사원 실적으로 잡힌다.
  try { captureSalesRef(); } catch (e) { /* 무시 */ }
  showSplash();
  try {
    await Promise.race([initDataStore(), delay(8000)]);
  } catch (error) {
    console.warn('[PLAYON] 데이터 저장소 초기화 실패 — 로컬 모드로 시작합니다.', error);
  }
  // 스플래시 DOM 을 지우고 그 위에 앱을 그린다.
  rootEl.innerHTML = '';
  const root = ReactDOM.createRoot(rootEl);
  root.render(
    <BugErrorBoundary site="playon">
      <App />
    </BugErrorBoundary>,
  );
}

boot();
