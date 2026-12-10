# 플레이온 전용 Firebase (playon-academy) — 실서버 연동 문서

> 배틀링고(`battlelingo.com`) 프로젝트와 **완전히 분리된** 플레이온 전용 Firebase 프로젝트입니다.
> 배틀링고 쪽 프로젝트·저장소는 이 작업에서 읽거나 수정하지 않았습니다.

## 프로젝트 정보

| 항목 | 값 |
| --- | --- |
| 프로젝트 ID | `playon-academy` |
| 요금제 | **Spark (무료, $0/월)** — 카드 연결 없음, 사용량 초과 시 자동 차단 |
| 웹 앱 | `PLAYON Academy Web` (앱 ID `1:380699138761:web:09850d04335521b1648b18`) |
| Firestore | Cloud Firestore Standard · Native 모드 · 리전 **asia-northeast3 (서울)** |
| Authentication | 이메일/비밀번호 · Google · **익명(Anonymous)** |
| 승인 도메인 | `localhost`, `playon-academy.firebaseapp.com`, `playon-academy.web.app`, **`henry88587113-tech.github.io`** |
| 보안 규칙 | `firestore.rules` (콘솔에서 배포 완료) |

웹 설정값(apiKey 등)은 `src/api/firebase.js` 에 있습니다. Firebase 웹 설정값은 공개 식별자이며,
실제 보안은 Firestore 보안 규칙과 Authentication 이 담당합니다.

## 앱이 어떻게 연결되나

```
화면(React) → base44.entities.<Name>.*        (기존 코드 그대로)
                    ↓
        src/api/base44Client.js  (모드에 따라 분기)
                    ↓
   Firestore 모드: src/api/firestoreDb.js  → Cloud Firestore (실서버)
   로컬 모드:      src/api/demoDb.js       → localStorage (폴백)
```

- `src/main.jsx` 가 앱을 그리기 전에 `initDataStore()` 를 먼저 실행한다.
  1. Firebase 초기화 → 익명 세션이 없으면 자동 로그인(공개 페이지·학부모 응답에 필요)
  2. Firestore 가 비어 있으면 **시드 1회 자동 주입** (트랜잭션으로 중복 방지, `_meta/seed-v8` 문서가 표시)
  3. `User` · `Academy` · `AcademyMember` · `AcademySiteConfig` · `AcademySubscription` 을 읽어 메모리 미러 구성
- `src/server/functions/*` 의 115개 서버 함수는 **수정 없이** 같은 Entity API 를 쓰므로 그대로 실DB에 저장된다.
- 컬렉션은 처음 쓰일 때 한 번 읽고(읽기 절약), 쓰기는 즉시 Firestore 에 반영한 뒤 성공했을 때만 미러를 갱신한다.
- 새로고침하면 Firestore 에서 다시 읽으므로 **다른 기기·다른 브라우저에서도 같은 데이터**가 보인다.
- 본사 `가맹신청 관리`, 원장님 `출석관리`, 학부모 응답 페이지는 8~15초 간격으로 조용히 새로고침(`useLiveRefresh`)해
  다른 기기의 변경이 거의 실시간으로 반영된다.

## 로그인 모드

| 모드 | 방법 | 동작 |
| --- | --- | --- |
| 데모 역할 전환 | 우하단 `LIVE DEMO` 배지 | 본사/원장/선생님/학생 화면을 원클릭 전환. 익명 Firebase 세션으로 실DB에 저장된다. |
| 실제 로그인 | 로그인 화면 → 이메일/비밀번호 또는 **Google** | Firebase Auth 계정과 `User` 문서를 연결한다. 같은 이메일의 계정이 이미 있으면 그 역할(원장·학생·본사)로 바로 들어간다. |
| 회원가입 | `/register` | Firebase Auth 계정 생성 + `User` 문서 자동 생성(이메일 인증 코드 없음). |

- 처음 Google 로그인하는 계정은 `User` 문서에 `auth_uid` 가 연결된다.
- 시드 계정과 같은 이메일로 로그인하면 그 역할을 그대로 이어받는다. (예: `owner@ace-english.kr` → 에이스 영어학원 원장 콘솔)
- 데모 역할을 고르면 실제 로그인 세션은 자동으로 로그아웃되고 익명 세션으로 돌아간다.

## 보안 규칙 요약

`firestore.rules`

- **읽기**: 공개 — 학원 공개 사이트(`#/a/{code}`), 학부모 1초 응답(`#/p/absence`)은 로그인 없이 열려야 한다.
- **쓰기**: Firebase 세션(익명 포함)이 있어야 가능 — 앱이 방문 즉시 익명 세션을 만든다.
- `_meta` 문서(시드 상태)도 같은 기준.

운영 단계에서 원장/본사만 쓰게 좁히려면 `User` 문서의 역할이나 커스텀 클레임을 확인하는 함수를 규칙에 추가하면 된다.
(예: `get(/databases/$(database)/documents/User/$(request.auth.uid)).data.role == 'admin'`)

## 무료 한도(Spark)

| 항목 | 무료 한도 |
| --- | --- |
| 저장 용량 | 1 GiB |
| 일일 읽기 | 50,000 |
| 일일 쓰기 | 20,000 |
| 일일 삭제 | 20,000 |
| 동시 접속 | 100 |

- 첫 가동 시드는 약 2,000여 건 쓰기 → 일일 한도 안에서 1회로 끝난다.
- 페이지 한 번 열 때 필요한 컬렉션만 읽으므로(수백 건) 시연·검증 용도로는 충분하다.
- 한도를 넘으면 자동으로 차단되고 과금되지 않는다. (Blaze 로 올리지 않는 한 청구 없음)

## 보안 규칙 파일

`firestore.rules` 는 콘솔에 배포되어 있고, Firebase CLI 를 쓰는 환경이라면 아래로 다시 배포할 수 있다.

```bash
npm i -g firebase-tools
firebase login                      # henry88587113@gmail.com
firebase deploy --only firestore:rules --project playon-academy
```

`firebase.json` 에 프로젝트 기본값(`playon-academy`)과 규칙 파일 경로가 들어 있다.

## 검증

```bash
# 로컬 빌드 결과로 검증
BASE=local node scripts/verify-v8-firebase-live.mjs

# 라이브(GitHub Pages)로 검증
node scripts/verify-v8-firebase-live.mjs
```

서로 다른 브라우저 컨텍스트 2개(저장소 공유 없음 = 시크릿 창과 동일 조건)로
가맹 신청 → 본사 조회·승인 → 학부모 결석 사유 저장 → 다른 컨텍스트에서 조회까지 확인한다.
