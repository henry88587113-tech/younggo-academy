import { useEffect, useRef, useState } from 'react';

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
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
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

export function buildAcademyManifest({ academyName, academyCode, logoUrl, primaryColor, startPath }) {
  const name = academyName || 'PLAYON 학원';
  const shortName = (academyName || 'PLAYON').replace(/\s+/g, '').slice(0, 12) || 'PLAYON';
  const scope = absoluteUrl('./');
  // 원장님이 올린 로고(256px PNG DataURL)가 있으면 그대로 앱 아이콘이 된다.
  const icon = logoUrl || absoluteUrl('playon-mark.png');
  return {
    id: `/younggo-academy/#/a/${academyCode || 'academy'}`,
    name: `${name} 앱`,
    short_name: shortName,
    description: `${name} 학생 학습·출석·보강 미션 앱 (PLAYON)`,
    lang: 'ko',
    start_url: absoluteUrl(startPath || `./#/a/${academyCode || ''}`),
    scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: primaryColor || '#2563EB',
    icons: [
      { src: icon, sizes: '256x256', type: 'image/png', purpose: 'any' },
      { src: icon, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon, sizes: '256x256', type: 'image/png', purpose: 'maskable' },
    ],
    categories: ['education'],
  };
}

/** 학원 정보에 맞춰 매니페스트/테마색을 문서에 주입한다. */
export function useAcademyManifest({ academyName, academyCode, logoUrl, primaryColor, startPath, enabled = true }) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return undefined;
    const prev = {
      href: null,
      existed: false,
      theme: null,
      appleHref: null,
      appleExisted: false,
      title: document.title,
    };

    let link = document.getElementById(MANIFEST_ID);
    if (link) {
      prev.existed = true;
      prev.href = link.getAttribute('href');
    } else {
      link = document.createElement('link');
      link.id = MANIFEST_ID;
      link.rel = 'manifest';
      document.head.appendChild(link);
    }

    const manifest = buildAcademyManifest({ academyName, academyCode, logoUrl, primaryColor, startPath });
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);

    let themeMeta = document.getElementById(THEME_META_ID);
    if (themeMeta) {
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

    if (academyName) document.title = `${academyName} | PLAYON`;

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
        if (prev.theme) themeMeta.setAttribute('content', prev.theme);
        else if (themeMeta.parentNode) themeMeta.parentNode.removeChild(themeMeta);
      }
      if (appleIcon) {
        if (prev.appleExisted) {
          if (prev.appleHref) appleIcon.setAttribute('href', prev.appleHref);
        } else if (appleIcon.parentNode) {
          appleIcon.parentNode.removeChild(appleIcon);
        }
      }
      document.title = prev.title;
    };
  }, [academyName, academyCode, logoUrl, primaryColor, startPath, enabled]);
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
