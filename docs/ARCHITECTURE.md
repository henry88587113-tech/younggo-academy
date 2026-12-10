# PLAYON — 아키텍처 설계도

> 본 문서는 플레이온 멀티학원 플랫폼의 확정 아키텍처를 정의한다.  
> 모든 신규 개발과 기존 코드 수정은 본 문서의 계층 구조와 책임 경계를 따른다.

---

## 0. 원칙

1. **계층 분리**: 각 계층은 자신의 책임만 수행하며, 상위 계층은 하위 계층을 사용할 수 있지만 역방향은 금지한다.
2. **도메인 격리**: 서로 다른 도메인의 로직을 같은 파일에 섞지 않는다.
3. **서버 권위**: 보안·권한·테넌시 결정은 항상 서버(Backend Function + shared 모듈)에서 내린다.
4. **단일 진실 원천**: 동일 기능을 여러 파일에 복사하지 않고 shared/lib 계층으로 통합한다.
5. **최소 영향**: 기존 기능 수정 시 CHANGE_MAP 기준으로 최소 범위만 수정한다.

---

## 1. 계층 구조

```
┌─────────────────────────────────────────────────────────┐
│                         UI                               │
│  Public │ HQ │ Academy │ Teacher(예정) │ Student         │
├─────────────────────────────────────────────────────────┤
│                    BUSINESS (향후)                        │
│  Plan │ Subscription │ Payment │ Invoice │ Entitlement  │
├─────────────────────────────────────────────────────────┤
│                   COMPETITION (향후)                      │
│  BattleLingo │ Tournament │ Entry │ Match │ Leaderboard  │
├─────────────────────────────────────────────────────────┤
│                       LEARNING                           │
│  Catalog │ Config │ Question │ CSV │ Session │ Result    │
│  │ Ranking │ Analytics                                  │
├─────────────────────────────────────────────────────────┤
│                    ACADEMY_CORE                          │
│  Academy │ Class │ Student │ Teacher │ Branding          │
├─────────────────────────────────────────────────────────┤
│                  IDENTITY_SECURITY                      │
│  User │ HQ Auth │ AcademyMember │ Context │ Isolation   │
├─────────────────────────────────────────────────────────┤
│                        CORE                              │
│  Base44 Client │ Invoke │ Error │ Logging               │
└─────────────────────────────────────────────────────────┘
```

---

## 2. CORE

플랫폼 기반 계층. 모든 상위 계층이 의존하며, 도메인 로직을 포함하지 않는다.

| 구성요소 | 위치 | 책임 |
|---|---|---|
| Base44 Client | `src/api/base44Client.js` | SDK 초기화, `base44.entities.*`, `base44.functions.invoke`, `base44.auth.*`, `base44.integrations.*` |
| 공통 invoke | `src/lib/*.js` (frontend wrapper) | `base44.functions.invoke` 호출 래핑, 응답 정규화 (`res?.data ?? res`) |
| 공통 error | `base44/shared/*.ts` 내 `fail()` | `{ success: false, error_code, error_message }` 표준 에러 객체 |
| Logging | Backend Function `entry.ts` 내 `console.log` / `console.error` | 요청/오류 추적 (별도 로깅 프레임워크 없음) |

**규칙**:
- CORE 계층에는 도메인 비즈니스 로직을 작성하지 않는다.
- 모든 상위 계층은 `base44` 인스턴스를 CORE에서 import하여 사용한다.
- 에러 응답은 항상 `fail(error_code, error_message)` 형태를 따른다.

---

## 3. IDENTITY_SECURITY

인증·권한·테넌시 격리 계층. 모든 Backend Function의 진입점에서 가장 먼저 실행된다.

### 3.1 User (내장)

| 속성 | 설명 |
|---|---|
| Entity | `User` (Base44 내장, 생성 불가) |
| 식별 | `id`, `email`, `full_name` |
| 권한 프록시 | `User.role === 'admin'` → HQ 권한으로 간주 |
| 조회 | `base44.auth.me()` (현재 사용자), `svc.entities.User.get(id)` (서비스 롤) |

### 3.2 HQ 권한

| 함수 | 위치 | 책임 |
|---|---|---|
| `resolveHQContext(base44)` | `base44/shared/hqAuth.ts` | HQ 권한 판정 중앙 모듈. `User.role === 'admin'` → `HQ_SUPER_ADMIN` (auth_source=BASE44_ADMIN_BOOTSTRAP). `{ user, svc, role, auth_source }` 또는 `{ error }` 반환 |
| `resolveHQ(base44)` | `base44/shared/academyQuestions.ts` (호환 wrapper) | `resolveHQContext` 위임. 기존 `{ svc, user }` 시그니처 유지 + `role`, `auth_source` 추가 |
| `auth_getHQContext` | `base44/functions/auth_getHQContext/entry.ts` | 프론트엔드용 HQ 권한 API. `resolveHQContext` 정책 사용 |
| `auth_checkHQAccess()` | `src/lib/hqAccess.js` | 프론트엔드 HQ adapter. `auth_getHQContext` Backend Function 호출 |

### 3.3 AcademyMember

| 속성 | 설명 |
|---|---|
| Entity | `AcademyMember` |
| 관계 | `User.id` ↔ `Academy.id` (N:N, role 부여) |
| 역할 | `HQ_SUPER_ADMIN`, `HQ_ADMIN`, `ACADEMY_OWNER`, `ACADEMY_ADMIN`, `TEACHER`, `STUDENT` |
| 상태 | `ACTIVE`, `INACTIVE`, `SUSPENDED` |
| RLS | admin only (서비스 롤로 접근) |

### 3.4 Academy Context (학원 관리자)

| 함수 | 위치 | 책임 |
|---|---|---|
| `resolveAcademyContext(base44)` | `base44/shared/academyAuth.ts` | `User` → `AcademyMember(ACTIVE, OWNER/ADMIN)` → `academy_id` 도출. URL/body/localStorage 무시 |
| `resolveAcademy(base44)` | `base44/shared/academyPeople.ts` | 위 결과에서 `academy_id` + `svc` 추출 (공통 헬퍼) |
| `academy_getCurrentContext` | `base44/functions/academy_getCurrentContext/entry.ts` | 프론트엔드용 컨텍스트 API |
| `CurrentAcademyContext` | `src/contexts/CurrentAcademyContext.jsx` | 프론트엔드 React Context (서버 응답 기반) |

**흐름**:
```
User 로그인
  → base44.auth.me()
  → AcademyMember.filter({ user_id }) [서비스 롤]
  → ACTIVE + OWNER/ADMIN 필터
  → academy_id 확정 (클라이언트 값 무시)
  → Academy.get(academy_id) 상태 확인
  → { user, membership, academy, role } 반환
```

### 3.5 Student Context (학생)

| 함수 | 위치 | 책임 |
|---|---|---|
| `resolveStudentPlayContext(base44)` | `base44/shared/studentPlayAuth.ts` | `User` → `AcademyMember(STUDENT, ACTIVE)` → `StudentProfile.user_id` → `student_id` + `academy_id` 도출. V1: ACTIVE STUDENT membership 2개 이상 시 STUDENT-PLAY-009, academy_id 기반 Profile 필터링 |
| `student_getPlayContext` | `base44/functions/student_getPlayContext/entry.ts` | 프론트엔드용 플레이 컨텍스트 API |
| `StudentPlayContext` | `src/contexts/StudentPlayContext.jsx` | 프론트엔드 React Context |

**관계 체인**:
```
Authenticated User
  → AcademyMember(role=STUDENT, status=ACTIVE)
  → ACTIVE STUDENT membership이 2개 이상이면 STUDENT-PLAY-009 (MULTIPLE-STUDENT-MEMBERSHIPS)
  → StudentProfile.filter({ user_id, academy_id: membership.academy_id })
  → StudentProfile.user_id === User.id
  → StudentProfile.academy_id === AcademyMember.academy_id (일치 검증)
  → Academy 상태 확인 (SUSPENDED/TERMINATED 차단)
  → { user, membership, profile, academy, classInfo } 반환
```

### 3.6 HQ Selected Academy Context

| 컴포넌트 | 위치 | 책임 |
|---|---|---|
| `SelectedAcademyContext` | `src/contexts/SelectedAcademyContext.jsx` | HQ 관리자가 관리 대상 학원을 선택 (localStorage 저장) |
| `academy_getCurrentContext` | `base44/functions/` | 선택된 academy_id로 HQ 작업 수행 시 **반드시 HQ 권한 먼저 검증** |

**주의**: `SelectedAcademyContext`의 `academy_id`는 HQ 작업의 대상을 지정하기 위한 UI 상태이다. Backend Function은 이 값을 **신뢰하지 않고** 반드시 `resolveHQ()`로 HQ 권한을 먼저 검증한 후 사용한다.

### 3.7 Tenant Isolation (테넌시 격리)

상세 원칙은 `docs/TENANCY_SECURITY.md` 참조.

| 함수 | 위치 | 책임 |
|---|---|---|
| `assertOwnAcademy()` | `base44/shared/academyPeople.ts` | 레코드의 `academy_id`가 현재 컨텍스트와 일치하는지 검증 |
| `assertClassInAcademy()` | `base44/shared/academyPeople.ts` | class_id가 현재 학원 소속인지 검증 |
| `assertTeacherInAcademy()` | `base44/shared/academyPeople.ts` | teacher_id가 현재 학원 소속인지 검증 |
| `validateStudent()` | `base44/shared/learningHistory.ts` | student_id의 academy 일치 검증 |
| `validateSession()` | `base44/shared/learningHistory.ts` | session_id의 academy 일치 검증 |
| `validateQuestionForStudent()` | `base44/shared/learningHistory.ts` | 문제 접근 권한 (GLOBAL/ACADEMY/TEST) 검증 |

---

## 4. ACADEMY_CORE

학원 운영의 기본 도메인. 학원, 반, 학생, 강사, 브랜딩을 관리한다.

### 4.1 Academy

| 속성 | 설명 |
|---|---|
| Entity | `Academy` |
| 식별 | `academy_code` (unique), `academy_name` |
| 상태 | `status`: ACTIVE / SUSPENDED / TEST / TERMINATED |
| 계약 | `contract_status`: TRIAL / ACTIVE / OVERDUE / TERMINATED |
| 브랜딩 | `logo_url`, `primary_color`, `secondary_color` |

### 4.2 AcademyClass

| 속성 | 설명 |
|---|---|
| Entity | `AcademyClass` |
| 관계 | `academy_id` → Academy, `teacher_id` → TeacherProfile |
| 상태 | ACTIVE / INACTIVE / ARCHIVED |

### 4.3 StudentProfile

| 속성 | 설명 |
|---|---|
| Entity | `StudentProfile` |
| 관계 | `academy_id` → Academy, `user_id` → User, `class_id` → AcademyClass |
| 식별 | `student_number`, `student_name`, `nickname`, `level` |
| 상태 | ACTIVE / INACTIVE / SUSPENDED / GRADUATED |

### 4.4 TeacherProfile

| 속성 | 설명 |
|---|---|
| Entity | `TeacherProfile` |
| 관계 | `academy_id` → Academy, `user_id` → User |
| 식별 | `teacher_code`, `teacher_name` |
| 상태 | ACTIVE / INACTIVE / SUSPENDED |

### 4.5 Branding

| 함수 | 위치 | 책임 |
|---|---|---|
| `academy_updateMyBranding` | `base44/functions/academy_updateMyBranding/entry.ts` | logo_url, primary_color, secondary_color 업데이트 (학원 관리자 본인 학원만) |
| `AcademyLogo` | `src/components/academy/AcademyLogo.jsx` | 브랜딩 기반 로고 렌더링 |

### 4.6 Onboarding

| 함수 | 위치 | 책임 |
|---|---|---|
| `computeOnboardingStatus()` | `base44/shared/academyOnboarding.ts` | 기존 데이터에서 derived status (DRAFT/SETUP/READY/ACTIVE) 계산 |
| `academy_createWithOnboarding` | `base44/functions/academy_createWithOnboarding/entry.ts` | 학원 생성 + 초기 게임 설정 (GAME-006 enabled) |
| `academy_linkAdmin` | `base44/functions/academy_linkAdmin/entry.ts` | 학원-관리자 연결 |
| `academy_getOnboardingStatus` | `base44/functions/academy_getOnboardingStatus/entry.ts` | 개통 상태 조회 |

### 4.7 Backend Functions (People)

| 함수 | 위치 | 책임 |
|---|---|---|
| `student_create` / `student_update` / `student_changeStatus` / `student_assignClass` / `student_listMyAcademy` | `base44/functions/student_*` | 학생 Profile CRUD (academy_id 서버 도출, user_id=null로 생성) |
| `student_linkAccount` | `base44/functions/student_linkAccount/entry.ts` | 학생 로그인 계정 연결 (User → AcademyMember(STUDENT) → StudentProfile.user_id) |
| `teacher_create` / `teacher_update` / `teacher_changeStatus` / `teacher_listMyAcademy` | `base44/functions/teacher_*` | 강사 Profile CRUD (academy_id 서버 도출, user_id=null로 생성) |
| `teacher_linkAccount` | `base44/functions/teacher_linkAccount/entry.ts` | 강사 로그인 계정 연결 (User → AcademyMember(TEACHER) → TeacherProfile.user_id) |
| `class_create` / `class_update` / `class_changeStatus` / `class_assignTeacher` / `class_listMyAcademy` | `base44/functions/class_*` | 반 CRUD |

### 4.8 Account Linking (로그인 계정 연결)

| 함수 | 위치 | 책임 |
|---|---|---|
| `linkAccountToUser()` | `base44/shared/accountLinking.ts` | 학생/강사 계정 연결 공통 로직 (Profile 소속 검증 → User 조회 → 역할 충돌 검증 → Profile 중복 검사 → Membership 생성/재활성화 → Profile.user_id 연결) |
| `validateRoleConflict()` | `base44/shared/accountLinking.ts` | V1 역할 충돌 검증 (다른 학원 동일 역할, 다른 역할 카테고리) |
| `ensureMembership()` | `base44/shared/accountLinking.ts` | AcademyMember 생성 또는 재활성화 (ACTIVE 재사용, INACTIVE→ACTIVE 복구, 신규 생성) |
| `findUserByEmail()` | `base44/shared/accountLinking.ts` | 이메일로 Base44 User 조회 (임의 사용자 생성 금지) |

**V1 정책**:
- Profile은 로그인 계정 없이 생성 가능 (`user_id: null`)
- 실제 로그인 계정 연결 시에만 AcademyMember가 생성 또는 재활성화됨
- 한 User → 한 StudentProfile / 한 TeacherProfile
- 한 User → 한 학원의 STUDENT membership (다른 학원 STUDENT membership 금지)
- 역할 카테고리 중복 금지 (ACADEMY_OWNER + STUDENT, TEACHER + STUDENT 등)
- `student_create` / `teacher_create`는 `body.user_id`를 무시하고 항상 `user_id: null`로 Profile 생성

---

## 5. LEARNING

학습 콘텐츠, 게임 실행, 학습 이력, 랭킹, 통계 도메인.

### 5.1 GameCatalog

| 속성 | 설명 |
|---|---|
| Entity | `GameCatalog` |
| 식별 | `game_code` (unique), `game_name` |
| 분류 | `category`: VOCABULARY / GRAMMAR / SENTENCE / LISTENING / SPEAKING / VISUAL |
| 우선순위 | `priority`: P1 / P2 / P3 |
| 상태 | ACTIVE / INACTIVE / PLANNED |
| 함수 | `gameCatalog_list` (전체 조회), `student_listAvailableGames` (학원별 활성화된 게임) |

### 5.2 AcademyGameConfig

| 속성 | 설명 |
|---|---|
| Entity | `AcademyGameConfig` |
| 관계 | `academy_id` + `game_code` (복합 키) |
| 속성 | `enabled` (boolean) |
| 함수 | `academyGameConfig_listMyAcademy`, `academyGameConfig_setEnabled` |
| 정책 | 신규 학원 개통 시 GAME-006 자동 enabled, 기타 게임 disabled |

### 5.3 Question

| 속성 | 설명 |
|---|---|
| Entity | `Question` |
| 소유 | `owner_type`: GLOBAL (본사 공통) / ACADEMY (학원 소유) / TEST (테스트) |
| 관계 | `academy_id` (ACADEMY만), `game_code` → GameCatalog |
| 식별 | `question_type`, `question_text`, `answer` |
| 보기 | `option_1` ~ `option_4` (객관식) |
| 미디어 | `image_url`, `audio_url` (듣기 게임) |
| 확장 | `extra_data` (JSON, 예: SENTENCE_ORDER의 tokens 배열) |
| 출처 | `source_type`: MANUAL / CSV / AI |
| 상태 | ACTIVE / INACTIVE / ARCHIVED |

**접근 권한**:
- GLOBAL: 모든 학원 READ 가능, HQ만 쓰기 가능
- ACADEMY: 소유 학원만 READ/WRITE
- TEST: 운영 게임에서 자동 사용 불가

| 함수 | 위치 | 책임 |
|---|---|---|
| `question_create` / `question_update` / `question_delete` | `base44/functions/question_*` | 학원 문제 CRUD |
| `question_createGlobal` / `question_updateGlobal` | `base44/functions/question_createGlobal`, `question_updateGlobal` | HQ 전용 GLOBAL 문제 CRUD |
| `question_listMyAcademy` | `base44/functions/question_listMyAcademy` | 학원용 문제 조회 (GLOBAL + 자기 학원) |
| `question_listHQ` | `base44/functions/question_listHQ` | HQ용 전체 문제 조회 (GLOBAL + ACADEMY + TEST) |
| `listQuestionsForAcademy()` | `base44/shared/academyQuestions.ts` | 학원용 조회 공통 로직 |
| `listAllQuestionsForHQ()` | `base44/shared/academyQuestions.ts` | HQ용 조회 공통 로직 |
| `assertQuestionWritable()` | `base44/shared/academyQuestions.ts` | 쓰기 권한 검증 (GLOBAL/TEST 차단, cross-academy 차단) |

### 5.4 CSV Import

| 함수 | 위치 | 책임 |
|---|---|---|
| `csv_createBatch` | `base44/functions/csv_createBatch/entry.ts` | 업로드 배치 생성 |
| `csv_parseAndValidate` | `base44/functions/csv_parseAndValidate/entry.ts` | 파싱 + 검증 + 중복 확인 |
| `csv_confirmImport` | `base44/functions/csv_confirmImport/entry.ts` | 검증된 행 Question DB에 import |
| `csv_cancelBatch` | `base44/functions/csv_cancelBatch/entry.ts` | 배치 취소 |
| `csv_getMyHistory` | `base44/functions/csv_getMyHistory/entry.ts` | 학원별 업로드 이력 |
| `csv_hqGetHistory` | `base44/functions/csv_hqGetHistory/entry.ts` | HQ 전체 업로드 이력 |
| `runPipeline()` | `base44/shared/csvPipeline.ts` | 파이프라인 공통 로직 (Parse → Validate → Duplicate → Preview) |
| `importValidRows()` | `base44/shared/csvPipeline.ts` | 검증된 행 bulk import |
| `getGameValidator()` / `isImportableGame()` | `base44/shared/csvGameValidators.ts` | 게임별 행 검증기 registry |

**지원 게임** (1차 출시):
- GAME-001 (WORD_TYPING), GAME-004 (SENTENCE_ORDER), GAME-006 (MULTIPLE_CHOICE), GAME-009 (LISTENING_CHOICE)

**엔티티**:
- `CSVUploadBatch`: 업로드 배치 메타데이터 + 상태
- `CSVUploadError`: 행별 오류 기록 (row_number, column_name, error_type)

### 5.5 GameSession

| 속성 | 설명 |
|---|---|
| Entity | `GameSession` |
| 관계 | `academy_id`, `student_id`, `game_code` |
| 상태 | STARTED / PLAYING / COMPLETED / ABANDONED / ERROR |
| 시간 | `started_at`, `finished_at`, `duration_seconds` |

| 함수 | 위치 | 책임 |
|---|---|---|
| `learning_startGameSession` | `base44/functions/learning_startGameSession/entry.ts` | 세션 시작 + 문제 조회 (sanitized) |
| `learning_finishGameSession` | `base44/functions/learning_finishGameSession/entry.ts` | 세션 완료 + GameResult 생성 |
| `learning_createSession` | `base44/functions/learning_createSession/entry.ts` | 세션 생성 (레거시 호환) |
| `learning_completeSession` | `base44/functions/learning_completeSession/entry.ts` | 세션 완료 (레거시 호환) |
| `validateSession()` | `base44/shared/learningHistory.ts` | 세션 존재 + academy 일치 검증 |
| `assertSessionMatch()` | `base44/shared/learningHistory.ts` | 세션 student/academy/game 일치 검증 |
| `assertCompletable()` | `base44/shared/learningHistory.ts` | 완료 가능 상태 검증 |
| `sanitizeQuestionForPlay()` | `base44/shared/learningHistory.ts` | 정답 제거 + tokens 셔플 (부정행위 방지) |

### 5.6 QuestionResult

| 속성 | 설명 |
|---|---|
| Entity | `QuestionResult` |
| 관계 | `session_id` → GameSession, `question_id` → Question, `student_id` → StudentProfile |
| 판정 | `is_correct` (서버 측 normalization 적용) |
| 시간 | `response_time_ms`, `answered_at` |

| 함수 | 위치 | 책임 |
|---|---|---|
| `learning_submitAnswer` | `base44/functions/learning_submitAnswer/entry.ts` | 정답 제출 (서버 측 판정) |
| `learning_addQuestionResult` | `base44/functions/learning_addQuestionResult/entry.ts` | 결과 추가 (레거시) |
| `normalizeAnswer()` | `base44/shared/learningHistory.ts` | 정답 normalization (타입별) |
| `checkDuplicateAnswer()` | `base44/shared/learningHistory.ts` | 중복 답변 방지 |

### 5.7 GameResult

| 속성 | 설명 |
|---|---|
| Entity | `GameResult` |
| 관계 | `session_id` → GameSession, `student_id` → StudentProfile |
| 집계 | `total_questions`, `correct_count`, `wrong_count`, `accuracy_percent`, `score`, `duration_seconds` |
| 시간 | `completed_at` |

**정책**: GameResult는 GameSession 완료 시 서버에서 자동 생성. 클라이언트가 직접 생성하지 않는다.

### 5.8 Ranking

| 속성 | 설명 |
|---|---|
| 기준 | GameResult 원장 기반 실시간 계산 (Snapshot 생성 금지) |
| 스코어 | 선택 기간 내 `GameResult.score` 합계 |
| 동점 | 1순위: 정확도 DESC → 2순위: 학습시간 ASC → 3순위: 최근 완료 DESC → 최종: student_id ASC |
| 기간 | DAILY / WEEKLY / MONTHLY / ALL_TIME |

| 함수 | 위치 | 책임 |
|---|---|---|
| `ranking_getAcademyLeaderboard` | `base44/functions/ranking_getAcademyLeaderboard/entry.ts` | 학원 전체 랭킹 |
| `ranking_getClassLeaderboard` | `base44/functions/ranking_getClassLeaderboard/entry.ts` | 반별 랭킹 |
| `ranking_getGameLeaderboard` | `base44/functions/ranking_getGameLeaderboard/entry.ts` | 게임별 랭킹 |
| `ranking_getMyRank` | `base44/functions/ranking_getMyRank/entry.ts` | 학생 본인 순위 |
| `buildRankingEntries()` / `sortRankingEntries()` / `assignRanks()` | `base44/shared/ranking.ts` | 랭킹 계산 공통 로직 |
| `resolveStudentRankingContext()` | `base44/shared/ranking.ts` | 학생 랭킹 컨텍스트 (서버 도출) |

### 5.9 Analytics

| 함수 | 위치 | 책임 |
|---|---|---|
| `analytics_getAcademyOverview` | `base44/functions/analytics_getAcademyOverview/entry.ts` | 학원 전체 통계 |
| `analytics_getClassDetail` | `base44/functions/analytics_getClassDetail/entry.ts` | 반별 상세 통계 |
| `analytics_getStudentActivity` | `base44/functions/analytics_getStudentActivity/entry.ts` | 학생별 활동 통계 |
| `aggregateGameResults()` / `aggregateByStudent()` / `groupByDate()` | `base44/shared/learningAnalytics.ts` | 통계 집계 공통 로직 |

**정책**: 통계는 GameResult 원장 기반으로만 계산. StudentProfile에 집계값을 저장하지 않는다.

### 5.10 Learning History (조회)

| 함수 | 위치 | 책임 |
|---|---|---|
| `learning_getMyHistory` | `base44/functions/learning_getMyHistory/entry.ts` | 학생 본인 학습 이력 |
| `learning_getMySessionDetail` | `base44/functions/learning_getMySessionDetail/entry.ts` | 학생 본인 세션 상세 |
| `learning_getStudentHistory` | `base44/functions/learning_getStudentHistory/entry.ts` | 학원 관리자용 학생 이력 조회 |
| `learning_getSessionDetail` | `base44/functions/learning_getSessionDetail/entry.ts` | 학원 관리자용 세션 상세 |

---

## 6. BUSINESS (향후)

결제, 구독, 플랜 관리 도메인. 현재 미구현.

| 구성요소 | 설명 |
|---|---|
| Plan | 학원별 요금 플랜 (Basic / Pro / Enterprise) |
| Subscription | 학원별 구독 상태, 갱신 주기 |
| Payment | 결제 처리 (Stripe 연동 예정, KR 리전) |
| Invoice | 세금 계산서 / 영수증 |
| FeatureEntitlement | 플랜별 기능 사용 권한 (게임 수, 학생 수 제한 등) |

**아키텍처 규칙**:
- BUSINESS 계층은 LEARNING 계층에 의존하지 않는다.
- 결제 로직을 Learning 영역에 넣지 않는다.
- FeatureEntitlement는 AcademyGameConfig / 학생 수 제한 등에 영향을 주지만, LEARNING 계층은 Entitlement를 직접 조회하지 않고 별도 검증 함수를 거친다.

---

## 7. COMPETITION (향후)

대회, 배틀링고 등 경쟁 기능 도메인. 현재 미구현.

| 구성요소 | 설명 |
|---|---|
| BattleLingo | 실시간 대전 학습 게임 |
| Tournament | 대회 (기간, 참가 자격, 상품) |
| Entry | 대회 참가 신청 |
| Match | 1:1 또는 다자 대전 매치 |
| Score | 매치별 점수 |
| Leaderboard | 대회별 리더보드 (일반 학원 랭킹과 분리) |

**아키텍처 규칙**:
- COMPETITION 계층의 Leaderboard는 LEARNING 계층의 Ranking 로직을 직접 재사용하지 않고, 별도 집계 로직을 둔다.
- BattleLingo 로직을 일반 Ranking 로직에 직접 섞지 않는다.
- Match/Multiplayer는 Actor(WebSocket) 기반 실시간 방으로 구현 예정.

---

## 8. UI

프론트엔드 포털 계층. 각 포털은 독립적인 라우트 그룹과 레이아웃을 가진다.

### 8.1 Public (공개 영역)

| 항목 | 위치 |
|---|---|
| Layout | `src/components/public/PublicLayout.jsx` |
| Pages | `src/pages/public/` (HomePage, FeaturesPage, ContactPage) |
| Demo | `src/pages/demo/DemoHome.jsx` (공개 데모 게임) |
| 인증 | 불필요 |
| 데이터 접근 | `ContactInquiry` 생성만 (RLS: create 공개, read admin only) |

### 8.2 HQ (본사 관리자)

| 항목 | 위치 |
|---|---|
| Layout | `src/components/hq/HQLayout.jsx` (SelectedAcademyProvider 포함) |
| Guard | `src/components/hq/HQRouteGuard.jsx` |
| Pages | `src/pages/hq/` (Dashboard, AcademyList, AcademyCreate, AcademyDetail, AcademyOnboarding, HQStudents, HQAnalytics, HQGames, HQLogs, HQQuestions, HQCsvImport) |
| Context | `SelectedAcademyContext` (HQ UI/filter convenience — authorization 아님) |
| 인증 | `ProtectedRoute` + `HQRouteGuard` (User.role === 'admin') |
| 데이터 접근 | Backend Function 경유 (resolveHQ 검증) |

**SelectedAcademy vs CurrentAcademy 구분**:
- `SelectedAcademyContext` (HQ): 본사 관리자가 HQ 화면에서 특정 학원을 선택해 둔 상태. UI filter convenience 용도로만 사용. authorization, impersonation, Academy membership이 아님. 실제 HQ 권한은 `resolveHQ()`에서 서버 검증.
- `CurrentAcademyContext` (Academy Portal): AcademyMember 기반 tenant context. `AcademyRouteGuard` + `resolveAcademyContext`에서 독립 판정.
- 절대 같은 security context로 취급하지 않는다. SelectedAcademy는 localStorage에 저장되며, 마운트 시 1회 Academy list 조회로 유효성 검증 (삭제된 academy id fallback).

### 8.3 Academy (학원 관리자)

| 항목 | 위치 |
|---|---|
| Layout | `src/components/academy/AcademyLayout.jsx` (CurrentAcademyProvider + RouteGuard 포함) |
| Guard | `src/components/academy/AcademyRouteGuard.jsx` |
| Pages | `src/pages/academy/` (Dashboard, Profile, Students, Teachers, Classes, Games, Analytics, Ranking, CsvImport, StudentHistory) |
| Context | `CurrentAcademyContext` (서버 도출 academy_id) |
| 인증 | `ProtectedRoute` + `AcademyRouteGuard` (AcademyMember OWNER/ADMIN) |
| 데이터 접근 | Backend Function 경유 (resolveAcademy 검증) |

### 8.4 Teacher (향후)

현재 미구현. TEACHER 역할용 포털. 예정 기능:
- 담당 반 학생 조회
- 학습 진도 확인
- 문제 관리 (제한적)

### 8.5 Student (학생)

| 항목 | 위치 |
|---|---|
| Layout | `src/components/student/StudentLayout.jsx` (StudentPlayProvider + RouteGuard 포함) |
| Guard | `src/components/student/StudentRouteGuard.jsx` |
| Pages | `src/pages/student/` (StudentHome, StudentGames, StudentGamePlay, StudentHistory, StudentRanking) |
| Context | `StudentPlayContext` (서버 도출 student_id + academy_id) |
| 인증 | `ProtectedRoute` + `StudentRouteGuard` (AcademyMember STUDENT) |
| 데이터 접근 | Backend Function 경유 (resolveStudentPlayContext 검증) |

---

## 9. 의존성 규칙

```
UI → (Backend Function) → shared 모듈 → CORE (base44 client)

허용:
  UI → Backend Function (via base44.functions.invoke)
  Backend Function → shared 모듈 (import)
  shared 모듈 → CORE (base44 client)
  shared 모듈 → 다른 shared 모듈 (같은 계층 내)

금지:
  UI → shared 모듈 직접 import (base44/shared/*.ts)
  UI → base44.entities.* 직접 조회 (Academy/Student Portal)
  Backend Function → UI 컴포넌트 import
  LEARNING → BUSINESS 의존
  BUSINESS → LEARNING 의존 (FeatureEntitlement 검증은 별도 인터페이스)
  COMPETITION → LEARNING Ranking 직접 호출
```

**예외**:
- HQ Portal은 `base44.entities.*`를 직접 조회할 수 있다 (admin RLS). 단, 보안 검증은 여전히 Backend Function에서 수행.
- Public Portal은 `ContactInquiry` 생성만 직접 수행 (RLS 허용).