/* 영고 통합 영업센터 — 서비스워커
   목적
   · 폰 홈 화면에 앱처럼 설치(PWA)되기 위한 최소 요건을 채운다.
   · HTML·JS는 항상 "네트워크 먼저"라서 새 배포가 바로 반영된다.
   · Firestore 실시간(onSnapshot)·Firebase 인증·외부 CDN 요청은 손대지 않고 그대로 통과시킨다.
     (여기서 가로채면 실시간 데이터가 구버전 캐시에 갇히거나 연결이 끊긴다.)

   ※ 이 파일은 /sales/ 아래에 있으므로 적용 범위(scope)도 /sales/ 다.
     메인 플레이온 앱의 /sw.js 와는 별개로 동작한다. */

const VERSION = 'yg-sales-v1';
const CACHE = 'yg-sales-shell-' + VERSION;
const CACHE_PREFIX = 'yg-sales-shell-';
const NAV_TIMEOUT = 5000;

// 설치 시 미리 받아 둘 최소 껍데기 (오프라인에서도 화면이 뜨도록)
const SHELL = [
  './',
  './index.html',
  './apply.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        SHELL.map(async (url) => {
          try {
            const res = await fetch(new Request(url, { cache: 'reload' }));
            if (res && res.ok) await cache.put(url, res.clone());
          } catch (e) {
            /* 하나 실패해도 설치는 계속 */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

/* ── 실시간·외부 요청은 절대 건드리지 않는다 ───────────────── */
function mustPassThrough(req, url) {
  // GET 이외(POST·PUT 등)는 브라우저에 그대로 맡긴다.
  if (req.method !== 'GET') return true;

  // 다른 도메인 = Firebase(Firestore·Auth·Installations), CDN, Pretendard 폰트 등 → 통과
  if (url.origin !== self.location.origin) return true;

  // 같은 주소라도 실시간·내부 채널은 통과
  if (url.pathname.includes('/__/')) return true;

  // Range 요청(미디어 스트리밍)은 건드리면 깨진다.
  if (req.headers.has('range')) return true;

  return false;
}

/* 네트워크 먼저 → 실패(또는 시간 초과)했을 때만 캐시 */
function freshRequest(req) {
  // mode:'navigate' 요청은 Request 생성자로 복제할 수 없어 URL로 새로 만든다.
  try {
    if (req.mode === 'navigate') {
      return new Request(req.url, { cache: 'no-cache', credentials: 'include', redirect: 'follow' });
    }
    return new Request(req, { cache: 'no-cache' });
  } catch (e) {
    return req;
  }
}

async function networkFirst(req, { timeout } = {}) {
  const cache = await caches.open(CACHE);

  const network = fetch(freshRequest(req)).then((res) => {
    if (res && res.ok && res.type === 'basic') {
      cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  });

  if (!timeout) {
    try {
      return await network;
    } catch (e) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw e;
    }
  }

  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('sw-timeout')), timeout);
  });
  try {
    return await Promise.race([network, timeoutPromise]);
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return network; // 캐시도 없으면 원래 요청 결과를 기다린다
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (mustPassThrough(req, url)) return; // 서비스워커가 관여하지 않음

  // 화면 이동(HTML): 네트워크 먼저, 끊기면 캐시 → 마지막엔 index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await networkFirst(req, { timeout: NAV_TIMEOUT });
        } catch (e) {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(req, { ignoreSearch: true })) ||
            (await cache.match('./index.html')) ||
            Response.error()
          );
        }
      })(),
    );
    return;
  }

  // 그 밖의 같은 주소 자원(HTML·JS·PNG·JSON): 똑같이 네트워크 먼저
  event.respondWith(
    networkFirst(req).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(req, { ignoreSearch: true })) || Response.error();
    }),
  );
});

/* 새 서비스워커로 바로 넘어가고 싶을 때 페이지에서 호출 */
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
