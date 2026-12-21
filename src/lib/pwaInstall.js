import { useEffect, useRef, useState } from 'react';
import { publicSiteBase } from './absenceLink';
import { useKLang } from './koreanI18n.jsx';

/**
 * 학원별 동적 Web App Manifest + 설치(beforeinstallprompt) 헬퍼.
 *
 * - 매니페스트는 학원 이름/코드/로고/테마색으로 즉시 생성해 <link rel="manifest"> 에 주입한다.
 *   (정적 배포라도 페이지 진입 시점에 학원별 앱 이름/아이콘으로 바뀐다)
 * - beforeinstallprompt 는 브라우저가 설치 가능 조건을 만족했을 때만 발생하므로,
 *   이벤트가 없으면 설치 안내(안드로이드/iOS 단계)를 보여 준다.
 */

const MANIFEST_ID = 'academy-dynamic-manifest';
const THEME_META_ID = 'academy-dynamic-theme-color';
const APPLE_ICON_ID = 'academy-dynamic-apple-icon';

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  try {
    // display-mode: fullscreen 은 F11·전체 화면 보기에서도 참이므로 설치 판정에 쓰지 않는다.
    return (
      window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    );
  } catch (e) {
    return false;
  }
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/.test(ua) && 'ontouchend' in document;
}

export function isAndroid() {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

function absoluteUrl(path) {
  try {
    return new URL(path, window.location.href).href;
  } catch (e) {
    return path;
  }
}

/** 학원 홈(#/a/<slug>)의 절대 주소 — 설치 링크·QR·공지 공유에 같은 규칙을 쓴다. */
export function academyAppUrl(academyCode) {
  try {
    return `${publicSiteBase()}#/a/${encodeURIComponent(academyCode || '')}`;
  } catch (e) {
    return `./#/a/${encodeURIComponent(academyCode || '')}`;
  }
}

function hexLuminance(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return 0.5;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function shadeHex(hex, percent) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return hex;
  const num = parseInt(h, 16);
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  const ch = [(num >> 16) & 255, (num >> 8) & 255, num & 255].map((v) => Math.round((t - v) * p) + v);
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const ICON_CACHE = new Map();

/**
 * 로고를 올리지 않은 학원도 자기만의 앱 아이콘을 갖도록
 * 학원 이름 첫 글자 + 대표색으로 192/512px PNG DataURL 아이콘을 만든다.
 */
export function buildAcademyIconDataUrl(academyName, primaryColor, size = 192) {
  if (typeof document === 'undefined') return '';
  const color = /^#[0-9a-fA-F]{6}$/.test(String(primaryColor || '')) ? primaryColor : '#2563EB';
  const cleanName = String(academyName || 'PLAYON').replace(/^\[[^\]]*\]\s*/, '').trim() || 'PLAYON';
  const key = `${cleanName}|${color}|${size}`;
  if (ICON_CACHE.has(key)) return ICON_CACHE.get(key);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, color);
    grad.addColorStop(1, shadeHex(color, -28));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    // 은은한 원 장식 — 다른 학원 아이콘과도 한눈에 구분된다.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(size * 0.82, size * 0.18, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size * 0.12, size * 0.92, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    const initial = Array.from(cleanName)[0] || 'P';
    ctx.fillStyle = hexLuminance(color) > 0.66 ? '#0B0F14' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(size * 0.46)}px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`;
    ctx.fillText(initial.toUpperCase(), size / 2, size / 2 + size * 0.02);
    const url = canvas.toDataURL('image/png');
    ICON_CACHE.set(key, url);
    return url;
  } catch (e) {
    return '';
  }
}

export function buildAcademyManifest({ academyName, academyCode, logoUrl, primaryColor, startPath, description }) {
  const name = String(academyName || '').trim() || 'PLAYON 학원';
  const color = primaryColor || '#2563EB';
  const scope = absoluteUrl('./');
  let icons;
  if (logoUrl) {
    // 원장님이 올린 로고(256px PNG DataURL)가 있으면 그대로 앱 아이콘이 된다.
    icons = [
      { src: logoUrl, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: logoUrl, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: logoUrl, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ];
  } else {
    const icon192 = buildAcademyIconDataUrl(name, color, 192);
    const icon512 = buildAcademyIconDataUrl(name, color, 512);
    icons = [
      { src: icon192 || absoluteUrl('playon-mark-96.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon512 || absoluteUrl('playon-icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icon512 || absoluteUrl('playon-icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ];
  }
  return {
    id: `/younggo-academy/#/a/${academyCode || 'academy'}`,
    // 홈 화면 앱 이름 = 학원 이름 그대로 (요청: name = 학원명, short_name = 학원명)
    name,
    short_name: name,
    description: description || `${name} 학생 학습·출석·보강 미션 앱 (PLAYON)`,
    lang: 'ko',
    start_url: absoluteUrl(startPath || `./#/a/${encodeURIComponent(academyCode || '')}`),
    scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: color,
    icons,
    categories: ['education'],
  };
}

/** 학원 정보에 맞춰 매니페스트/제목/테마색/애플 아이콘을 문서에 반영한다. */
export function useAcademyManifest({ academyName, academyCode, logoUrl, primaryColor, startPath, enabled = true }) {
  const { t } = useKLang();
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;
    const prev = {
      href: null,
      existed: false,
      theme: null,
      themeExisted: false,
      appleHref: null,
      appleExisted: false,
      appleTitle: null,
      appleTitleExisted: false,
      title: document.title,
    };

    // ⚠️ index.html 에 이미 <link rel="manifest" href="manifest.json"> 가 있다.
    //    새 링크를 덧붙이면 브라우저는 문서에서 '첫 번째' 매니페스트(정적 PLAYON)를 쓴다.
    //    그래서 반드시 기존 링크의 href 를 학원 매니페스트로 바꾼다.
    let link = document.getElementById(MANIFEST_ID) || document.querySelector('link[rel="manifest"]');
    if (link) {
      if (!link.id) link.id = MANIFEST_ID;
      prev.existed = true;
      prev.href = link.getAttribute('href');
    } else {
      link = document.createElement('link');
      link.id = MANIFEST_ID;
      link.rel = 'manifest';
      document.head.appendChild(link);
    }

    const manifest = buildAcademyManifest({
      academyName,
      academyCode,
      logoUrl,
      primaryColor,
      startPath,
      description: t('{name} 학생 학습·출석·보강 미션 앱 (PLAYON)', { name: String(academyName || '').trim() || t('PLAYON 학원') }),
    });
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);

    let themeMeta = document.getElementById(THEME_META_ID);
    if (themeMeta) {
      prev.themeExisted = true;
      prev.theme = themeMeta.getAttribute('content');
    } else {
      themeMeta = document.createElement('meta');
      themeMeta.id = THEME_META_ID;
      themeMeta.setAttribute('name', 'theme-color');
      document.head.appendChild(themeMeta);
    }
    themeMeta.setAttribute('content', primaryColor || '#2563EB');

    // iOS 홈 화면 아이콘도 같은 로고를 쓴다.
    let appleIcon = document.getElementById(APPLE_ICON_ID);
    if (appleIcon) {
      prev.appleHref = appleIcon.getAttribute('href');
      prev.appleExisted = true;
    } else {
      appleIcon = document.createElement('link');
      appleIcon.id = APPLE_ICON_ID;
      appleIcon.rel = 'apple-touch-icon';
      document.head.appendChild(appleIcon);
    }
    appleIcon.setAttribute('href', logoUrl || absoluteUrl('playon-mark.png'));

    // iOS 홈 화면에 추가할 때 기본 이름 — <meta name="apple-mobile-web-app-title">
    let appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) {
      prev.appleTitleExisted = true;
      prev.appleTitle = appleTitle.getAttribute('content');
    } else {
      appleTitle = document.createElement('meta');
      appleTitle.setAttribute('name', 'apple-mobile-web-app-title');
      document.head.appendChild(appleTitle);
    }
    if (academyName) appleTitle.setAttribute('content', manifest.name);

    // 브라우저 탭·홈 화면 이름 = 학원 이름 그대로
    if (academyName) document.title = manifest.name;

    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch (e) {
        /* noop */
      }
      if (prev.existed) {
        if (prev.href) link.setAttribute('href', prev.href);
      } else if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      if (themeMeta) {
        if (prev.themeExisted && prev.theme) themeMeta.setAttribute('content', prev.theme);
        else if (themeMeta.parentNode) themeMeta.parentNode.removeChild(themeMeta);
      }
      if (appleIcon) {
        if (prev.appleExisted) {
          if (prev.appleHref) appleIcon.setAttribute('href', prev.appleHref);
        } else if (appleIcon.parentNode) {
          appleIcon.parentNode.removeChild(appleIcon);
        }
      }
      if (appleTitle) {
        if (prev.appleTitleExisted) {
          if (prev.appleTitle !== null) appleTitle.setAttribute('content', prev.appleTitle);
        } else if (appleTitle.parentNode) {
          appleTitle.parentNode.removeChild(appleTitle);
        }
      }
      document.title = prev.title;
    };
  }, [academyName, academyCode, logoUrl, primaryColor, startPath, enabled, t]);
}

/**
 * PLAYON 본사(공개 홈) 기본 앱 매니페스트.
 * - 학원별 매니페스트와 달리 학원 코드 없이 PLAYON 이름·로고·대표색으로 만든다.
 * - 정적 public/manifest.json 대신 페이지 진입 시점에 주입해
 *   설치 이름/아이콘/시작 화면이 항상 현재 주소 기준으로 맞는다.
 */
export function buildPlayonManifest({ logoUrl, themeColor = '#4F46E5', startPath } = {}) {
  const icon192 = logoUrl || absoluteUrl('playon-icon-192.png');
  const icon512 = logoUrl || absoluteUrl('playon-icon-512.png');
  const maskable = logoUrl || absoluteUrl('playon-icon-maskable-512.png');
  return {
    id: '/younggo-academy/',
    name: 'PLAYON — 게임으로 배우는 학원 플랫폼',
    short_name: 'PLAYON',
    description: '학원 자체 문제를 게임 학습으로 바꾸고, 학생·출석·보강을 한 곳에서 관리하는 PLAYON 앱',
    lang: 'ko',
    start_url: absoluteUrl(startPath || './'),
    scope: absoluteUrl('./'),
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: themeColor,
    icons: [
      { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: maskable, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    categories: ['education', 'productivity'],
  };
}

const PLAYON_MANIFEST_ID = 'playon-dynamic-manifest';
const PLAYON_THEME_ID = 'playon-dynamic-theme-color';
const PLAYON_APPLE_ID = 'playon-dynamic-apple-icon';

/** 공개 홈(본사)에서 PLAYON 기본 매니페스트·테마색·iOS 아이콘을 주입한다. */
export function usePlayonManifest({ themeColor = '#4F46E5', logoUrl, enabled = true } = {}) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;

    const prev = {
      href: null,
      existed: false,
      theme: null,
      themeExisted: false,
      appleHref: null,
      appleExisted: false,
    };

    // index.html 의 정적 <link rel="manifest"> 를 그대로 쓴다(링크가 둘이면 첫 번째 정적 값이 쓰임).
    let link = document.getElementById(PLAYON_MANIFEST_ID) || document.querySelector('link[rel="manifest"]');
    if (link) {
      if (!link.id) link.id = PLAYON_MANIFEST_ID;
      prev.existed = true;
      prev.href = link.getAttribute('href');
    } else {
      link = document.createElement('link');
      link.id = PLAYON_MANIFEST_ID;
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    const manifest = buildPlayonManifest({ logoUrl, themeColor });
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);

    let themeMeta = document.getElementById(PLAYON_THEME_ID);
    if (themeMeta) {
      prev.themeExisted = true;
      prev.theme = themeMeta.getAttribute('content');
    } else {
      themeMeta = document.createElement('meta');
      themeMeta.id = PLAYON_THEME_ID;
      themeMeta.setAttribute('name', 'theme-color');
      document.head.appendChild(themeMeta);
    }
    themeMeta.setAttribute('content', themeColor);

    let appleIcon = document.getElementById(PLAYON_APPLE_ID);
    if (appleIcon) {
      prev.appleExisted = true;
      prev.appleHref = appleIcon.getAttribute('href');
    } else {
      appleIcon = document.createElement('link');
      appleIcon.id = PLAYON_APPLE_ID;
      appleIcon.rel = 'apple-touch-icon';
      document.head.appendChild(appleIcon);
    }
    appleIcon.setAttribute('href', logoUrl || absoluteUrl('playon-icon-192.png'));

    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch (e) {
        /* noop */
      }
      if (prev.existed) {
        if (prev.href) link.setAttribute('href', prev.href);
      } else if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      if (themeMeta) {
        if (prev.themeExisted && prev.theme) themeMeta.setAttribute('content', prev.theme);
        else if (themeMeta.parentNode) themeMeta.parentNode.removeChild(themeMeta);
      }
      if (appleIcon) {
        if (prev.appleExisted) {
          if (prev.appleHref) appleIcon.setAttribute('href', prev.appleHref);
        } else if (appleIcon.parentNode) {
          appleIcon.parentNode.removeChild(appleIcon);
        }
      }
    };
  }, [themeColor, logoUrl, enabled]);
}

/** beforeinstallprompt 캡처 + 설치 프롬프트 실행 */
export function useInstallPrompt() {
  const [event, setEvent] = useState(null);
  const [installed, setInstalled] = useState(false);
  const eventRef = useRef(null);

  useEffect(() => {
    function onPrompt(e) {
      e.preventDefault();
      eventRef.current = e;
      setEvent(e);
    }
    function onInstalled() {
      eventRef.current = null;
      setEvent(null);
      setInstalled(true);
    }
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function promptInstall() {
    const evt = eventRef.current || event;
    if (!evt) return { outcome: 'unavailable' };
    try {
      evt.prompt();
      const result = await evt.userChoice;
      eventRef.current = null;
      setEvent(null);
      return result || { outcome: 'dismissed' };
    } catch (e) {
      return { outcome: 'error' };
    }
  }

  return { canPrompt: !!event, installed, promptInstall };
}
