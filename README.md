# 플레이온 PLAYON — 게임으로 배우고, 학원을 연결하다

학원 자체 문제를 게임 학습으로 바꾸고, 학생·출석·학습 결과·다학원(본사/지점) 운영을 한 곳에서 관리하는 **게임 기반 학원 플랫폼**입니다.

이 저장소는 Base44 프로젝트(`younggo-admin-central`)를 **Base44 의존성 없이 독립 실행**하도록 이식한 배포판입니다.

- 라이브: https://henry88587113-tech.github.io/younggo-academy/
- 스택: React 18 + Vite 6 + Tailwind + shadcn/ui + React Router(HashRouter)
- 호스팅: GitHub Pages (정적 배포)

## 화면 (49개)

| 영역 | 경로 | 설명 |
| --- | --- | --- |
| 공개 | `/` `/features` `/demo` `/contact` | B2B 랜딩, 기능 소개, 게임 체험, 도입 문의 |
| 학원 관계자용 소개서 | `/intro` | **카톡·메일로 바로 보내는 원페이지 브로슈어** (5대 고충 · CTA 4종) |
| 소개서 3D 튜터 체험 | `/intro/tutor` | 로그인 없이 여는 AI 아바타 영어 튜터(guest 모드) |
| 학부모 1초 응답 | `/p/absence` | **로그인 없이** 링크만 열어 결석 사유를 버튼 하나로 전송 |
| 학원 공개 홈페이지 | `/a/:academyCode` | 학원별 템플릿 6종 공개 사이트 |
| 본사(HQ) | `/hq/dashboard` `franchise-inquiries` `academies` `questions` `students` `analytics` `games` `theme` `ai-tutor` `logs` `billing/plans` `csv-import` | 전체 학원 운영 관리 · 가맹신청 승인 · **AI 튜터 이용 현황** · **🎨 게임 UI 테마(A/B/C)** |
| 학원(원장/강사) | `/academy/dashboard` `profile` `students` `teachers` `classes` `assignments` `homework` `growth` `attendance` `games` `theme` `wrong-notebook` `ai-tutor` `website` `analytics` `ranking` `csv-import` `question-upload` `tuition` `billing` | 학원 운영 · **게임 숙제 미완료 현황 · 학습 효과 상승 그래프 · 🎨 게임 UI 테마 · 📝 학생 오답노트** |
| 학생 | `/student/home` `games` `tutor` `history` `ranking` `#/wrong-notebook` | 오늘의 학습, 게임 플레이, **AI 아바타 영어 튜터**, 학습 이력, 랭킹, **📝 오답노트(틀린 문제만 다시 풀기)** |

## 게임 화면 UI 테마 · 오답노트 · [❓ 사용법] (2026-12-16)

| 기능 | 위치 | 내용 |
| --- | --- | --- |
| 🎨 게임 UI 테마 | 원장 `#/academy/theme` · 본사 `#/hq/theme` | **A 클린 화이트(기본)** · B 전자칠판 고가독성 · C 프리미엄 네이비. 저장하면 `localStorage` + Firestore `_meta/game_ui_theme` 에 남고, 학생 게임 화면이 `onSnapshot` 으로 **실시간** 바뀐다. |
| 공통 게임창 | 18종 학습게임 전체 | `GameStageShell` — 진행률·점수·타이머·보기 2×2(테마 B는 컬러 번호 배지)·피드백 배너. 그림책·교재 문제는 그림+문제(PC 좌우/폰 상하). |
| 📝 오답노트 | 게임 종료 · `#/wrong-notebook` · `#/academy/wrong-notebook` | 틀린 문항 자동 기록(내 답 빨강 취소선 · 정답 초록 · 해설) → 종료 화면 요약 + **[틀린 문제만 다시 풀기]**. 학생이 로그인해 플레이하면 학원 서버(`WrongNotebookEntry`)에도 남아 선생님이 학생별로 본다. |
| ❓ 사용법 | 문제 업로드 · 그림책 · 시험지 QR · 방탈출 · 게임 UI 테마 · 학생 오답노트 | 3~5단계 팝업 + **[📋 문구 복사]**(학부모·학생에게 카톡으로 보낼 안내문). |

검증 스크립트: `scripts/verify-gameui-theme.mjs`(테마 A→B→C→A 복구·오답→재풀이·사용법 복사) ·
`scripts/verify-theme-sync.mjs`(다른 기기 실시간 반영) · `scripts/verify-game-types.mjs`(게임 유형별 입력 UI) ·
`scripts/shots-phone-game.mjs`(폰 화면 캡처) · `scripts/verify-cleanup.mjs`(테스트 자료 정리 확인)

## 데모 역할 전환 (로그인 없이)

우측 하단 **DEMO** 배지를 누르면 역할을 바꿀 수 있습니다. (별도 로그인 없이 모든 화면이 즉시 동작)

| 역할 | 계정 | 진입 화면 |
| --- | --- | --- |
| 본사 슈퍼관리자 | hq@playon.kr | `/hq/dashboard` |
| 학원 원장 | owner@ace-english.kr | `/academy/dashboard` |
| 학원 선생님 | jieun.lee@ace-english.kr | `/academy/assignments` |
| 학생 | jueun.park@ace-english.kr (박주은) | `/student/home` |

`DEMO` 메뉴의 **데모 데이터 초기화**로 시드 데이터를 원래 상태로 되돌릴 수 있습니다.

## 시드 데이터

- 학원 3곳: 에이스 영어학원, 영고 테스트 학원 1호점, 영고 테스트 학원 2호점
- 반 6개 / 학생 42명 / 강사 3명 / 게임 8종(배틀링고 GAME-001~009)
- 문제 60문항, 학습 세션·결과 약 270건(최근 14일), 출석 7일치, 과제 9개
- 요금제 3종, 구독 3건, CSV 업로드 이력, 감사 로그 34건, 상담 문의 4건

## Base44 분리 방식

| 원본(Base44) | 이 배포판 |
| --- | --- |
| `@base44/sdk` (`base44.entities.*`, `base44.auth.*`) | `src/api/base44Client.js` — 동일 시그니처의 로컬 클라이언트 |
| Base44 Entity DB | `src/api/demoDb.js` + `src/api/seedData.js` (localStorage 영속) |
| Base44 Edge Functions (`base44/functions/*`) | `src/server/functions/*` — 함수 소스를 그대로 브라우저에서 실행 (`src/api/localFunctions.js`) |
| Base44 shared 모듈 | `src/server/shared/*` |
| Deno 런타임(`npm:@base44/sdk`, `Response.json`, `base44:runtime`) | `src/server/rt.js` shim |
| `@base44/vite-plugin` | `vite.config.js` (`base: '/younggo-academy/'`, `@` alias) |
| Base44 로그인/리다이렉트 | `src/lib/AuthContext.jsx` + `src/api/localSession.js` (데모 역할 세션) |

## 개발 / 배포

```bash
npm install
npm run dev      # http://localhost:5173/younggo-academy/
npm run build    # dist/ (index.html, 404.html, .nojekyll 포함)
npm run preview
```

GitHub Pages 배포는 **`gh-pages` 브랜치**를 사용합니다 (main = 소스, gh-pages = 빌드 산출물).

```bash
npm run build
bash scripts/deploy-gh-pages.sh   # dist 를 gh-pages 브랜치로 푸시
```

## 이 배포판에서 손본 것

- 모바일 반응형 보완: 본사(HQ) 화면에 모바일 메뉴 드로어 추가(학원 포털과 동일한 Sheet 패턴), 그리드 자식 `min-width: 0` 처리로 390px 폭에서 가로 스크롤 제거
- 라우팅: HashRouter + `base: '/younggo-academy/'` → 새로고침·딥링크에서 404 없음
- 파비콘/매니페스트를 로컬 자산으로 교체 (Base44 CDN 참조 제거)

## 원장님 5대 고충 해결 (2단계)

| 고충 | 화면 | 동작 |
| --- | --- | --- |
| ① 학부모가 학원 수업을 모른다 | Dashboard > 🔔 오늘 학부모 알림 | 학생별 [리포트] → 학부모 안심 리포트 카톡용 복사 · 브라우저 알림 테스트 |
| ② 결석하면 진도가 밀린다 | 출석관리 > 관리 > 결석 처리 · 보강 미션 | 클릭 한 번으로 그 반의 오늘 단어·문장 게임 세트를 학생 전용 보강 숙제로 발급 + 학부모 안내 문구 생성 (학생 홈 > 📚 보강 미션에 바로 표시) |
| ③ 학원 앱이 없어 접속이 번거롭다 | `/a/:academyCode` · `/student/home` | 학원 이름·로고·테마색으로 전용 Web App Manifest 생성 + 안드로이드/iOS 설치 안내 |
| ④ 아이가 학원을 그만둘까 불안하다 | Dashboard > 🚨 이탈 위험 경보 | 연속 결석 · 숙제 미완료 · 정답률 하락 · 장기 미접속 자동 감지 (위험도 점수) |
| ⑤ 수강료·미납 관리가 복잡하다 | 원생 수납관리 (`/academy/tuition`) | 형제·장기 할인, 중도 등록 일할, 보강 차감 자동 계산 + 완납자 제외 미납 필터 + 미납 문자 원클릭 복사 |

추가로 원장님 AI 비서(헤더 `AI 비서`)가 내장 명령 파서로 동작합니다 — 외부 LLM 호출 없이 과금 0원.

- `오늘 숙제 안 한 학생`, `결석생 보강 현황`, `중2 3단원 단어 10개 만들어줘`, `학부모 안심 리포트 작성`, `이탈 위험 학생`
- 외부 LLM 키를 연결할 수 있는 슬롯만 안내하고, 현재는 모든 응답을 로컬 데이터로 생성합니다.

학원 공개 사이트(`/a/:academyCode`)에는 **🎮 2분 무료 영어 레벨·성향 체험**(3문제 → 결과 카드 → 상담 신청)과 **📱 학원 앱 설치** 섹션이 footer 직전에 추가되며, 원장님 메뉴·학생 홈에는 **🏆 배틀링고 전국 대항전** 카드가 연결됩니다(학원명·학생명이 참가 파라미터로 전달).

## 3단계 — 레벨별 8종 게임 · 모범 가맹점 메인 · 원장님 전 메뉴 검증

### ① 초등 · 중등 · 고등 · 수능 레벨별 8종 게임 실제 플레이

- 문제 은행: `src/data/questionBank.js` — 6개 코스(초등·중등·고등·수능·초등 교재용·수능시험 교재용) × 8종 게임 = **900문항**(코스마다 150문항)
  - 초등: 파닉스·기초 단어, be동사/현재형
  - 중등: 내신 필수 어휘, 시제·수동태·관계대명사
  - 고등: 동의어/반의어, 어법 오류 4지선다
  - 수능: 빈칸추론·문맥독해 지문, 고난도 어휘
- 모든 문제에 `level_tag`(초등/중등/고등/수능) + 기존 `level`(초급/중급/고급)을 함께 기록한다.
- `GAME-002/003/005/007`까지 실제 인터랙티브 플레이 UI와 서버 채점/결과 저장을 구현했다.
  - 공통 엔진: `src/components/game/GameRunner.jsx` (타이핑 / 스펠링 힌트 / 빈칸 4지선다 / 어순 카드 / 영작 / 객관식 / 그림 카드 / 듣기)
  - `GAME-009` 듣기는 브라우저 Web Speech API(`speechSynthesis`)로 영어 발음을 재생한다 — 오디오 파일 불필요(`src/lib/speech.js`).
- 학생 포털: 게임 선택 → **레벨 선택** → 10문제 플레이 → 정답/해설 → 결과(정확도·시간) → 학습 이력 자동 저장
  (`learning_startGameSession`이 `level`을 받아 `level_tag`로 필터링하고, 한 판 10문제를 무작위로 배정)
- 원장님 [게임관리 > 실행]은 같은 `GameRunner`로 레벨별 미리보기를 제공한다.

### ② 모범 가맹점 공개 메인 `/a/ACE-ENG` 정리

위에서 아래로 흐름을 정리했다.

1. Hero → 학원 소개 → 교육 프로그램
2. **🎮 게임으로 배우는 영어** — 8종 게임 카드(GAME-001→009 순), 레벨 뱃지, 레벨 필터, 카드마다 **바로 체험**
3. **🏆 학원 자체 실시간 TOP 랭킹** — 전체/초등/중등/고등 탭, 참여·정확도·점수, 학생 이름 마스킹
4. **레벨별 무료 체험 · 학원 앱 설치 · 배틀링고 전국 대항전** 카드
5. 상담·문의 → footer

- 공개 랭킹 API: `academySite_getPublicRanking` (인증 불필요, 이름 마스킹)
- 레벨 체험 API: `academySite_getTrialQuiz` / `academySite_checkTrialAnswer` (정답 미노출·서버 채점)
- 카드의 "바로 체험"은 `src/lib/trialLauncher.js` 신호로 하단 체험 모달을 레벨·게임 지정 상태로 연다.

### ③ 원장님 AI 비서 + 관리자 전 메뉴 검증

- AI 비서: `초등/중등/고등/수능 문제 추천` 칩을 입력창 위에 상시 노출. 각 레벨의 게임별 문제 수와 추천 순서를 즉시 답한다.
- 관리자 사이드바 15개 메뉴를 실제 Chromium으로 클릭 검증: **콘솔 에러 0 · 빈 화면 0**, 생성/수정/필터/저장 버튼 동작 확인.
  - `node scripts/verify-admin-v3.mjs` → `/workspace/reports/verify-admin-v3.json`
  - `node scripts/verify-public-v3.mjs` → `/workspace/reports/verify-public-v3.json`
  - 실행 환경: `PLAYWRIGHT_BROWSERS_PATH=... LD_LIBRARY_PATH=<sysroot>/usr/lib/x86_64-linux-gnu`

## 검증

```bash
node scripts/serve-ghpages.mjs 4180 dist   # gh-pages 동작 재현 서버
node scripts/capture-live.mjs              # 라이브 URL 5화면 × 2뷰포트 캡처 + 콘솔 에러 리포트
node scripts/verify-hq-site-link.mjs       # HQ '학원 홈페이지 보기' 버튼 검증 (BASE=<라이브 URL> 로 라이브 검증)
```

## HQ 학원 공개 홈페이지 바로가기

- 본사 화면에서 각 가맹점의 공개 홈페이지(`#/a/{academy_code}`)를 새 탭으로 바로 연다.
  - **Dashboard** 상단 `학원 공개 홈페이지` 카드: `학원 홈페이지 보기`(모범 가맹점 ACE-ENG) + `최근 등록 학원` 행마다 🌐 홈페이지 버튼
  - **학원관리** 목록: `홈페이지` 컬럼에 행마다 🌐 홈페이지 버튼 (공개 / `비공개` / `미설정` 뱃지로 구분)
  - **학원 상세**: 헤더 `홈페이지 보기` 버튼 + `학원 홈페이지` 카드의 공개 경로 `#/a/{academy_code}` 링크
- 공개 여부는 `AcademySiteConfig.published` 기준. 비공개·미설정 학원도 버튼은 항상 노출(누르면 공개 사이트 안내 화면) — HQ가 상태와 무관하게 실제 화면을 확인할 수 있게 한다.
- `src/components/hq/AcademySiteButton.jsx` · `src/lib/academySiteStatus.js`

## V4 — 가맹점 홈페이지 템플릿 10종 · 로고 업로드 · 앱 설치

### ① 템플릿 10종 (`src/lib/academyThemes.js` + `AcademyLuxeSite.jsx`)
단순 색상 교체가 아니라 **히어로 구성 · 타이포그래피 · 카드 질감 · 모서리 · 포인트 컬러**를 테마 단위로 묶었다.

| # | 이름 | 히어로/질감 | 포인트 |
| --- | --- | --- | --- |
| 01 | 모던 네이비 | 네이비 그라데이션 + 스윕, 플랫 카드 | #1E4E8C |
| 02 | 다크 전술 HUD | 블랙 그리드·코너 브래킷·네온 카드 (모노 타입) | 라임 #B6F24A |
| 03 | 로열 골드 | 아이보리 에디토리얼, 골드 룰, 세리프 | #A98437 |
| 04 | 옥스퍼드 버건디 | 버건디 스플릿 히어로 + 페이퍼 파일 카드 | #7B2233 |
| 05 | 에메랄드 포레스트 | 딥 그린 라디얼 + 링 패턴, 소프트 카드 | #0F5C4D |
| 06 | 민트 스카이 | 민트→스카이 그라데이션 + 블롭, 둥근 카드 | #2AA6C9 |
| 07 | 미니멀 모노 | 흑백 헤어라인 + 초대형 타이포 | #111111 |
| 08 | 사이버 퍼플 | 오로라 + 글래스 카드 (다크) | #9B7BFF |
| 09 | 웜 크림 | 크림 바탕 + 테라코타, 프레임형 히어로 | #C1663F |
| 10 | 코랄 선셋 | 코랄→앰버 노을 그라데이션 | #E8543F |

- 원장 `홈페이지 관리`에서 **카드를 누르면 그 테마의 추천 색상까지 적용되고 바로 저장**된다. (토스트로 확인)
- 각 섹션: 히어로 → 소개 → 프로그램 → 8종 게임(레벨별 바로 체험) → 실시간 TOP5 → 무료 체험·앱 설치·전국 대항전 → 상담 → 푸터.
- 미리보기 URL: `#/academy/website/preview`, 공개 URL: `#/a/{academy_code}`

### ② 학원 로고 업로드 (`WebsiteLogoUpload` + `logoImage.js`)
- 파일 선택 → **정사각 256px PNG 로 자동 축소(DataURL)** → 미리보기 + `기본 이니셜로 초기화` 버튼.
- `홈페이지 관리 > 브랜드 설정`과 `학원정보` 두 곳에서 같은 컴포넌트를 쓰고, 저장 시 **Academy 엔티티(로고·대표색)까지 동기화**해
  공개 사이트 헤더/푸터, 학생 홈 사이드바, 원장 대시보드, **동적 PWA 앱 아이콘**이 한 번에 바뀐다.
- iOS 는 `apple-touch-icon` 도 같은 로고로 주입한다.

### ③ 앱 설치
- 공개 사이트 히어로·헤더·모바일 하단 고정 바, 학생 홈 상단 배너에 `우리 학원 앱 설치하기`.
- 매니페스트(`buildAcademyManifest`)의 `name`·`short_name`·`theme_color`·`icons` 가 학원 이름/로고/대표색으로 즉시 생성된다.

### 검증
```bash
node scripts/verify-v4-templates.mjs   # 템플릿 10종·클릭 적용·로고 256px·매니페스트·학생 사이드바 (26 checks)
node scripts/verify-hq-site-link.mjs   # HQ '학원 홈페이지 보기' 버튼 (20 checks)
```

## V5 — 가맹 신청 → 본사 승인 → 자동 사이트 생성 · 주소(슬러그)/도메인 설정

### ① 본사 홈페이지 가맹점 신청 (공개)
- 헤더·히어로·마지막 CTA 의 **`가맹점 신청`** 버튼 → 같은 신청 창(`FranchiseApplyDialog`)이 열린다.
- 입력: 학원명 · 원장님 성함 · 위치(주소) · 전화번호 · 이메일(= 로그인 ID) · 희망 학원 코드(선택).
- 접수되면 `FranchiseInquiry`(`status: NEW`)로 저장되고 **접수번호(FQ-YYYYMMDD-XXXX)** 와 다음 순서를 안내한다.
  - 같은 이메일로 확인 대기 중인 신청이 있으면 중복 접수를 막는다.

### ② 본사 관리자 `가맹신청 관리` (`/hq/franchise-inquiries`)
- 상태 탭(전체/승인 대기/승인 완료/반려) · 검색 · 접수 카드(연락처·희망 주소·메모).
- **`✅ 승인 및 학원 사이트 생성`** 한 번으로:
  1. `Academy` 생성 (`is_published: true`, 기본 테마 색상, `source_inquiry_id`)
  2. `AcademySiteConfig` 생성 (신청서 정보로 채운 **공개 상태** 사이트)
  3. 기본 게임 설정 (GAME-006 활성, 나머지 비활성 — 학원 생성 정책과 동일)
  4. 원장님 계정(`User`) + `AcademyMember(ACADEMY_OWNER)` 준비
  5. 신청 상태 `APPROVED` + 학원 연결 + 감사 로그(`FRANCHISE_APPROVED`, `ACADEMY_CREATED`)
- 승인 직후 결과 창에서 **공개 임시주소 · 원장님 콘솔 링크 · 계정 · 원장님께 보낼 안내 문구**를 원클릭 복사.
  - 예) `.../#/a/gangnam-ace`, `.../#/academy/dashboard?academy=gangnam-ace`
- 희망 주소가 이미 쓰이면 임의로 바꾸지 않고 **대체 코드를 제안**하며, 본사가 확인 후 그 코드로 승인한다.
- `학원관리` 목록·`Dashboard` 에 즉시 나타나고 `🌐 홈페이지` 버튼으로 바로 열린다. Dashboard 상단에는 승인 대기 건수 배너가 뜬다.

### ③ 원장님 `홈페이지 관리 > 🌐 사이트 주소 · 도메인 설정`
- **슬러그(고유 주소)**: `#/a/ACE-ENG` → `#/a/gangnam-ace` 처럼 저장 **즉시** 새 주소로 공개된다.
  - 영문 소문자·숫자·하이픈 3~24자, 예약어(`hq`·`academy`·`admin` 등) 금지, **중복 코드 차단**, 이전 주소는 닫힌다.
- **개인 도메인(선택)**: `ace-english.kr` 같은 도메인을 입력하면 **본사 접수(REQUESTED)** 상태로 저장된다.
  - 화면에 `도메인 구매 → DNS CNAME(henry88587113-tech.github.io) → 본사 확인 → HTTPS 인증서` 4단계 안내를 함께 보여 준다.
  - **자동으로 연결되지 않는다**: 실제 연결은 도메인 구매·DNS 설정·본사 확인이 끝나야 열린다(보통 10분~24시간).
  - 본사는 같은 화면 하단 '개인 도메인 연결 요청'에서 **연결 완료 / 접수 취소**를 처리한다.

### 신규 백엔드 함수
| 함수 | 권한 | 역할 |
| --- | --- | --- |
| `franchise_submitInquiry` | 공개 | 가맹 신청 접수 (중복 대기 차단) |
| `franchise_listInquiries` | HQ | 신청 목록·상태 카운트 |
| `franchise_approveInquiry` | HQ | **승인 → 학원·사이트·게임설정·계정 자동 생성** (코드 중복 시 대체 코드 제안) |
| `franchise_rejectInquiry` | HQ | 반려 + 사유 |
| `academy_changeMyCode` | 원장 | 슬러그 변경 (형식·예약어·중복 검증, 감사 로그) |
| `academySite_setCustomDomain` | 원장 | 개인 도메인 접수/취소 |
| `hq_listDomainRequests` / `hq_setDomainConnected` | HQ | 도메인 요청 목록 / 연결 완료·취소 |

### 데모에서 원장님 링크 확인하기
이 배포판은 실제 로그인 공급자가 없어, 가맹 승인으로 새로 만들어진 원장 계정이 데모 역할 목록에 자동 추가된다.
승인 결과 창의 **원장님 화면으로 열기**(= `#/academy/dashboard?academy={code}`)를 누르면 그 학원 원장 역할로 바뀌어 실제 콘솔을 확인할 수 있다.
(실서비스 연결 시 `DemoAcademyLinkBridge` 는 필요 없고, 실제 로그인 세션으로 대체된다)

### 검증
```bash
node scripts/verify-v5-franchise.mjs   # 신청→승인→사이트→슬러그→도메인 전 과정 (25 checks, 캡처 3장)
```

## V6 — 🎙️ AI 아바타 영어 튜터 (프리미엄 시범)

3D 아바타와 영어로 대화하고, 틀린 문장을 그 자리에서 교정받는 **과금 0원** 튜터입니다.

### 어디에 있나
| 위치 | 경로 / 동작 |
| --- | --- |
| 학생 사이드바 · 홈 | `#/student/tutor` — 메뉴 `AI 아바타 튜터`, 홈 상단 카드 `대화 시작하기` |
| 학원 공개 사이트 | `#/a/ACE-ENG` 체험 섹션의 `🎙️ AI 아바타 영어 튜터` 배너 → 다이얼로그 체험 (가입 없이) |
| 원장님 콘솔 | `#/academy/games` 맨 위 `프리미엄 기능: AI 아바타 튜터` 카드 — **ON/OFF 토글 + 미리보기** |

원장님이 토글을 끄면 학생 메뉴·학생 홈 카드·공개 사이트 배너가 즉시 숨겨지고, 학생이 직접 `/student/tutor` 로 들어오면 "원장님이 꺼 두었습니다" 안내가 나옵니다. (설정은 브라우저 `localStorage` — 시범 배포판 기준, 실서비스에서는 `AcademySiteConfig` 로 옮길 자리)

### 3D 아바타 (`src/components/tutor/TutorAvatar.jsx`)
- `three` (MIT, 프로젝트 의존성) 를 **동적 import** 해 689KB 청크를 필요할 때만 불러옵니다. 외부 CDN·유료 API 호출 없음.
- 말할 때 입(립싱크)·눈 깜빡임·숨쉬기·고개 움직임(마우스 추적) 이 동작합니다.
- **WebGL 미지원·3D 청크 로드 실패 시 같은 디자인의 SVG 인터랙티브 아바타로 자동 폴백** (`data-avatar-mode="svg"`), CSS 키프레임으로 입·눈·호흡이 계속 움직입니다. → 빈 화면·콘솔 에러 0.

### 대화 엔진 (`src/lib/aiTutor.js`) — 과금 0원
- 상황별 시나리오 4종: 자기소개·일상 / 카페·여행 주문 / 중·고등 학교 생활 / 자유 토픽.
- 문법·표현 교정 규칙 40여 개: 불규칙 과거형(`I goed → I went`), 3인칭 -s, be동사, do/does/did, 조동사+to, 나이 표현, `like + 동명사`, 관사, 불가산 명사, 철자, 대문자·마침표 등 → **원문 → 교정문 + 한국어 설명** 카드.
- 교정 결과에 맞춘 다음 영어 질문 + 추천 답변 칩. 대화 턴·교정 건수·오류 없는 문장 수를 화면에 표시.
- 마이크(`SpeechRecognition`) 지원 브라우저는 음성으로, 미지원이면 텍스트·추천 칩으로 답합니다. `speechSynthesis` 로 아바타가 소리 내어 읽고, 음성이 없는 환경에서도 가상 발화 타임라인으로 입이 움직입니다(자막 항상 표시).
- **성우 음성(권장)**: 아바타 목소리는 `https://younggo-voice-api.vercel.app/api/tts`(Edge-TTS, 무료·키 없음)에서 MP3 로 받아 재생합니다 — 영어 `en-US-AvaMultilingualNeural`, 한국어 안내 `ko-KR-SunHiNeural`. 120자(문장 경계) 분할 + 다음 문장 병렬 prefetch, 공용 `<audio>` 1개 재사용(모바일 자동재생 unlock), 문장별 Blob 24개 LRU 캐시. 첫 문장 9초·이후 20초 타임아웃이나 네트워크 오류면 **브라우저 내장 음성으로 즉시 자동 폴백**해 아바타가 먹통이 되지 않습니다. 화면 뱃지가 실제 엔진(`🎙 성우 음성` / `🔊 브라우저 음성(자동 폴백)`)을 표시합니다. (`src/lib/voiceTts.js` · `src/lib/tutorSpeech.js`)
- 화면에 사실대로 표기: **"과금 0원 내장 엔진 동작 중 · Gemini Live API 키 연결 슬롯 준비됨"**. 외부 엔진은 `externalEngineAdapter()` 한 곳만 교체하면 붙습니다(키는 브라우저에 저장하지 않음 — 서버 프록시 전제).

### 라이선스
- 3D 는 [three.js](https://threejs.org)(MIT) 만 사용하고, 음성인식은 브라우저 내장 Web Speech API, 성우 음성은 무료 Edge-TTS 프록시(`younggo-voice-api`, 오픈소스 edge-tts)입니다. 유료 아바타·LLM API 호출은 0회입니다.
- MIT 고지 의무는 `docs/THIRD_PARTY_NOTICES.md` 에 정리했습니다. **상업 판매 전** 앱 푸터나 배포 패키지에 이 고지를 노출해야 합니다.

### 검증
```bash
BASE=local node scripts/verify-v6-ai-tutor.mjs   # 로컬 dist 21 checks + 캡처 6장
node scripts/verify-voice-api.mjs                # 성우 음성 연동 18 checks (LIVE=1 이면 실제 라이브)
node scripts/verify-v6-ai-tutor.mjs              # 라이브 URL
```
- 학생 메뉴 진입 → 아바타 렌더 → `I goed to school yesterday.` 입력 → 교정 카드(`I went to school yesterday.` + 불규칙 동사 설명) + 아바타 응답 → 3D 차단 시 SVG 폴백 → 원장님 OFF 안내 → 공개 사이트 체험 → 원장님 토글·미리보기 → 모바일 390px 넘침 없음 → **콘솔 에러 0** (21 checks)
- 캡처: `battlelingo/captures/younggo-academy/v6-ai-tutor.png`, `v6-ai-tutor-correction.png` (+ `v6-ai-tutor-public.png`, `v6-ai-tutor-admin.png`)

## V7 — 🏢 본사(HQ) AI 비서 · 📱 학부모 1초 결석 사유 응답 · 📲 PLAYON 앱 설치

### ① 본사 AI 비서 (`HqAiAssistant` + `src/lib/hqAiAssistant.js`)
- 본사 헤더의 사용자 정보 앞에 **`✨ AI 비서`** 버튼 (원장님 화면과 같은 위치·같은 스타일).
- 외부 LLM 호출 없이 **내장 명령 파서**로 현재 본사 데이터를 즉시 요약한다 → **과금 0원** (외부 LLM 키 연결 슬롯만 안내).
- 추천 칩 5개는 드로어 하단에 **상시 노출**되고, 답변마다 바로가기 버튼이 붙는다.

| 칩 | 답변 | 바로가기 |
| --- | --- | --- |
| 승인 대기 가맹점 | `FranchiseInquiry` NEW 목록(원장명·연락처·신청 시점) | 가맹신청 관리 |
| 개인 도메인 요청 | `AcademySiteConfig.custom_domain_status = REQUESTED` 목록 | 학원관리 |
| 전체 학원·학생 요약 | 활성 학원 수·재원 학생 수·**오늘 학습률 TOP 3 학원** | 통계 / 학생관리 |
| 초중고·수능 문항 현황 | 레벨별·게임별 문항 수 | 문제관리 |
| 최근 7일 미접속·비공개 학원 | 7일간 학습 기록 없음 + 홈페이지 비공개·미설정 학원 | 학원관리 / 통계 |

- 학습률 = **오늘 한 번이라도 게임을 완료한 재원 학생 / 재원 학생 수** (Asia/Seoul 기준).

### ② 학부모 1초 결석 사유 응답 (통신비 0원 · 앱 설치 0)
- 원장님 `출석관리`에서 **결석 처리 · 보강 발급**을 하면 학부모 안내 문구 아래에 1초 응답 링크가 자동으로 들어간다.
  ```
  https://.../#/p/absence?code={학원코드}&student={학생id}&date={YYYY-MM-DD}
  ```
- 학부모는 로그인 없이 링크만 누르면 **"OOO 학생 오늘 결석 사유"** 화면이 열리고, `🤒 아픔/병원` · `🚗 가족 일정` · `📚 타 일정/기타` 중 **하나만 탭하면 즉시 저장**된다. 메모(선택)를 덧붙이거나 사유를 바꿀 수 있다.
- 저장된 사유는 **원장님 출석관리 행**(상태 뱃지 아래)과 상단 `학부모 1초 결석 사유 응답 N건` 배너, 그리고 **원장님 AI 비서**의 `결석 사유 응답 모아보기` · `결석생 보강 현황`에 바로 표시된다.
- 출석관리 학생별 메뉴에 **`학부모 1초 응답 링크 복사`** — 링크만 카톡·문자로 보낼 때 사용.
- 보강 다이얼로그 안에 링크 박스(`링크만 복사` · `미리 열어보기`)가 함께 표시된다.

### 신규 백엔드 함수
| 함수 | 권한 | 역할 |
| --- | --- | --- |
| `absence_getContext` | 공개 | 링크 진입 정보(학원명·학생 이름·날짜·기존 사유)만 반환 |
| `absence_submitReason` | 공개 | 사유 저장/변경 (학원·학생·날짜 검증, 60일 이내, 메모 200자) |
| `absence_listResponses` | 원장·관리자·담당강사 | 날짜별 사유 모아보기 (강사는 담당 반만) |

- 저장 위치: `AbsenceReason` 엔티티 (`academy_id`, `student_id`, `attendance_date`, `reason_code`, `memo`, `submitted_at`).
- `attendance_listDaily` 응답에 학생별 `attendance.parent_reason` 과 `summary.parent_reason_count` 를 추가했다 (출석 현황은 그대로, 사유만 덧붙임).
- 링크 생성은 서버(`src/server/shared/absenceReply.ts`)와 화면(`src/lib/absenceLink.js`)이 같은 규칙을 쓴다. 현재 주소에서 유도하므로 **GitHub Pages 기본 주소와 개인 도메인 모두에서 맞는다**.

### ③ 본사(공개 홈) PLAYON 앱 설치 (`PlayonAppInstall` + `usePlayonManifest`)
- 공개 홈 히어로에 **`📱 PLAYON 앱 설치`** 버튼, 헤더(데스크톱 `앱 설치`, 모바일 메뉴 `📱 PLAYON 앱 설치`).
- 공개 페이지(`/`, `/features`, `/demo`, `/contact`)는 **PLAYON 이름·로고의 기본 매니페스트**를 진입 시점에 주입한다.
  | 항목 | 값 |
  | --- | --- |
  | 앱 이름 / 짧은 이름 | `PLAYON — 게임으로 배우는 학원 플랫폼` / `PLAYON` |
  | 테마 / 배경 | `#4F46E5` / `#ffffff` · `display: standalone` · `orientation: portrait` |
  | 아이콘 | `playon-icon-192.png` · `playon-icon-512.png` · `playon-icon-maskable-512.png` |
  | iOS | `apple-touch-icon` 도 같은 아이콘 (정적 `index.html` + 동적 주입 둘 다) |
- 설치 모달: PLAYON 폰 미리보기 → **설치 정보(앱 이름·테마)** → 안드로이드/iOS 탭별 4단계 → `설치 링크 복사` · `지금 설치`(beforeinstallprompt 지원 시 네이티브 설치) / 미지원 시 `설치 방법 보기` + 안내 문구.
- 학원별 앱(`AcademyAppInstall`, `#/a/{학원코드}`)과 같은 헬퍼(`pwaInstall.js`)를 쓰되, 학원 코드 없이 본사 기본값으로 동작한다.
- 아이콘은 `public/playon-mark.png`(675×525) 를 정사각으로 여백 합성해 생성했다 (`playon-icon-192/512/maskable-512`).

### 실제 화면에서 확인 (라이브 검증)
- 본사 AI 비서 드로어 + 5개 칩 응답 → 캡처 `battlelingo/captures/younggo-academy/v7-hq-ai.png`
- **본사 홈 `📱 PLAYON 앱 설치` → 설치 안내 모달(아이폰/안드로이드 단계·매니페스트 확인) → 캡처 `v7-playon-app-install.png`**
- 결석 처리 → 학부모 링크 → `🤒 아픔/병원` 탭 저장 → 원장님 출석관리 행·AI 비서 반영 → 캡처 `battlelingo/captures/younggo-academy/v7-parent-absence-reply.png`
- 검증 스크립트: `node scripts/verify-v7-hq-ai-absence.mjs` (라이브) / `BASE=local node scripts/verify-v7-hq-ai-absence.mjs` (로컬 dist)
- 주요 라우트 스모크(콘솔 에러·390px 넘침): `node scripts/smoke-v7.mjs`
- **데모 한계**: 데이터가 브라우저 `localStorage` 시드이므로, 부모 링크를 **원장님과 같은 브라우저**에서 열면 사유가 바로 보인다. 다른 기기(실제 학부모 폰)에서 열려면 Firebase 등 실제 DB 연결이 필요하다.

## V8 — 🔥 플레이온 전용 Firebase 실서버 연동 (다기기 공유 저장)

데모용 `localStorage` 를 넘어, **플레이온 전용 Firebase 프로젝트(`playon-academy`, Spark 무료)** 의 Cloud Firestore 에
실제로 저장되도록 연결했습니다. 배틀링고 프로젝트·저장소는 건드리지 않았습니다.

- **Firestore 실DB**: 서울 리전(`asia-northeast3`) · 첫 가동 시 모범 가맹점(ACE-ENG)·900문항·8종 게임·학생/학습기록을 **1회 자동 시드**
- **Authentication**: 이메일/비밀번호 · Google · 익명(공개 페이지 자동 세션) — 실제 원장/본사 로그인 모드 동작
- **보안 규칙 배포**: 읽기 공개(학원 공개 사이트·학부모 응답), 쓰기는 Firebase 세션 필요
- **다기기 공유**: 가맹 신청 → 본사 승인 → 학원 공개 사이트 → 학부모 1초 결석 사유가 **다른 기기·시크릿 창에서도 저장·조회**된다
- **가까운 실시간**: 본사 `가맹신청 관리`·원장님 `출석관리`·학부모 응답 페이지가 8~15초 간격으로 조용히 새로고침
- 데모 역할 전환 배지는 `LIVE DEMO` 로 바뀌고, 열면 `Firestore 실서버 연결됨` 이 표시됩니다.

자세한 구조·로그인 모드·무료 한도·규칙은 **`docs/FIREBASE.md`** 참고.
검증: `node scripts/verify-v8-firebase-live.mjs` (라이브) / `BASE=local node scripts/verify-v8-firebase-live.mjs` (로컬 dist)

## 남은 연동 과제

1. **8종 게임 엔진** — 자체 `GameRunner` 엔진으로 8종 모두 플레이된다. 배틀링고 실서비스 엔진과 점수·랭킹을 연동하려면 API 연결이 남아 있다. (듣기는 TTS로 동작하며, 원어민 오디오 파일을 넣으면 그대로 재생)
2. **결제(Stripe/Toss)** — 결제 시크릿이 없어 "설정 누락"으로 안전하게 실패하도록 처리. 실 결제는 서버리스 함수 + 시크릿 설정 후 사용.
3. **보안 규칙 세분화** — 지금은 "세션 있는 사용자 = 쓰기 가능". 원장/본사만 쓰도록 역할(커스텀 클레임) 기준으로 좁히는 작업이 남아 있다.

## 문서

- `docs/ARCHITECTURE.md` — 도메인/권한/테넌시 구조
- `docs/ROLE_MATRIX.md` — 역할별 권한 매트릭스
- `docs/TENANCY_SECURITY.md` — 멀티테넌시 보안 규칙
- `docs/FIREBASE.md` — 플레이온 전용 Firebase(playon-academy) 실서버 연동 · 보안 규칙 · 무료 한도
- `docs/CSV_CONTRACT.md` — CSV 문제 업로드 규격
- `docs/THIRD_PARTY_NOTICES.md` — 오픈소스 라이선스 고지

## V9 — 📄 학원 관계자용 원페이지 소개서 (`#/intro`)

학원 원장님·관계자에게 **카톡/메일로 링크만 보내면 되는** 원페이지 브로슈어입니다. 기존 페이지·기능은 건드리지 않고 화면만 추가했습니다.

- **주소**: `https://henry88587113-tech.github.io/younggo-academy/#/intro`
- **구성**: 핵심 메시지 → 큰 CTA 4종(본사 홈 · 모범 가맹점 · 3D 튜터 · 무료 가맹 신청) → 숫자 요약 → 원장님 5대 고충 카드 → 도입 3단계 → 마지막 CTA
- **가맹 신청**: 소개서 안에서 `FranchiseApplyDialog` 가 바로 열린다(페이지 이동 없음). 본사 홈은 `/#/?apply=1` 로 들어와도 같은 창이 열린다.
- **튜터 체험**: `/student/tutor` 는 로그인·학생 권한이 필요하므로, 소개서에서는 **`/intro/tutor`** 로 연결해 로그인 없이 `AiTutorPanel` guest 모드를 보여 준다.
- **공유 미리보기**: `index.html` 에 OG/Twitter 태그 + `public/og-playon-intro.png`(1200×630) — 카톡·메일 미리보기 카드가 뜬다. 이미지 재생성은 `python3 scripts/make-og-intro.py`.
- **검증**: `node scripts/verify-v9-intro.mjs` (라이브) / `BASE=local node scripts/verify-v9-intro.mjs` (로컬 dist) — 1440×900·390×844 렌더, 가로 오버플로 0, 콘솔 에러 0, CTA 5종 클릭 이동, `/?apply=1`, OG 태그·이미지 200, 소개서에서 DEMO 배지 숨김까지 26개 항목.
- **캡처**: `battlelingo/captures/younggo-academy/v9-intro-desktop.png` · `v9-intro-mobile.png` · `v9-intro-tutor.png` · `v9-intro-apply-dialog.png`

## V10 — ✉️ 가맹 승인 자동 메일(EmailJS) · 🔑 본사 관리자 접속 번호

가맹 승인 한 번으로 **원장님 이메일로 승인 안내 메일이 자동 발송**됩니다. 구글 로그인 없이 **본사 관리자 접속 번호**로 HQ 화면에 들어갈 수도 있습니다.

### 1) 가맹 승인 → 원장님 승인 안내 메일 자동 발송
- 본사 `가맹신청 관리`(`#/hq/franchise-inquiries`)에서 **✅ 승인** → 학원 사이트·임시주소·원장님 계정이 만들어지고, 곧바로 **EmailJS REST API**(`POST https://api.emailjs.com/api/v1.0/email/send`)로 원장님 이메일에 안내 메일이 나갑니다.
- 메일 본문: 학원명 · 승인 완료 안내 · **학원 공개 홈페이지 주소**(`#/a/{코드}`) · **원장님 관리자 페이지 주소**(`#/academy/dashboard`) · **로그인 안내**(Gmail 은 `Google로 로그인`, 그 외 이메일은 `회원가입`으로 비밀번호 설정 → 본인 학원 계정에 자동 연결) · 초기 설정 5분 안내.
- 승인 완료 카드와 승인 결과 창에 **`승인 메일 재발송`** 버튼이 있고, 신청서에 마지막 발송 결과(`approval_email_status` · `sent_at` · `error`)가 남습니다.
- **발송 실패해도 업무는 계속**: 실패 사유(Service/Template/Public Key·Gmail 연결·한도)를 화면에 그대로 보여 주고 **`Gmail 작성 창으로 바로 보내기`** 폴백 버튼을 띄웁니다.

### 2) 자동 메일 설정 (EmailJS) — 실키 3개가 기본값으로 들어 있음
- **성헌님 EmailJS 무료 계정의 실키 3개(`service_playon` · `template_ppds46d` · `QHU46Fkq987mj1Tp9`)가 빌드 기본값**으로 들어 있어, 별도 입력 없이 승인 즉시 실제 발송됩니다. (EmailJS Public Key 는 브라우저용 공개 키입니다.)
- `가맹신청 관리` 상단 **`자동 메일 설정 (EmailJS)`** 패널에서 값을 보고 고쳐 저장하거나 **테스트 메일 보내기**로 바로 확인할 수 있습니다.
- 저장 위치: Firestore `hq_settings/emailjs` + 브라우저 `localStorage`(폴백). **우선순위는 저장값 > 브라우저 저장값 > 빌드 기본값** — 화면에서 저장한 값이 항상 이깁니다. 다른 PC·휴대폰에서도 같은 설정으로 발송됩니다.
- 발급 순서 안내가 화면에 그대로 있습니다: ① emailjs.com 가입(무료) → ② Email Services 에서 Gmail 연결 → ③ Email Templates 생성 → ④ Account 의 Public Key 복사.
- 무료 플랜: **월 200통 · 0원 · 카드 등록 없음**(템플릿 2개). 한도를 넘으면 발송만 멈추고 추가 요금은 없습니다.
- 템플릿 변수: `{{to_email}}` `{{to_name}}` `{{academy_name}}` `{{academy_code}}` `{{site_url}}` `{{admin_url}}` `{{login_email}}` `{{subject}}` `{{message}}` (본문은 `{{message}}`, 제목은 `{{subject}}`)

### 3) 본사 관리자 접속 번호 + 본사 이메일 자동 인식
- 로그인 전(`#/login`) 또는 본사 권한이 없을 때 보이는 차단 화면에 **관리자 접속 번호 입력칸**이 있습니다. 번호가 맞으면 **본사 슈퍼관리자(`hq` · `u_hq_admin`) 세션**으로 바뀌어 `#/hq/dashboard`·`#/hq/franchise-inquiries`가 바로 열립니다.
- 번호는 평문으로 저장하지 않고 **SHA-256 해시 비교**만 합니다(`src/lib/hqPin.js`).
- 본사 관리자 이메일 화이트리스트(`src/lib/hqEmails.js`): `hq@playon.kr`, `henry88587113@gmail.com`, `henry7113@gmail.com`
  - `auth_getHQContext` 판정(`hqAuth.ts`)이 이 목록을 **EMAIL_WHITELIST** 로 통과시키므로, User 문서 role 이 아직 `user` 여도 HQ 가 열립니다.
  - 실제 로그인(`linkRealUser`) 시 본사 이메일이면 **role `admin` 으로 생성·자동 승격**하고, 같은 이메일의 기존 원장 문서가 있으면 **새 문서를 만들지 않고 `auth_uid` 만 연결**해 학원 원장 권한이 유지됩니다.

### 4) 검증
- `node scripts/verify-v10-auto-email.mjs` — 로컬 dist: 관리자 번호 진입 · 설정 패널 · 테스트 발송(Mock)
- `BASE=https://henry88587113-tech.github.io/younggo-academy node scripts/verify-v10-auto-email.mjs` — 라이브: 가맹 신청 → 승인 → **자동 메일 요청 본문(7개 변수·주소)** 검사 → 재발송·실패·Gmail 폴백
- `node scripts/verify-v10-hq-whitelist.mjs` — 본사 이메일 화이트리스트(실로그인 세션 시뮬레이션) · 일반 계정 차단
- `node scripts/test-hq-emails.mjs` — 화이트리스트 · role 승격 · `auth_uid` 연결 단위 테스트
- 캡처: `battlelingo/captures/younggo-academy/v10-hq-pin.png` · `v10-auto-email-settings.png` · `v10-auto-email-sent.png` · `v10-auto-email-failed.png` · `v10-hq-whitelist.png`
- 라이브 검증으로 만들어진 테스트 신청/학원(본사 `가맹신청 관리`·`학원관리`에서 확인): `메일검증 영어학원 86808`(`mail-verify-86808`), `메일검증 영어학원 17074`(`mail-verify-17074`) — 검증용이므로 필요 없으면 본사에서 정리하면 됩니다.
- 라이브 검증 중 EmailJS 실발송은 **Mock(가로채기)** 으로 처리해 실제 수신함으로 나가지 않습니다.

## V11 — 👩‍🏫 사람 선생님 아바타 + 실시간 Gemini 티키타카

튜터의 기본 아바타를 **도형 3D 캐릭터 → 사람 선생님 사진 아바타**로 바꾸고, 대화 엔진을
**Google Gemini `gemini-3.5-flash-lite`**(무료 키)로 연결했습니다. 키가 없거나 한도를 넘으면
기존 내장 규칙 엔진(과금 0원)으로 자동 폴백하므로 대화가 끊기지 않습니다.

### 1) 사람 선생님 아바타 (`src/components/tutor/HumanTutorAvatar.jsx`)
- 사진: `public/tutor-ava-human.png` (1024×1536, 스튜디오 조명·정면 미소·상반신·깔끔한 회색 배경).
  생성: `images "Photorealistic studio portrait of a friendly, bright female English teacher …" --out younggo-academy/public/tutor-ava-human.png`
- 기본은 **무조건 사람 선생님**. 아바타 우측 상단 `3D` 버튼으로 기존 도형 3D(`TutorAvatar.jsx`)를 토글로만 켤 수 있고, 선택은 `localStorage`(`playon_tutor_avatar_mode_v1`)에 저장됩니다.
- 사진이 `object-cover` 로 잘려도 입 위치가 어긋나지 않도록, 표시 영역을 계산해 입·광원 오버레이를 배치합니다(세로가 짧은 화면에서는 입이 이름표 위 54% 지점에 오도록 사진을 위로 당깁니다).
- 말할 때: 입 주변 그림자가 TTS 음성 에너지(`energyRef`)에 맞춰 열렸다 닫히고(립싱크), 얼굴 뒤 따뜻한 빛 번짐 + 하단 음성 파형(이퀄라이저)이 함께 움직입니다.
- 대기할 때: 5.6초 주기 미세 숨쉬기. 상태 배지 `듣는 중…` / `생각 중…` / `말하는 중…` / `준비됨` + `LIVE AI` 표시. 듣는 중에는 테두리 펄스. `prefers-reduced-motion` 이면 애니메이션 정지.

### 2) 실시간 Gemini 티키타카 (`src/lib/geminiTutor.js`)
- 엔드포인트: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`
  - 신규 무료 키에서 `gemini-2.5-flash-lite` 는 **404**(`no longer available to new users`) → 반드시 `gemini-3.5-flash-lite`.
- 응답은 `responseMimeType: application/json` + `responseSchema` 로 강제:
  `{ reply_en, reply_ko, praise_ko, correction:{ has_issues, corrected, issues[{from,to,why_ko}], tip_ko }, chips[] }`
  - `reply_en` = 영어 회화 답변(항상 질문으로 끝내 티키타카 유지), `correction.issues[].why_ko` = 한국어 설명, `corrected` = 자연스러운 문장.
- 대화 맥락은 최근 10턴을 `user`/`model` 로 넘겨 이어서 대화합니다.
- **키 보안**: 키는 소스·빌드 번들에 넣지 않습니다(번들 검사: `dist` 전체에서 키 문자열 0건).
  저장 위치 = Firestore `hq_settings/gemini` + 이 브라우저 `localStorage`. 우선순위는 Firestore > 브라우저.
  화면에는 항상 마스킹(`AQ.A••••EAqg`)만 보입니다.
- **설정 UI**: 튜터 화면 좌측 `Gemini API 키 설정` → 모달에서 키 입력 · `연결 테스트` · `저장`.
  저장 시 브라우저와 Firestore 에 동시에 기록해 다른 기기에서도 같은 키를 씁니다.
- **폴백**: 키 없음 · 429(하루 500회) · 5xx · 네트워크 오류면 내장 엔진으로 답하고, 그 사실을 한국어 안내로 화면에 띄웁니다. 503·429·500은 0.7s·1.6s 간격으로 최대 3회 재시도합니다.
- 무료 등급: **하루 500 요청 · 과금 0원**(카드 등록 없음). 한도 초과 시 자동으로 내장 엔진.

### 3) 📞 실시간 음성 대화(통화) 모드 — 손 안 대고 말로만
- 아바타 바로 아래 **`📞 실시간 음성 대화 시작`** 버튼 하나로 시작, 통화 중에는 **`🔴 대화 종료`**.
- 완전 자동 루프: ① 선생님이 현재 시나리오 첫 인사를 TTS로 말함 → ② 0.3초 뒤 자동으로 마이크 ON(`🎙️ 선생님이 듣고 있어요... 말씀하세요`, 아바타 배지 `듣는 중…`) → ③ 말이 끝나면(`onresult` 최종 결과) 입력창을 거치지 않고 **곧바로 Gemini 로 자동 전송** → ④ 영어 답변을 즉시 TTS 로 읽고, 교정이 있으면 화면 카드와 함께 **짧은 한국어 팁을 이어서 음성으로**(끌 수 있음) → ⑤ TTS 가 끝나면 0.3초 뒤 **다시 자동으로 마이크 ON** …
- 상태 배지는 `🔊 선생님이 말하고 있어요` / `🎙️ 선생님이 듣고 있어요... 말씀하세요` / `🤔 선생님이 생각하고 있어요` / `⏸ 잠시 멈췄어요` 로 실시간 표시하고, 인식된 문장은 `들린 말` 로 보여 줍니다.
- 모바일 호환: `primeSpeech()` 로 **첫 버튼 클릭(사용자 제스처) 안에서** `speechSynthesis` 와 마이크를 깨워 iOS·Android 자동재생 차단을 피합니다. `SpeechRecognition`/`webkitSpeechRecognition` 이 없으면 화면에 한국어 안내를 띄우고, 마이크 권한 거부(`not-allowed`)·마이크 없음(`audio-capture`)이면 통화를 정리하고 안내합니다. 3회 연속 무음이면 `다시 듣기` 버튼으로 멈춰 사용자가 이어 갈 수 있습니다.
- 통화를 끊은 뒤 늦게 도착한 답변은 화면에만 남기고 소리는 내지 않습니다.

### 4) 검증
```bash
BASE=local node scripts/verify-v11-human-tutor.mjs   # 로컬 dist
node scripts/verify-v11-human-tutor.mjs              # 라이브 URL
```
- 26 checks: 아바타 사진 로딩(1024×1536) · 상태 배지 · `실시간 Gemini 연결됨` 표시 · 1턴 Gemini 답변(GEMINI 배지) · 한국어 교정 카드 · 영어 질문(티키타카) · 말하는 중 립싱크 · 2턴 이어짐 · 키 설정 모달(마스킹·모델명) · 데스크톱 가로 오버플로 0 · 모바일 390px 오버플로 0 · 콘솔 에러 0 · `#/student/tutor` 비로그인 보호.
- 캡처: `battlelingo/captures/younggo-academy/v11-human-tutor-desktop.png` · `v11-human-tutor-mobile.png` (+ `v11-human-tutor-avatar.png` · `v11-human-tutor-speaking.png` · `v11-human-tutor-key-modal.png` · `v11-human-tutor-report.json`)

```bash
BASE=local node scripts/verify-v11-call.mjs   # 통화 모드(모의 STT) 로컬
node scripts/verify-v11-call.mjs              # 통화 모드 라이브
```
- 25 checks: 시작 버튼 → 인사 TTS → 자동 마이크(`듣는 중`) → 모의 STT 자동 전송 → Gemini 답변·교정 카드 → 자동 재청취 루프 → 2턴째 자동 진행 → `🔴 대화 종료` 후 자동 인식·전송 없음 → STT 미지원 브라우저 안내 → 데스크톱/모바일 콘솔 에러 0·오버플로 0.
- 캡처: `v11-call-desktop.png` · `v11-call-desktop-listening.png` · `v11-call-desktop-turns.png` · `v11-call-mobile.png` · `v11-call-mobile-panel.png` · `v11-call-report.json`

### 5) 남은 일
- Firestore 규칙이 `signedIn()` 이면 모든 쓰기를 허용하므로, 정식 오픈 전 `hq_settings` 는 **본사 관리자만 쓰기**로 조이고 키 설정을 본사 화면으로 옮기는 것을 권장합니다.
- 무료 키를 브라우저가 직접 호출하는 구조라 키가 네트워크에 노출됩니다(무료 등급·과금 0원 전제). 유료 키로 바꾸면 서버 프록시로 옮겨야 합니다.

## V12 — 📲 원장님 · 학생 · 공개 홈페이지 헤더의 앱 설치 버튼

앱 설치(PWA) 진입점이 화면 안쪽에만 있어 찾기 어렵다는 지적에 따라, 세 헤더 상단에 **`📲 앱 설치`** 버튼을 상시 노출했습니다.

- `src/components/academy/AcademyHeader.jsx` — 원장님 콘솔(`#/academy/*`) 우측 상단, AI 비서 왼쪽. 학원 이름·코드·로고·대표색이 그대로 들어간 설치 안내 모달이 열립니다.
- `src/components/student/StudentHeader.jsx` — 학생 포털(`#/student/*`) 우측 상단, 프로필 앞. 같은 모달.
- 공개 학원 홈페이지(`#/a/:slug`) — 상단 고정(sticky) 헤더의 `앱 설치` 버튼을 **모바일에서도 노출**(기존에는 `sm` 이상에서만 보이고, 모바일은 하단 고정 설치 바만 있었음). 모바일 하단 고정 설치 바는 그대로 유지.
- 버튼은 `AcademyAppInstall` 의 `variant="header"`(컴팩트 알약) 를 쓰고, 390px 폭에서도 가로 넘침이 없도록 패딩·글자 크기를 반응형으로 줄였습니다.
- 검증: 로그인 없이 두 헤더를 렌더하는 임시 화면(`#/dev-headers`)으로 1440·390 레이아웃과 설치 모달 열림을 확인한 뒤 그 화면은 제거했습니다(배포본에는 없음). 공개 홈페이지 헤더는 라이브에서 확인.
- 캡처: `battlelingo/captures/younggo-academy/v11-headers-desktop.png` · `v11-headers-mobile.png` · `v11-headers-*-modal.png`

## V13 — 👩‍🏫 본사·가맹점 메인 전면 배치 · 공개 체험 5회 제한 · 이용 이력(원장님/HQ)

'사람 선생님 AI 실시간 음성 프리토킹'을 사이트 첫 화면의 핵심 기능으로 올리고, 공개 체험은 5회로 제한하며, 누가 몇 번 했는지 원장님·본사가 볼 수 있게 했다.

### 1) 전면 배치 (히어로 최상단)
| 위치 | 화면 | 내용 |
| --- | --- | --- |
| 본사 공개 홈 | `/#/` · `TutorSpotlightSection.jsx` | 히어로 CTA `👩‍🏫 AI 선생님 대화` + 히어로 **바로 아래 전면 배너**(사람 선생님 사진·대화 말풍선 미리보기·`📞 실시간 음성 대화 체험하기`·과금 0원/1분 체험 칩) |
| 학원 관계자 소개서 | `/#/intro` · `IntroPage.jsx` | `무료 가맹점 신청` **바로 아래** 전체 폭 튜터 CTA(사진 + `LIVE` + `📞 체험`) — 첫 화면 안에 노출 |
| 가맹점 공개 홈 | `/#/a/:slug` · `AcademyTutorSection.jsx` | 히어로 **바로 아래** `👩‍🏫 우리 학원 원어민 AI 선생님과 실시간 영어 프리토킹` 배너 + `📞 지금 말로 대화해 보기` → `#/intro/tutor?academy=학원명&code=학원코드` · 상단 메뉴 `AI 튜터`(lg) |
- 10종 테마 공통: 모든 템플릿이 `AcademyLuxeSite` 하나로 그려지므로 배너도 한 곳에서 테마 토큰(포인트 컬러·카드 질감·다크/라이트)을 그대로 따른다.
- **원장님 OFF 존중**: `useAiTutorSetting(academy.id)` 가 꺼짐이면 가맹점 메인 배너·메뉴가 통째로 사라진다(기본 ON). `#/academy/games` 의 기존 스위치와 같은 값을 공유.
- 체험 화면(`IntroTutorPage`)은 `?academy=&code=` 를 읽어 **학원 이름으로 튜터를 열고**, 돌아가기 링크도 그 학원 사이트로 바뀐다.

### 2) 공개 체험 5회 제한 (`src/lib/aiTutor.js` · `AiTutorPanel.jsx`)
- 비로그인 체험(`variant="guest"` — `#/intro/tutor`, 가맹점 홈페이지 체험)은 **5턴**까지. `localStorage.playon_ai_tutor_guest_trial_v1` 에 누적 저장(브라우저별).
- 화면 상단에 `🎟 남은 무료 체험: X / 5회` 배지(남은 2회 이하는 주황, 0회는 빨강).
- 5회를 채우면: 입력창·마이크·`📞 실시간 음성 대화 시작` 잠금 + **🎉 무료 체험 5회가 완료되었습니다!** 카드(`📝 가맹 문의` → `#/contact`, `🏫 학원 찾기` → `#/a/ACE-ENG`).
- **통화 중** 5회에 도달하면 영어 답변 뒤 `무료 체험 5회를 모두 썼어요…` 한국어 마무리 멘트를 읽고 통화를 끊는다.
- 제한 없음: 학생 로그인(`#/student/tutor`, `variant="page"`), 실제 로그인 세션(`user.is_real_session`), 원장님 미리보기(`variant="preview"` — `#/academy/games`, `#/academy/ai-tutor` 테스트 패널).
- 원장님이 자기 브라우저로 공개 체험을 다 써 버렸다면 `#/academy/ai-tutor` 의 **이 브라우저 체험 횟수 초기화** 버튼으로 5회로 되돌린다.

### 3) 이용 이력 — `tutor_usage_logs` (Firestore + localStorage 폴백)
`src/lib/tutorUsageLog.js`
- 튜터에서 **사용자 발화 1턴마다** 기록. 같은 사람(이메일 · 학원 · 구분)은 **문서 1개에 `turns_count` 누적**(문서 ID = `source__academy__사람` 규칙) — 새 줄이 계속 쌓이지 않는다.
- 필드: `user_name`(비로그인 `체험 방문자`) · `user_email`(비로그인 `-`) · `academy_code` · `academy_name`(본사 진입은 `HQ-OPEN`/`본사 공개체험`) · `source_type`(`student`/`academy_guest`/`hq_guest`) · `turns_count` · `day_turns` · `last_topic` · `last_used_at` · `visitor_id`.
- 실서버가 아니거나 쓰기가 실패하면 이 브라우저에 쌓아 두고 표에 `이 브라우저` 로 표시한다(원장님·본사 화면에서 읽을 때 합쳐서 보여 줌).
- 원장님 화면 `#/academy/ai-tutor`: 요약(우리 학원 총 대화·오늘 이용자·오늘 대화·누적 이용자) → ON/OFF → 5회 제한 안내(이 브라우저 남은 횟수·초기화) → **우리 학원 이용 기록 표**(이름/이메일/구분/대화/오늘/마지막) → 제한 없는 테스트 패널. 원장님 미리보기 턴은 집계에서 제외.
- 본사 화면 `#/hq/ai-tutor`: 전체 학원 + 본사 공개 체험 요약(총 대화 턴수, 오늘 이용자, **오늘 대화량 vs Gemini 무료 한도 500회 참고치**, 참여 학원) · **학원별 필터 + 구분 필터 + 이름/이메일 검색** 표.
- 사이드바 메뉴: 원장님 `게임관리` 아래 **`AI 튜터`**(`#/academy/ai-tutor`), 본사 `게임관리` 아래 **`AI 튜터`**(`#/hq/ai-tutor`).

### 4) 검증
```bash
BASE=local node scripts/verify-v13-tutor-front.mjs    # 배치·이동·원장님 OFF (36 checks)
node scripts/verify-v13-tutor-front.mjs               # 라이브

BASE=local node scripts/verify-v13-tutor-usage.mjs    # 5회 제한·이용 이력·HQ/원장님 표 (41 checks)
node scripts/verify-v13-tutor-usage.mjs               # 라이브
```
- 배치: 본사 홈 히어로 CTA·전면 배너(사진 1024×1536)·소개서 첫 화면 CTA·가맹점 배너 → 클릭 시 `#/intro/tutor` 이동, 원장님 OFF → 배너 숨김/다시 ON → 복귀, 데스크톱 1440·모바일 390 콘솔 에러 0·가로 넘침 0.
- 5회 제한: 배지 5→0, 5턴 답변, 완료 카드·가맹 문의/학원 찾기, 입력창·통화 버튼 잠금, localStorage `{"used":5}`, 6번째 시도 차단.
- 이력: 공개 체험 5턴 → HQ 표에 `체험 방문자 · 본사 체험 · 5회`, 가맹점 체험 1턴 → 원장님 표·HQ 학원 필터에 표시.
- 캡처: `battlelingo/captures/younggo-academy/v13-main-tutor-home.png` · `v13-main-tutor-academy.png` (+ `-banner` · `-mobile` · `v13-main-tutor-intro*` · `v13-tutor-limit-*` · `v13-tutor-academy-console.png` · `v13-tutor-hq-console.png`)

### 5) 남은 일
- Firestore 규칙이 `signedIn()` 이면 모든 컬렉션 쓰기를 허용한다. 정식 오픈 전 `tutor_usage_logs` 는 **앱(익명 세션)만 쓰기**, 삭제는 본사 관리자만으로 조이는 것을 권장.
- `day_turns` 는 마지막 이용 날짜 기준이라 자정을 넘긴 뒤 첫 턴에서 1로 리셋된다(일별 시계열이 필요하면 별도 일자 문서로 분리).

---

## V14 — 🤖 Gemini 자유 주제 티키타카 · 무료 AI 테스트 5회 후 유료 전환 (2026-12-13)

새로 받은 무료 티어 키(`GEMINI_FREE_LIVE_KEY`, `gemini-3.5-flash-lite` 200 OK)를 플레이온 전용
Firestore(`playon-academy` → `hq_settings/gemini`)에 넣고, 대화는 **어떤 자유 주제든** 이어지게 바꿨습니다.
공개 체험은 **무료 AI 테스트 5회**까지만 열어 주고, 다 쓰면 입력·통화를 잠그고 유료 플랜(가맹) 안내를 띄웁니다.

- **키 저장 위치**: Firestore `hq_settings/gemini` 의 `api_key` 한 곳(프론트는 이 값을 읽어 호출). 소스·커밋·빌드 번들에 키 문자열 없음(화면에는 마스킹만).
- **자유 주제 티키타카** (`src/lib/geminiTutor.js`): 시스템 지시에 "FREE TOPIC — THE MOST IMPORTANT RULE" 추가 — 시나리오는 워밍업일 뿐이고 학생이 꺼낸 주제로 갈아타 반응+되묻기, 앞 턴 내용(이름·학교·좋아하는 음식) 기억. 대화 맥락은 **최근 8턴**을 `user`/`model` 로 전송.
- **무료 AI 5회 제한** (`src/lib/aiQuota.js`):
  - 비로그인 공개 체험 = 이 브라우저에서 **Gemini 호출 5회**(`localStorage.playon_ai_call_quota_v1`). 배지 `🎟 남은 무료 AI 체험 N/5`.
  - 5회를 다 쓰면 **입력창·마이크·`📞 실시간 음성 대화 시작` 잠금** + **🎟 무료 테스트 5회를 모두 사용했습니다.** 카드(`📝 가맹/유료 이용 문의하기` → `#/contact`, `🏫 학원 찾기` → `#/a/ACE-ENG`).
  - 로그인 학생·원장님·본사 = 사람당 **하루 30회**(한국 날짜 기준 자정 리셋). 한도를 채우면 안내만 하고 잠그지 않으며 내장 엔진으로 계속 연습(관리자 테스트 보장).
  - 정상 응답을 받은 턴만 1회로 센다 — 402·429·오류로 폴백한 턴은 사용자 횟수를 깎지 않는다.
- **즉시 폴백**: 402(키 크레딧 소진)·429(한도)·400/403/404·5xx·네트워크 오류는 재시도 없이(5xx만 짧게 재시도) 한국어 안내와 함께 내장 엔진으로 답한다. 402 안내 문구 추가.
- 검증(라이브 `#/intro/tutor`): "What do you think about Korean spicy ramen?" → Gemini가 라면 주제로 반응+되묻기 응답, 배지 `5/5 → 4/5`; 5턴 소진 후 잠금 카드·통화 버튼 비활성 확인. 캡처 `browser/playon-gemini-free-talk-4of5-*.png` · `browser/playon-ai-5-locked-paywall-*.png`.
- `scripts/verify-v13-tutor-usage.mjs` 의 체험 관련 검사도 새 정책(배지 문구·`tutor-ai-quota-done`·`playon_ai_call_quota_v1`)에 맞게 갱신.

---

## 🔒 본사 전용 비공개 결제 테스트실 (`#/hq/payment-lab`)

일반 고객·원장님·학생에게는 **절대 노출되지 않는** 본사(HQ) 관리자 전용 결제 테스트실입니다.
국내(토스페이먼츠)·해외(Stripe) 결제 흐름을 **테스트(샌드박스) 모드**로 미리 돌려 봅니다.

- **진입**: 본사 사이드바 `비공개 > 결제 테스트실(비공개)` — 또는 `#/hq/payment-lab` 직접 입력(HQ 권한 필요).
- **차단 3겹**: ① HQ 경로 가드(`HQRouteGuard`) ② 화면 자체 권한 확인(`auth_checkHQAccess`)
  ③ 데모·번호(PIN) 세션은 접속 번호 재확인. 비로그인·원장·학생은 메뉴도 없고 직접 주소도 차단.
- **키 정책**: 라이브 키 없음. 토스는 개발자센터 문서 공개 테스트 키(`test_gck_docs_…`, 결제위젯)만,
  Stripe는 서버 시크릿 미설정 상태의 **시뮬레이션**. 카드 정보는 앱이 받지도 저장하지도 않습니다.
- **기능**: 학원 월 구독 요금제(베이직 99,000 · 액티브 199,000 · 프로 299,000) 선택 →
  테스트 주문 생성(금액 고정) → 토스 테스트 결제창 호출 → 성공/취소 리다이렉트 수신 →
  금액 대조 · 멱등 승인 검증 → `hq_payment_test_logs` 기록. 중복 결제 차단·금액 변조 차단 테스트 버튼 포함.
- **서버 승인**: 정적 배포본에서는 승인(confirm) API를 호출하지 않습니다.
  배포용 코드는 `functions/paymentVerify.js`(토스 승인·Stripe PaymentIntent·웹훅 서명 검증)와
  `functions/README.md` 에 준비되어 있습니다.
- **문서**: `docs/PAYMENT_LAB.md` · **검증**: `node scripts/verify-payment-lab.mjs` (로컬은 `BASE=local`)
- **데이터**: `hq_payment_test_orders`, `hq_payment_test_logs`

---

## V15 — 📋 게임 숙제 이력 분석 · 미완료 알림 · 관리자 연동 + 학습 효과 상승 그래프 (2026-12-13)

성헌님 지시: "사이트들이 게임 숙제 이력을 분석하고 숙제를 안 한 사람들은 알림창 및 관리자에서 확인 가능하게" +
"관리자/원장 페이지에 학습자 게임 이력을 추적해서 **학습 효과 상승 그래프**(회차별/주간별 점수·정답률 추이 + 개인별/반별 성장 요약)".

### ① 게임 숙제 이력 분석 엔진 (`src/server/shared/homeworkAnalytics.ts`)
- `LearningAssignment`(PUBLISHED) + `LearningAssignmentItem` 과 `GameSession`(COMPLETED)·`GameResult` 를 매칭.
- 학생별 **완료 / 진행중 / 기한 임박(오늘 마감) / 지연 / 시작 전** 을 자동 계산.
- 소비 규칙은 출석 판정(`attendanceEvaluator`)과 동일: `completed_at ∈ [published_at, due_at]`, `min_accuracy_percent` 이상, 같은 결과는 1회만 소비 → **출석과 "완료"가 어긋나지 않음**.
- 최근 14일(조정 가능) 창. 지난 숙제를 아직 마치지 않았으면 계속 지연으로 잡힌다.

### ② 학생 알림창 (상단 종)
- `homework_getStudentAlerts` → `"미완료 게임 숙제 N건이 있습니다 (지연 a · 오늘 마감 b · 진행중 c)"`.
- 항목을 누르면 **그 숙제에서 빠진 게임으로 바로 이동**(`#/student/games/{game_code}`).
- 원장님이 등록한 **선생님 알림**(`HomeworkReminder`)도 같은 알림창 위쪽에 표시(더 보기/접기).
- `src/components/student/StudentHomeworkBell.jsx` · 60초마다 갱신 · `browser/` 캡처 `final-student-bell-*`.

### ③ 원장/관리자 화면
- `#/academy/dashboard` 카드 **게임 숙제 미완료자 현황**(요약 4칸 + 지연/오늘 마감/진행중 필터 + 상위 5명 + 문구 복사·알림 등록).
- `#/academy/homework` 전체 명단: 반 필터·학생/게임 검색·명단 복사·**일괄 알림 등록**·학생별 문구/알림.
- 알림 문구는 카톡·문자에 그대로 붙여넣는 형식(`[학원] 게임 숙제 안내 · 날짜 / 학생(반) / 미완료 N건 / 빠진 게임 / 앱 안내`).
- **알림 등록** = 학생 앱 알림창에 뜨는 `HomeworkReminder` 생성(`homework_sendReminder`, 같은 학생·같은 날 중복 방지, 학원 소속 ACTIVE 학생만).
- 본사 `#/hq/dashboard` — 전 학원 숙제 미완료 현황(학원별 미완료 인원·지연 건수·상위 미완료 학생) + 학습 성장 탭.

### ④ 학습 효과 상승 그래프 (`src/server/shared/learningGrowth.ts` · `#/academy/growth`)
- GameResult 원장만으로 실시간 집계 (별도 통계 테이블 없음).
- **주간 학습 효과 추이**(정답률 선 + 세션 막대, 4·8·12주), **반별 성장 비교**(%p), **회차별 성장 추이**(학생 선택: 정답률·점수), **개인별 성장 요약**(첫 3회 평균 → 최근 3회 평균, 상승/유지/하락).
- 성장 판정: Δ ≥ +5%p 상승 · Δ ≤ −5%p 하락 · 4세션 미만은 '신규'.

### ⑤ 신규 백엔드 함수 / 컬렉션
- `homework_listAcademyIncomplete` (원장/관리자) · `homework_getStudentAlerts` (학생) · `homework_sendReminder` · `homework_ackReminders`
- `analytics_getLearningGrowth` (원장/관리자) · `hq_getLearningOps` (본사)
- 신규 컬렉션 `HomeworkReminder` (`src/api/demoDb.js` ENTITY_NAMES 등록, `firestore.rules` catch-all 로 세션 사용자 쓰기 허용)

### ⑥ 검증 (2026-12-13 라이브)
- 엔진 단위 검증: `node`(esbuild 번들) `scripts/unit-homework-growth.mjs` — 16/16 PASS(완료/정확도 미달/2회 필요/ABANDONED 제외/지연 일수/성장 Δ·주간 버킷·반 요약).
- 라이브 클릭 검수: 원장 대시보드 패널 → `#/academy/homework`(반 필터·검색·문구 복사·알림 등록) → 학생 알림창("미완료 게임 숙제 3건", 클릭 시 `GAME-006`으로 이동, 선생님 알림 표시) → `#/academy/growth`(차트 3종 + 개인별 표, 8·12주 필터) → 본사 숙제/성장 탭. 콘솔 에러 0건.
- 참고: 데모 시드 숙제가 12/8~12/10에 만들어져 지금은 전부 '지연'으로 보인다(오늘 숙제를 게시하면 완료·진행중이 함께 표시). 캡처 `reports/homework-growth/`.
