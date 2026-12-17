# PLAYON — 변경 영향 지도 (CHANGE_MAP)

> "무엇을 수정하려면 어디를 봐야 하는지"를 기록한 가이드.  
> 기존 기능 수정 시 본 문서를 먼저 확인하여 최소 영향 범위를 파악한다.

---

## 1. 인증 / 권한

### 학원 인증 문제
→ `base44/shared/academyAuth.ts` — `resolveAcademyContext()`
→ 관련: `base44/functions/academy_getCurrentContext/entry.ts`
→ 프론트엔드: `src/contexts/CurrentAcademyContext.jsx`, `src/lib/academyAccess.js`

### 학생 인증 문제
→ `base44/shared/studentPlayAuth.ts` — `resolveStudentPlayContext()` (V1: ACTIVE STUDENT membership 다중 검증, academy_id 기반 Profile 필터링)
→ 관련: `base44/functions/student_getPlayContext/entry.ts`
→ 프론트엔드: `src/contexts/StudentPlayContext.jsx`, `src/lib/studentAccess.js`

### 학생/강사 로그인 계정 연결 문제
→ `base44/shared/accountLinking.ts` — `linkAccountToUser()`, `validateRoleConflict()`, `ensureMembership()`, `findUserByEmail()`
→ 관련 함수:
  - `base44/functions/student_linkAccount/entry.ts`
  - `base44/functions/teacher_linkAccount/entry.ts`
→ 정책: V1 — 한 User → 한 StudentProfile / 한 TeacherProfile, 한 User → 한 학원의 동일 역할 membership, 역할 카테고리 중복 금지
→ 프론트엔드: `src/lib/academyPeople.js` — `student_linkAccount()`, `teacher_linkAccount()`

### 관리자 역할 연결 정책 (academy_linkAdmin)
→ `base44/shared/academyRolePolicy.ts` — `validateAdminLinkRole()`, `isAdminRole()`, `isLearningRole()`
→ 관련 함수: `base44/functions/academy_linkAdmin/entry.ts`
→ 정책: V2 — STUDENT/TEACHER membership → ACADEMY_ADMIN/OWNER 자동 승격 금지, StudentProfile/TeacherProfile user_id 연결 → 관리자 연결 거부, ACADEMY_OWNER → ACADEMY_ADMIN downgrade 금지
→ 학생/강사 계정 연결(`accountLinking.ts`)과 책임 분리: accountLinking.ts는 STUDENT/TEACHER 로그인 연결, academyRolePolicy.ts는 관리자 역할 연결 정책

### HQ 권한 검증 문제
→ `base44/shared/hqAuth.ts` — `resolveHQContext()` (중앙 판정, V1: BASE44_ADMIN_BOOTSTRAP)
→ 호환 wrapper: `base44/shared/academyQuestions.ts` — `resolveHQ()` (기존 시그니처 유지)
→ 관련: `src/components/hq/HQRouteGuard.jsx`, `src/lib/hqAccess.js` (auth_getHQContext Backend Function 호출)

### HQ Frontend 접근 판정
→ `src/lib/hqAccess.js` — `auth_checkHQAccess()` (Backend Function auth_getHQContext 경유)
→ Backend Function: `base44/functions/auth_getHQContext/entry.ts`

### 테넌시 격리 / Cross-Academy 문제
→ `base44/shared/academyPeople.ts` — `assertOwnAcademy()`, `assertClassInAcademy()`, `assertTeacherInAcademy()`
→ 원칙 문서: `docs/TENANCY_SECURITY.md`

---

## 2. 학원 관리

### 학원 생성 / 개통
→ `base44/shared/academyOnboarding.ts` — `computeOnboardingStatus()`
→ 관련 함수:
  - `base44/functions/academy_createWithOnboarding/entry.ts`
  - `base44/functions/academy_linkAdmin/entry.ts` (V2: 역할 덮어쓰기 금지, `academyRolePolicy.ts` 사용)
  - `base44/functions/academy_getOnboardingStatus/entry.ts`
→ 역할 정책: `base44/shared/academyRolePolicy.ts` — `validateAdminLinkRole()` (STUDENT/TEACHER → 관리자 자동 승격 금지)
→ 프론트엔드: `src/pages/hq/AcademyCreate.jsx`, `src/pages/hq/AcademyOnboarding.jsx`, `src/lib/academyOnboarding.js`

### 학원 브랜딩 (로고/색상)
→ `base44/functions/academy_updateMyBranding/entry.ts`
→ 프론트엔드: `src/pages/academy/AcademyProfile.jsx`, `src/components/academy/AcademyLogo.jsx`

### 학원 상태 / 계약 상태
→ Entity: `Academy` (`status`, `contract_status`)
→ 관련: `base44/shared/academyAuth.ts` (SUSPENDED/TERMINATED 차단)

---

## 3. 학생 / 강사 / 반 관리

### 학생 Profile 관리
→ `base44/shared/academyPeople.ts` — 공통 헬퍼 (`resolveAcademy`, `assertOwnAcademy`)
→ 관련 함수:
  - `base44/functions/student_create/entry.ts`
  - `base44/functions/student_update/entry.ts`
  - `base44/functions/student_changeStatus/entry.ts`
  - `base44/functions/student_assignClass/entry.ts`
  - `base44/functions/student_listMyAcademy/entry.ts`
→ 프론트엔드: `src/pages/academy/AcademyStudents.jsx`, `src/components/academy/people/StudentFormDialog.jsx`, `src/lib/academyPeople.js`

### 학생 로그인 계정 연결
→ `base44/shared/accountLinking.ts` — `linkAccountToUser()`, `validateRoleConflict()`, `ensureMembership()`
→ 관련 함수:
  - `base44/functions/student_linkAccount/entry.ts`
→ 프론트엔드: `src/lib/academyPeople.js` — `student_linkAccount()`

### 학생 Portal 인증
→ `base44/shared/studentPlayAuth.ts` — `resolveStudentPlayContext()` (V1: ACTIVE STUDENT membership 다중 검증, academy_id 기반 Profile 필터링)

### 강사 Profile 관리
→ `base44/shared/academyPeople.ts` — `assertTeacherInAcademy()`
→ 관련 함수:
  - `base44/functions/teacher_create/entry.ts`
  - `base44/functions/teacher_update/entry.ts`
  - `base44/functions/teacher_changeStatus/entry.ts`
  - `base44/functions/teacher_listMyAcademy/entry.ts`
→ 프론트엔드: `src/pages/academy/AcademyTeachers.jsx`, `src/components/academy/people/TeacherFormDialog.jsx`

### 강사 로그인 계정 연결
→ `base44/shared/accountLinking.ts` — `linkAccountToUser()`, `validateRoleConflict()`, `ensureMembership()`
→ 관련 함수:
  - `base44/functions/teacher_linkAccount/entry.ts`
→ 프론트엔드: `src/lib/academyPeople.js` — `teacher_linkAccount()`

### 반(Class) 관리
→ `base44/shared/academyPeople.ts` — `assertClassInAcademy()`
→ 관련 함수:
  - `base44/functions/class_create/entry.ts`
  - `base44/functions/class_update/entry.ts`
  - `base44/functions/class_changeStatus/entry.ts`
  - `base44/functions/class_assignTeacher/entry.ts`
  - `base44/functions/class_listMyAcademy/entry.ts`
→ 프론트엔드: `src/pages/academy/AcademyClasses.jsx`, `src/components/academy/people/ClassFormDialog.jsx`

---

## 4. 문제 관리

### 학원 문제 (ACADEMY)
→ `base44/shared/academyQuestions.ts` — `assertQuestionWritable()`, `listQuestionsForAcademy()`
→ 관련 함수:
  - `base44/functions/question_create/entry.ts`
  - `base44/functions/question_update/entry.ts`
  - `base44/functions/question_delete/entry.ts`
  - `base44/functions/question_listMyAcademy/entry.ts`
→ 프론트엔드: `src/components/academy/games/QuestionManageDialog.jsx`, `src/lib/academyQuestions.js`

### 본사 문제 (GLOBAL)
→ `base44/shared/academyQuestions.ts` — `resolveHQ()`, `listAllQuestionsForHQ()`
→ 관련 함수:
  - `base44/functions/question_createGlobal/entry.ts`
  - `base44/functions/question_updateGlobal/entry.ts`
  - `base44/functions/question_listHQ/entry.ts`
→ 프론트엔드: `src/pages/hq/HQQuestions.jsx`, `src/components/hq/questions/HQQuestionFormDialog.jsx`, `src/lib/hqQuestions.js`

### 문제 접근 권한 (학생 플레이)
→ `base44/shared/learningHistory.ts` — `validateQuestionForStudent()`

---

## 5. CSV 업로드

### CSV 파이프라인
→ `base44/shared/csvPipeline.ts` — `runPipeline()`, `importValidRows()`, `parseCSV()`, `validateRow()`
→ 게임별 검증: `base44/shared/csvGameValidators.ts` — `getGameValidator()`, `isImportableGame()`
→ 관련 함수:
  - `base44/functions/csv_createBatch/entry.ts`
  - `base44/functions/csv_parseAndValidate/entry.ts`
  - `base44/functions/csv_confirmImport/entry.ts`
  - `base44/functions/csv_cancelBatch/entry.ts`
  - `base44/functions/csv_getMyHistory/entry.ts`
  - `base44/functions/csv_hqGetHistory/entry.ts`
→ 프론트엔드:
  - 학원: `src/pages/academy/AcademyCsvImport.jsx`, `src/lib/csvImport.js`
  - HQ: `src/pages/hq/HQCsvImport.jsx`
  - 공통 컴포넌트: `src/components/csv/` (CsvImportWizard, CsvTemplateInfo, CsvPreviewTable, CsvUploadStep, CsvConfirmDialog, CsvHistoryTable)
→ 규격 문서: `docs/CSV_CONTRACT.md`

### 새 게임 CSV 지원 추가
→ `base44/shared/csvGameValidators.ts` — validator 함수 추가 + `GAME_VALIDATORS` registry 등록
→ `src/components/csv/CsvTemplateInfo.jsx` — 템플릿 정보 추가
→ `docs/CSV_CONTRACT.md` — 규격 문서 업데이트

---

## 6. 학습 세션 / 게임 실행

### 세션 생명주기
→ `base44/shared/learningHistory.ts` — `validateSession()`, `assertSessionMatch()`, `assertCompletable()`, `sanitizeQuestionForPlay()`
→ 관련 함수:
  - `base44/functions/learning_startGameSession/entry.ts` — 세션 시작 + 문제 조회
  - `base44/functions/learning_submitAnswer/entry.ts` — 정답 제출 (서버 측 판정)
  - `base44/functions/learning_finishGameSession/entry.ts` — 세션 완료 + GameResult 생성
  - `base44/functions/learning_createSession/entry.ts` (레거시)
  - `base44/functions/learning_completeSession/entry.ts` (레거시)
  - `base44/functions/learning_addQuestionResult/entry.ts` (레거시)
→ 프론트엔드:
  - 학원: `src/pages/academy/GamePlay.jsx`, `src/components/academy/games/GamePlay006.jsx`
  - 학생: `src/pages/student/StudentGamePlay.jsx`, `src/components/student/StudentGamePlay001.jsx`, `StudentGamePlay004.jsx`, `StudentGamePlay006.jsx`, `StudentGamePlay009.jsx`
  - 공통: `src/lib/studentLearning.js`, `src/lib/academyLearning.js`

### 정답 판정 로직
→ `base44/shared/learningHistory.ts` — `normalizeAnswer()` (타입별 normalization)
→ 서버 측 판정: `base44/functions/learning_submitAnswer/entry.ts`

### 문제 Sanitization (부정행위 방지)
→ `base44/shared/learningHistory.ts` — `sanitizeQuestionForPlay()` (answer 제거, tokens 셔플, audio_url 검증)

### 게임 활성화 관리
→ `base44/shared/learningHistory.ts` — `validateGameAvailable()`
→ 관련 함수:
  - `base44/functions/academyGameConfig_listMyAcademy/entry.ts`
  - `base44/functions/academyGameConfig_setEnabled/entry.ts`
  - `base44/functions/student_listAvailableGames/entry.ts`
  - `base44/functions/gameCatalog_list/entry.ts`
→ 프론트엔드: `src/pages/academy/AcademyGames.jsx`

---

## 7. 학습 이력 조회

### 학생 본인 이력
→ 관련 함수:
  - `base44/functions/learning_getMyHistory/entry.ts`
  - `base44/functions/learning_getMySessionDetail/entry.ts`
→ 프론트엔드: `src/pages/student/StudentHistory.jsx`, `src/components/student/SessionDetailDialog.jsx`

### 학원 관리자용 학생 이력
→ 관련 함수:
  - `base44/functions/learning_getStudentHistory/entry.ts`
  - `base44/functions/learning_getSessionDetail/entry.ts`
→ 프론트엔드: `src/pages/academy/StudentHistory.jsx`, `src/components/academy/StudentHistorySummary.jsx`, `src/components/academy/StudentSessionDetailDialog.jsx`

### 게임 이름 매핑
→ `src/lib/gameNames.js` — `useGameNames` 훅 (GameCatalog 연동)

### 게임 숙제 이력 분석 / 미완료 알림
→ `src/server/shared/homeworkAnalytics.ts` — `analyzeHomework()`, `summarizeStudentHomework()` (출석 판정과 같은 소비 규칙)
→ 관련 함수:
  - `homework_listAcademyIncomplete` (원장/관리자 · 미완료자 현황)
  - `homework_getStudentAlerts` / `homework_ackReminders` (학생 알림창)
  - `homework_sendReminder` (학생 앱 알림 등록 · `HomeworkReminder`)
→ 프론트엔드:
  - `src/components/student/StudentHomeworkBell.jsx` (학생 헤더 알림 종)
  - `src/components/academy/HomeworkIncompletePanel.jsx` (대시보드 compact / 페이지 full)
  - `src/pages/academy/AcademyHomework.jsx` (`#/academy/homework`)
  - `src/lib/homeworkAlerts.js` (호출 래퍼 · 안내 문구 생성 · 복사)

---

## 8. 통계

### 학원 통계
→ `base44/shared/learningAnalytics.ts` — `aggregateGameResults()`, `aggregateByStudent()`, `groupByDate()`, `fetchAcademyGameResults()`, `buildStudentMap()`, `buildClassMap()`, `buildTeacherMap()`
→ 관련 함수:
  - `base44/functions/analytics_getAcademyOverview/entry.ts`
  - `base44/functions/analytics_getClassDetail/entry.ts`
  - `base44/functions/analytics_getStudentActivity/entry.ts`
→ 프론트엔드:
  - `src/pages/academy/AcademyAnalytics.jsx`
  - `src/pages/academy/ClassAnalyticsDetail.jsx`
  - 컴포넌트: `src/components/academy/analytics/` (AnalyticsSummary, DailyTrendChart, GameBreakdownTable, ClassSummaryTable, StudentActivityTable)
  - `src/lib/academyAnalytics.js`

---

## 9. 랭킹

### 랭킹 계산 / 정렬
→ `base44/shared/ranking.ts` — `buildRankingEntries()`, `sortRankingEntries()`, `assignRanks()`, `resolveRankingDateRange()`
→ 관련 함수:
  - `base44/functions/ranking_getAcademyLeaderboard/entry.ts`
  - `base44/functions/ranking_getClassLeaderboard/entry.ts`
  - `base44/functions/ranking_getGameLeaderboard/entry.ts`
  - `base44/functions/ranking_getMyRank/entry.ts`
→ 프론트엔드:
  - 학원: `src/pages/academy/AcademyRanking.jsx`
  - 학생: `src/pages/student/StudentRanking.jsx`
  - `src/lib/ranking.js`

### 학습 효과 상승 그래프
→ `src/server/shared/learningGrowth.ts` — `buildGrowth()` (회차별/주간별 정답률·점수, 개인·반 성장 Δ)
→ 관련 함수: `analytics_getLearningGrowth` (원장/관리자), `hq_getLearningOps` (본사 통합 스냅샷)
→ 프론트엔드: `src/pages/academy/AcademyGrowth.jsx` (`#/academy/growth`), `src/lib/academyGrowth.js`, `src/components/hq/HQLearningOpsPanel.jsx`

### 랭킹 정책 변경 (동점 처리 등)
→ `base44/shared/ranking.ts` — `sortRankingEntries()` 함수 내 정렬 기준 수정
→ 주의: 변경 시 `docs/` 내 랭킹 정책 문서도 업데이트

---

## 10. UI — 포털별

### HQ 화면
→ `src/pages/hq/` — Dashboard, AcademyList, AcademyCreate, AcademyDetail, AcademyOnboarding, HQQuestions, HQCsvImport
→ `src/components/hq/` — HQLayout, HQSidebar, HQHeader, HQRouteGuard, AcademyBadges, questions/
→ Context: `src/contexts/SelectedAcademyContext.jsx`
→ 라우트: `src/App.jsx` 내 `/hq/*` 라우트 그룹

### 학원 화면
→ `src/pages/academy/` — AcademyDashboard, AcademyProfile, AcademyStudents, AcademyTeachers, AcademyClasses, AcademyGames, GamePlay, AcademyAnalytics, ClassAnalyticsDetail, AcademyRanking, AcademyCsvImport, StudentHistory, AcademyHomework, AcademyGrowth
→ `src/components/academy/` — AcademyLayout, AcademySidebar, AcademyHeader, AcademyRouteGuard, AcademyLogo, games/, people/, analytics/
→ Context: `src/contexts/CurrentAcademyContext.jsx`
→ 라우트: `src/App.jsx` 내 `/academy/*` 라우트 그룹

### 학생 화면
→ `src/pages/student/` — StudentHome, StudentGames, StudentGamePlay, StudentHistory, StudentRanking
→ `src/components/student/` — StudentLayout, StudentSidebar, StudentHeader, StudentRouteGuard, StudentGamePlay001/004/006/009, SessionDetailDialog
→ Context: `src/contexts/StudentPlayContext.jsx`
→ 라우트: `src/App.jsx` 내 `/student/*` 라우트 그룹

### 공개 화면
→ `src/pages/public/` — HomePage, FeaturesPage, ContactPage
→ `src/pages/demo/` — DemoHome (공개 데모 게임)
→ `src/components/public/` — PublicLayout, PublicHeader, PublicFooter, home/
→ 라우트: `src/App.jsx` 내 `/`, `/features`, `/demo`, `/contact` 라우트

---

## 11. 공통 / 코어

### 라우팅 변경
→ `src/App.jsx` — 모든 라우트 정의
→ 주의: ProtectedRoute, HQRouteGuard, AcademyRouteGuard, StudentRouteGuard 계층 구조 유지

### 인증 컨텍스트
→ `src/lib/AuthContext.jsx` — AuthProvider, useAuth
→ `src/components/ProtectedRoute.jsx` — 인증 가드
→ `src/lib/authReturnTo.js`, `src/lib/authRedirect.js` — 리다이렉트 로직

### 디자인 시스템
→ `src/index.css` — CSS 토큰 정의
→ `tailwind.config.js` — Tailwind 토큰 매핑
→ `src/components/ui/` — shadcn/ui 컴포넌트

### SDK 클라이언트
→ `src/api/base44Client.js` — base44 SDK 초기화
→ 주의: 모든 페이지/컴포넌트는 `@/api/base44Client`에서 import

---

## 12. 향후 도메인 (참고용)

### 결제 / 구독 (BUSINESS)
→ 현재 미구현. 추가 시 `base44/shared/business*.ts` + `base44/functions/payment_*` + `src/pages/hq/Billing*` 구조 예정
→ 주의: LEARNING 계층에 결제 로직을 넣지 않는다

### 대회 / 배틀링고 (COMPETITION)
→ 현재 미구현. 추가 시 `base44/shared/competition*.ts` + `base44/functions/tournament_*` + `base44/actors/` (실시간 매치) 구조 예정
→ 주의: 일반 Ranking 로직(`base44/shared/ranking.ts`)에 BattleLingo 로직을 섞지 않는다
---

## 13. 오답노트 자동 복습(FSRS) · 축하 폭죽 (2026-12-17)

### 오답노트 복습 일정이 이상할 때
→ `src/lib/fsrsReview.js` — ts-fsrs 스케줄러(목표 기억률 95% · 단기 스텝 끔 · 최대 365일)
→ 저장: 이 기기 `localStorage` `playon_fsrs_cards_v1` (오답 항목 key 별 카드 1장)
→ 규칙: 새 오답 = 오늘 복습 · 다시 틀림 = 오늘로 당김 · 3회 이상 맞히고 간격 14일↑ = 오답노트 졸업
→ 화면: `src/pages/WrongNotebook.jsx` (📅 배지 · 4버튼 다시/어려움/좋음/쉬움 · 다음 복습일)
→ 주의: 오답노트 자체는 `src/lib/wrongAnswerNotebook.js` — FSRS 카드는 여기서 만들지 않는다(화면에서 sync)

### 폭죽이 안 터지거나 너무 자주 터질 때
→ `src/lib/confetti.js` — `fireWinConfetti`(고득점·신기록) · `fireEscapeConfetti`(탈출) · `fireComboConfetti`(5연속)
→ `prefers-reduced-motion: reduce` 이면 아무것도 그리지 않는다(의도된 동작)
→ 기기 최고 기록: `src/lib/gameBestRecord.js` (`playon_game_best_v1`, 게임+레벨 단위, 3문항 이상만)
→ 호출 지점: `src/components/game/GameRunner.jsx`(판 종료) · `src/components/escape/EscapeGame.jsx`(탈출 성공)
→ 주의: `ClassBattleStage` 는 자체 색종이를 쓴다 — GameRunner 를 쓰지 않으므로 중복되지 않는다
