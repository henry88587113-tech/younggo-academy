# 한국어 트랙 분리 이식 — 영어 가맹점에 한국어 0건

2026-12-17 성헌님 확정 조건: **"영어와 절대 혼동 금지"** — 영어 가맹점에는 한국어 문제가 단 1건도 나가면 안 되고,
한국어 트랙에도 영어 전용 문제가 섞이면 안 된다.

## 1. 무엇을 옮겼나
말문클릭(`korean-click-flow`)의 검증된 한국어 문제를 플레이온 한국어 트랙으로 옮겼다.

| 원본 (말문클릭) | 문항 | 플레이온 |
|---|---|---|
| 방탈출 4지선다 (`koreanEscapeQuestions` + `Extra`) | 466 | `KG-001` 한국어 4지선다 |
| 방탈출 미션 타이핑 (`koreanEscapeMissions`) | 30 | `KG-002` 한국어 단어 타이핑 |
| 방탈출 미션 어순 | 30 | `KG-003` 한국어 문장 어순 |
| TOPIK I·II 실전 (`koreanTopikQuestions`) | 71 | `KG-001`(선택형) · `KG-003`(어순) |
| **합계** | **597** | 난이도 5단계(초급·중급·고급·TOPIK I·TOPIK II) |

- 원본 저장소는 **읽기 전용**으로만 읽었다. 원본 파일은 한 글자도 고치지 않았다.
- 옮긴 결과는 저장소 안의 정적 파일이다: `src/data/koreanBank/imported.js` (자동 생성).
- 다시 옮기려면: `node scripts/import-korean-bank.mjs` (`KOREAN_SOURCE_ROOT` 로 원본 경로 지정 가능)
- 원본 문구·정답·해설은 그대로 옮겼다. **어순 문항만** '토큰을 이은 문장 = 정답'이 되도록 정답 표기를 맞췄다
  (원문은 `extra_data.display_answer` 에 남아 있다).

## 2. 트랙(언어) 분리 — 어디서 막나
문항마다 `track: 'en' | 'ko'` 표식을 붙인다. 표식이 없으면 `en`(기존 영어 문제은행)이다.

| 지점 | 파일 | 막는 것 |
|---|---|---|
| 트랙 판정·필터 | `src/lib/trackGuard.js` | 학원 트랙(`Academy.track === 'KOREAN'` 또는 코드 `koreanclick`)별 문항 필터 |
| 한국어 게임 출제 | `src/lib/koreanGameBank.js` | 한국어 게임은 `track:'ko'` 문항만 낸다(이중 안전장치) |
| 영어 게임 문항 | `src/lib/questionSetBuild.js` | 영어 학원 세트는 `track:'en'` 만 게임 문항으로 변환 |
| 학생 화면 | `StudentGames`·`StudentGamePlay`·`StudentEscape`·`StudentReading`·`StudentHoneycomb` | 한국어 트랙이면 영어 전용 화면을 열지 않고 한국어 게임으로 보낸다 |
| 학원 업로드 세트 | `AcademyQuestionUpload` + `questionSets.js` | 세트에 트랙을 저장하고, 저장 전 2중 검수에서 언어 혼용을 막는다 |
| 서버(세션 출제) | `src/server/shared/academyQuestions.ts` | 학원 트랙과 다른 문항은 목록에서 제외한다 |
| 배포 전 차단기 | `qa-gate/gate.mjs` 12번 | 영어 은행에 한국어 0건 · 가드 행동 검사 · 게임 출제 전수 |

## 3. 오타·오류 차단 4대 안전망
1. **`qa-gate` 강화** (`node qa-gate/gate.mjs`)
   - 12번: 한국어 은행 전수(597) + 트랙 분리 행동 검사 + 한국어 게임 3종×5레벨 출제 검사
   - 13번: 2중 검수 self-test, 신고 버튼 배선, 교사 업로드 배선, **변수 미정의(no-undef)** 검사
   - `qa-gate/eslint-undef.config.mjs` — 화면이 열리자마자 죽는 `ReferenceError`(undefined 변수)를 배포 전에 잡는다
2. **새 문항 2중 검수** (`npm run review` = `scripts/question-review.mjs`)
   - 1단계 구조: 빈 문제·정답·보기, 보기 중복, 정답이 보기에 정확히 1개, 같은 문제 중복
   - 2단계 언어·의심: 트랙 혼용, 흔한 오타(어려워여·되요·몇일 …), 복수 정답 의심(보기가 서로 포함)
   - 교사 업로드 화면이 **같은 함수**를 써서 저장 전에 검수한다(규칙은 `src/lib/questionSetReview.js` 한 곳)
3. **🐛 1초 문항 신고** (`src/components/game/QuestionReportButton.jsx`)
   - 게임 상단 점수 옆 버튼 → 이유 칩(오타·정답·보기·화면·기타)을 누르면 **바로 전송**
   - 보내는 내용: 문제 id·문제·보기·정답·내가 고른 답·게임·레벨·학원 코드·트랙 → Firestore `bug_reports`(관제탑 연동)
4. **교사 업로드 저장 전 자동 체크** (`AcademyQuestionUpload`)
   - 오류가 있으면 저장이 막히고, 무엇을 고쳐야 하는지 목록으로 보여 준다
   - 알림(오타 의심·복수 정답 의심)은 보여 주고 저장은 허용한다

## 4. 0원 '1기기 1계정'
문자(SMS) 인증 없이 기기 ID(localStorage) → Firestore `signup_devices/{deviceId}` 문서로 판정한다.
- 새 기기: 가입 허용 · 가입 직후 그 기기에 계정을 묶는다
- 이미 계정이 있는 기기: 가입 차단 + "기존 계정으로 로그인" 안내
- 예외: 관리자 계정(대표님·QA `+` 별칭), **학원 공용 태블릿**(학원 코드로 등록 → 여러 학생 가입 가능)
- 규칙은 `src/lib/signupRules.js`(순수 함수) → qa-gate 가 규칙 약화를 검사한다.
