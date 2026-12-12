/* PLAYON(플레이온) 서비스워커
   · 설치형 웹앱(PWA) 요건을 채우고, 지하철·비행기처럼 잠깐 끊겨도 화면이 뜨게 한다.
   · 페이지·파일은 "네트워크 먼저"라서 새 배포가 바로 반영되고, 실패할 때만 캐시를 쓴다.
   · Firebase·외부 도메인 요청은 건드리지 않는다. */
const CACHE = 'playon-shell-v1';
const SHELL = ['./', './index.html', './manifest.json', './playon-icon-192.png', './playon-icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches
            .match(req)
            .then((hit) => hit || caches.match('./index.html'))
            .then((hit) => hit || Response.error()),
        ),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error())),
  );
});
