/* PLAYON(플레이온) 서비스워커
   · 설치형 웹앱(PWA) 요건을 채우고, 지하철·비행기처럼 잠깐 끊겨도 화면이 뜨게 한다.
   · 페이지·파일은 "네트워크 먼저"라서 새 배포가 바로 반영되고, 실패할 때만 캐시를 쓴다.
   · Firebase·외부 도메인 요청은 건드리지 않는다.
   · 2027-01-02 (v45) — 🔁 live_activity 익명 방문자 ID vid(localStorage bl_vid · 'v'+16진수 20자리) · visit 문서에만 returning(D1+ 재방문 · bl_vdays 최근 30일) · is_internal(운영진·검수·로봇 · ?internal=1 · webdriver · Headless UA) 추가 — 배틀링고·읽기클릭과 같은 규칙 · IP·이메일 0% · 기존 필드+from·tz·lang·src 그대로
   · 2027-01-01 (v44) — 🛑 방탈출 미로 문 그림·힌트-정답 불일치 수리(뮤즈 FAIL): 중등 그림 카드 prevent(🛑) 문항의 힌트 '예방하다' → '멈추다' (정답 stop·그림 🛑 에 맞춤 · 힌트는 문항 hint 우선, 해설은 prevent = stop (막다·멈추다))
   · 2027-01-01 (v43) — 🔍 전수 감사 수리(D8·D3): 학생 화면 요금 안내 배지 삭제(StudentHoneycomb · StudentEscape) · 한국어 레벨테스트 ad-b6 보기 4 중복 제거(진행형 오답으로 교체)
   · 2026-12-31 (v42) — 📧 공개 푸터 문의 메일 교체: henry88587113@gmail.com → contact@battlelingo.com (PublicFooter · IntroPage · 회사 메일 개통)
   · 2026-12-31 (v41) — 📞 공개 푸터(본사 홈 PublicFooter · 학원 관계자 소개서 IntroPage)에 문의 연락처·브랜드 표기: 문의 전화 010-3337-8858(tel:+821033378858) · 문의 메일 henry88587113@gmail.com(mailto) · 배움누리 · 코리언클릭 국제교육원
   · 2026-12-31 (v40) — 🎬 실제 학생 후기 · 향상 증거 섹션 + 🌍 세계가 검증한 4가지 모델(듀오링고·카훗·스펠링 비·지오게서) 비교표: 본사 공개 홈·학원 관계자 소개서에 추가(YouTube 썸네일 + 클릭 재생 facade · 공개 별점 후기 8건 · 실측 숫자 4개 · 정직한 연구 표기)
   · 2026-12-31 (v39) — 🛠️ 뮤즈 자동검수 FAIL 31건 중 플레이온 9건: 01 단어 타이핑 5/5 결과 보기 직전 새로고침 이어하기(마지막 피드백 복원 · GameRunner) · 11 유의어 빈칸·12 문맥 단어 6문항 맥락 단서 보강 · 미로 타이핑 because(since·as)·will(might·may·could) 복수 정답 인정
   · 2026-12-30 (v38) — 🌍 live_activity 익명 3칸: 시간대 tz(국가 추정) · 언어 lang · 유입경로 src(?from=/?utm_source= · 탭 첫 진입 1회 기억) — IP 저장 0%
   · 2026-12-28 (v37) — 🔊 BGM 3배 증폭(bright 0.36 · calm 0.26 · mystery 0.28 · duck 0.06) + DynamicsCompressor 리미터 + 고음 배음 보강 · 첫 탭이 🎵 토글 버튼일 때 곧바로 🔇(음소거)로 꺼지던 버그 수리(첫 탭은 켜기만) · click·touchend 제스처 추가
   · 2026-12-28 (v36) — 🎵 전 게임 무료 배경음악(BGM): Web Audio 합성 루프(bright·calm·mystery · ₩0) + TTS/MP3/효과음 자동 덕킹(0.06) + 마이크 음소거(0) + 상단 🎵/🔇 토글(localStorage playon_bgm_v1)
   · 2026-12-26 (v34) — 🖼️ PLAYON 로고 이미지 404 수리: esbuild 빌드(v29~v33)가 로고를 `./asset-XXXX.png`(→ /younggo-academy/asset-XXXX.png, 404) 로 요청하던 문제 — 자산 경로를 `/younggo-academy/assets/asset-XXXX.png` 절대 경로로 수정(빌드 스크립트)
   · 2026-12-26 (v33) — 📅 AI 대화·AI 안내 도우미·AI 선생님: 현재 한국 시각(Asia/Seoul) 날짜·요일 자동 반영 — "오늘 무슨 요일이야?"에 날짜·요일을 모른다고 답하던 문제 수리 (Gemini 지시문 [CURRENT TIME] 블록 + 내장 엔진·안내 도우미 로컬 즉답)
   · 2026-12-26 (v32) — 🃏 고스톱 UX P0: 히어로 '무료로 바로 플레이'·'▶ 바로 한 판'·게임 카드 클릭 → 목록 스크롤/선택 화면 없이 바로 5문항 시작(마지막 플레이 → 없으면 추천 첫 게임) · 첫 화면 추천 TOP 3 + '18종 전체 보기' 접기(18종 모두 접근 유지)
   · 2026-12-26 (v31) — 🎮 인터랙티브 튜토리얼(게임 21종+방탈출+벌집, 학사모 병아리·크림 말풍선·노란 스포트라이트·화살표, 처음 1번만 자동 `playon.tutorial.v1.{game}`, [?] 다시보기, 제한 시간 일시정지): 새 배포 즉시 반영
   · 2026-12-25 (v29) — 방탈출 유령 참가자 수리: 대기실 하트비트(seen_ms 20초)·1분 신호 끊김 자동 정리·차 놓친 '두 번째 참가자' 재입장 살리기·방 코드 입장 칸을 혼자 연습 모드에도 노출·입장 실패 안내(코드·정원 표시) 개선
   · 2026-12-24 (v28) — 수업 대결방(영·한) 보기 셔플 수리: 방 seed 기반 Fisher–Yates + 정답 위치 균등 배치(정답 ① 몰림 80~91% → 균등, 참가자 전원 동일 순서)
   · 2026-12-24 (v27) — 🚨 사용자 실시간 막힘(user_block) 신고 연동: 로그인/가입·게임/방탈출 시작·결과 저장 실패를 관제탑에 1줄 자동 신고(개인정보 0)
   · 2026-12-22 (v26) — ?from=/?ref= 유입 꼬리표 추적: 방문(site_visits)·실시간 활동(live_activity)·앱 설치(app_installs) 문서에 from 필드(90일 기억) 추가 */
const CACHE = 'playon-shell-v45';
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
    // HTML 은 항상 서버에 다시 물어본다(no-cache = ETag 재검사).
    //  · GitHub Pages 의 index.html 캐시(10분) 때문에 새 배포 뒤에도 예전 화면이 계속 뜨고,
    //    그 화면이 사라진 예전 JS 조각을 찾다가 404 가 나는 문제를 막는다.
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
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

/* 예약 전화 알림 클릭 — 앱이 열려 있으면 그 탭을 받은 화면으로 옮기고, 없으면 새로 연다. */
self.addEventListener('notificationclick', (event) => {
  const data = event.notification?.data || {};
  const url = data.url || './';
  event.notification.close();
  event.waitUntil((async () => {
    try {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of all) {
        if (client.url && client.url.indexOf(self.location.origin) === 0) {
          await client.focus();
          if (typeof client.navigate === 'function') {
            try { await client.navigate(url); } catch (e) { /* 못 옮기면 그대로 둔다 */ }
          }
          return;
        }
      }
      await self.clients.openWindow(url);
    } catch (e) {
      /* noop */
    }
  })());
});

self.addEventListener('notificationclose', () => {
  /* 알림만 닫힌 경우 — 화면의 수신 UI는 45초 뒤 스스로 정리된다. */
});

/* 학원 공지 웹푸시 — 서버 푸시가 오면(향후 확장) 그대로 알림으로 띄운다.
   지금은 유료 푸시 서버 없이(0원) 앱을 열 때 페이지가 registration.showNotification 을 직접 호출한다.
   payload: { title, body, url, icon, tag } */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || '학원 공지';
  const options = {
    body: data.body || '',
    data: { url: data.url || './' },
  };
  if (data.icon) {
    options.icon = data.icon;
    options.badge = data.icon;
  }
  if (data.tag) options.tag = data.tag;
  event.waitUntil(self.registration.showNotification(title, options));
});
