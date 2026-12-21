/**
 * academyNotice.js — 학원 공지사항(AcademyNotice) 공용 규칙 (0원)
 *
 *  · 컬렉션: AcademyNotice — 모든 조회·표시는 academy_id 로만 걸러 낸다.
 *    (A학원 공지가 B학원 화면에 절대 섞이지 않게 한다)
 *  · 카테고리: 긴급(urgent) / 일반(normal) / 휴원·보강(closed) / 행사(event)
 *  · 알림: 유료 카카오 알림톡·푸시 서버 없이 브라우저 Notification API +
 *    서비스워커 showNotification 으로 "앱을 열 때 새 공지"를 띄운다. (₩0)
 *    아이폰은 홈 화면에 앱을 추가한 뒤에만 알림을 허용할 수 있다.
 */
import { publicSiteBase } from './absenceLink';
import { isIOS, isStandalone, academyAppUrl } from './pwaInstall';

export const ACADEMY_NOTICE_COLLECTION = 'AcademyNotice';

export const NOTICE_CATEGORIES = [
  { key: 'urgent', label: '긴급', emoji: '🚨', color: '#DC2626', bg: '#FEF2F2', border: '#FCA5A5' },
  { key: 'normal', label: '일반', emoji: '📌', color: '#2563EB', bg: '#EFF6FF', border: '#93C5FD' },
  { key: 'closed', label: '휴원·보강', emoji: '📅', color: '#B45309', bg: '#FFFBEB', border: '#FCD34D' },
  { key: 'event', label: '행사', emoji: '🎉', color: '#7C3AED', bg: '#F5F3FF', border: '#C4B5FD' },
];

export const IOS_PUSH_NOTE =
  '아이폰은 홈 화면에 앱을 추가한 뒤 알림을 허용해야 푸시를 받을 수 있어요.';

export const NOTICE_PUSH_LIMIT_NOTE =
  '유료 알림 서비스 없이(0원) 앱을 열 때 새 공지를 확인해 띄우는 방식이에요. 앱이 완전히 꺼져 있으면 다음에 열 때 알려드려요.';

export const APP_STORE_FREE_NOTE =
  '앱스토어에 출시하지 않고 홈 화면에 바로 추가하는 무료 웹앱(PWA)이라 설치·이용 추가 비용이 0원이에요.';

export function noticeCategory(key) {
  const raw = String(key || '').trim();
  const lower = raw.toLowerCase();
  const byKey = NOTICE_CATEGORIES.find((c) => c.key === lower);
  if (byKey) return byKey;
  const byLabel = NOTICE_CATEGORIES.find((c) => c.label === raw || `${c.emoji} ${c.label}` === raw);
  return byLabel || NOTICE_CATEGORIES[1];
}

export function noticeTime(notice) {
  return notice?.created_at || notice?.created_date || '';
}

export function noticeTimeMs(notice) {
  const t = Date.parse(noticeTime(notice));
  return Number.isFinite(t) ? t : 0;
}

/** 날짜 표시 — 한국 시간(Asia/Seoul) 'YYYY.MM.DD HH:mm' */
export function noticeTimeLabel(notice) {
  const ms = noticeTimeMs(notice);
  if (!ms) return '';
  try {
    const parts = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(ms));
    const get = (type) => parts.find((p) => p.type === type)?.value || '';
    return `${get('year')}.${get('month')}.${get('day')} ${get('hour')}:${get('minute')}`;
  } catch (e) {
    return '';
  }
}

/** 상단 고정(pinned) 먼저 → 최신순 */
export function sortNotices(rows) {
  return [...(rows || [])].sort((a, b) => {
    const pa = a?.pinned ? 1 : 0;
    const pb = b?.pinned ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return noticeTimeMs(b) - noticeTimeMs(a);
  });
}

/**
 * 이 학원(academy_id)의 공지만 정확히 골라 낸다.
 * academy_id 가 없으면 아무것도 돌려주지 않는다(다른 학원 공지가 새는 것을 막는 마지막 관문).
 */
export function filterNoticesForAcademy(rows, academyId) {
  if (!academyId) return [];
  const key = String(academyId);
  return (rows || []).filter((r) => String(r?.academy_id || '') === key);
}

export function academyHomeUrl(academyCode) {
  return academyAppUrl(academyCode);
}

/** 번역 함수(t)가 없을 때도 {변수} 치환만이라도 되게 하는 기본값 */
function fallbackTr(key, vars) {
  const source = String(key ?? '');
  if (!vars) return source;
  return source.replace(/\{(\w+)\}/g, (m, name) => (vars[name] === undefined || vars[name] === null ? m : String(vars[name])));
}

/** 카톡·문자에 붙여넣을 공지 문구 (t 를 넘기면 보고 있는 언어로 번역) */
export function buildNoticeShareMessage({ academyName, academyCode, notice, t }) {
  const tr = typeof t === 'function' ? t : fallbackTr;
  const cat = noticeCategory(notice?.category);
  const lines = [];
  lines.push(tr('📢 [{name}] 공지사항', { name: academyName || tr('학원') }));
  lines.push('');
  lines.push(`${cat.emoji} [${tr(cat.label)}]${notice?.pinned ? ` ${tr('📌 상단 고정')}` : ''}`);
  lines.push(notice?.title || tr('(제목 없음)'));
  if (notice?.body) {
    lines.push('');
    lines.push(String(notice.body).trim());
  }
  lines.push('');
  lines.push(tr('▶ 학원 홈에서 확인하기: {url}', { url: academyHomeUrl(academyCode) }));
  return lines.join('\n');
}

/** 카톡·문자로 보낼 학원 전용 앱 설치 안내 문구 (t 를 넘기면 보고 있는 언어로 번역) */
export function buildAppInstallMessage({ academyName, academyCode, installUrl, t }) {
  const tr = typeof t === 'function' ? t : fallbackTr;
  const name = academyName || tr('우리 학원');
  const url = installUrl || academyHomeUrl(academyCode);
  return [
    tr('📱 {name} 전용 앱 설치 안내', { name }),
    '',
    tr('아래 링크를 폰에서 열고 홈 화면에 추가하면 우리 학원 전용 앱이 생겨요.'),
    url,
    '',
    tr('· 안드로이드(크롬): 페이지의 [📱 전용 앱 설치] 버튼을 누르면 한 번에 설치돼요.'),
    tr('· 아이폰(사파리): 아래 공유 버튼(⬆️) → [홈 화면에 추가] → [추가]'),
    '',
    tr('* 앱스토어 없이 홈 화면에 바로 설치하는 무료 웹앱(PWA)이라 비용이 0원이에요.'),
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* 브라우저 알림 (Notification API + 서비스워커) — 서버·비용 없음       */
/* ------------------------------------------------------------------ */

export function noticePushSupported() {
  return typeof window !== 'undefined' && typeof window.Notification !== 'undefined';
}

/** 'unsupported' | 'default' | 'granted' | 'denied' */
export function noticePermission() {
  if (!noticePushSupported()) return 'unsupported';
  try {
    return window.Notification.permission || 'default';
  } catch (e) {
    return 'unsupported';
  }
}

export function iosPushNeedsHomeScreen() {
  try {
    return isIOS() && !isStandalone();
  } catch (e) {
    return false;
  }
}

export async function requestNoticePermission() {
  if (!noticePushSupported()) return 'unsupported';
  try {
    if (window.Notification.permission === 'granted') return 'granted';
    if (window.Notification.permission === 'denied') return 'denied';
    const result = await window.Notification.requestPermission();
    return result || window.Notification.permission || 'default';
  } catch (e) {
    return 'unsupported';
  }
}

/** 서비스워커가 있으면 showNotification, 없으면 new Notification 으로 띄운다. */
export async function showAcademyNotification({ title, body, url, icon, tag }) {
  if (!noticePushSupported() || window.Notification.permission !== 'granted') return false;
  const options = {
    body: body || '',
    data: { url: url || './' },
  };
  if (icon) {
    options.icon = icon;
    options.badge = icon;
  }
  if (tag) options.tag = tag;

  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title || '학원 공지', options);
        return true;
      }
    }
  } catch (e) {
    /* 서비스워커 알림 실패 → 아래 new Notification 로 폴백 */
  }

  try {
    const n = new window.Notification(title || '학원 공지', options);
    n.onclick = () => {
      try {
        window.focus();
        if (url && url.includes('#')) window.location.href = url;
      } catch (e2) {
        /* noop */
      }
    };
    return true;
  } catch (e) {
    return false;
  }
}

/* 마지막으로 알림을 보여 준 공지 시각 (학원별) */
const seenKey = (code) => `playon.academyNotice.seen.${String(code || '')}`;
const onKey = (code) => `playon.academyNotice.on.${String(code || '')}`;

export function getNoticeSeenAt(code) {
  try {
    return localStorage.getItem(seenKey(code)) || '';
  } catch (e) {
    return '';
  }
}

export function setNoticeSeenAt(code, iso) {
  try {
    localStorage.setItem(seenKey(code), iso || new Date().toISOString());
  } catch (e) {
    /* noop */
  }
}

export function isNoticeAlertOn(code) {
  try {
    return localStorage.getItem(onKey(code)) === '1';
  } catch (e) {
    return false;
  }
}

export function setNoticeAlertOn(code, on) {
  try {
    if (on) localStorage.setItem(onKey(code), '1');
    else localStorage.removeItem(onKey(code));
  } catch (e) {
    /* noop */
  }
}

export { publicSiteBase };
