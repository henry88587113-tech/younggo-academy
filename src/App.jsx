import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { HashRouter as Router, Route, Routes, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import DemoRoleSwitcher from '@/components/demo/DemoRoleSwitcher';
import DemoAcademyLinkBridge from '@/components/demo/DemoAcademyLinkBridge';
import { registerNavigator } from '@/api/localSession';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { KoreanLangProvider } from '@/lib/koreanI18n.jsx';
import { setMood as setBgmMood } from '@/lib/bgmEngine.js';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ScheduledCallWatcher from '@/components/tutor/ScheduledCallWatcher';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import HQLayout from '@/components/hq/HQLayout';
import HQRouteGuard from '@/components/hq/HQRouteGuard';
import Dashboard from '@/pages/hq/Dashboard';
import AcademyList from '@/pages/hq/AcademyList';
import FranchiseInquiries from '@/pages/hq/FranchiseInquiries';
import AcademyCreate from '@/pages/hq/AcademyCreate';
import AcademyDetail from '@/pages/hq/AcademyDetail';
import AcademyOnboarding from '@/pages/hq/AcademyOnboarding';
import HQQuestions from '@/pages/hq/HQQuestions';
import HQStudents from '@/pages/hq/HQStudents';
import HQAnalytics from '@/pages/hq/HQAnalytics';
import HQGames from '@/pages/hq/HQGames';
import HQTheme from '@/pages/hq/HQTheme';
import HQLogs from '@/pages/hq/HQLogs';
import HQAiTutor from '@/pages/hq/HQAiTutor';
import HQBillingPlans from '@/pages/hq/HQBillingPlans';
import HQPaymentLab from '@/pages/hq/HQPaymentLab';
import HQKorean from '@/pages/hq/HQKorean';
import PublicLayout from '@/components/public/PublicLayout';
import HomePage from '@/pages/public/HomePage';
import FeaturesPage from '@/pages/public/FeaturesPage';
import ContactPage from '@/pages/public/ContactPage';
import IntroPage from '@/pages/public/IntroPage';
import IntroTutorPage from '@/pages/public/IntroTutorPage';
import ReadingPage from '@/pages/public/ReadingPage';
import HoneycombPage from '@/pages/public/HoneycombPage';
import EscapePage from '@/pages/public/EscapePage';
import AcademySitePage from '@/pages/public/AcademySitePage';
import ParentAbsenceReply from '@/pages/public/ParentAbsenceReply';
import QuizQrPage from '@/pages/public/QuizQrPage';
import KoreanCoursePage from '@/pages/public/KoreanCoursePage';
import KoreanGamesPage from '@/pages/public/KoreanGamesPage';
import KoreanRecruitPage from '@/pages/public/KoreanRecruitPage';
import KoreanVerifyPage from '@/pages/public/KoreanVerifyPage';
import DemoHome from '@/pages/demo/DemoHome';
import AcademyLayout from '@/components/academy/AcademyLayout';
import AcademyDashboard from '@/pages/academy/AcademyDashboard';
import AcademyProfile from '@/pages/academy/AcademyProfile';
import AcademyStudents from '@/pages/academy/AcademyStudents';
import AcademyTeachers from '@/pages/academy/AcademyTeachers';
import AcademyClasses from '@/pages/academy/AcademyClasses';
import AcademyAssignments from '@/pages/academy/AcademyAssignments';
import AcademyAttendance from '@/pages/academy/AcademyAttendance';
import AcademyGames from '@/pages/academy/AcademyGames';
import AcademyAiTutor from '@/pages/academy/AcademyAiTutor';
import AcademyWebsite from '@/pages/academy/AcademyWebsite';
import AcademyWebsitePreview from '@/pages/academy/AcademyWebsitePreview';
import GamePlay from '@/pages/academy/GamePlay';
import AcademyCsvImport from '@/pages/academy/AcademyCsvImport';
import AcademyQuestionUpload from '@/pages/academy/AcademyQuestionUpload';
import AcademyBilling from '@/pages/academy/AcademyBilling';
import AcademyTuition from '@/pages/academy/AcademyTuition';
import AcademyStudentHistory from '@/pages/academy/StudentHistory';
import AcademyAnalytics from '@/pages/academy/AcademyAnalytics';
import ClassAnalyticsDetail from '@/pages/academy/ClassAnalyticsDetail';
import AcademyRanking from '@/pages/academy/AcademyRanking';
import AcademyHomework from '@/pages/academy/AcademyHomework';
import AcademyGrowth from '@/pages/academy/AcademyGrowth';
import AcademyWorksheet from '@/pages/academy/AcademyWorksheet';
import AcademyTheme from '@/pages/academy/AcademyTheme';
import AcademyWrongNotebook from '@/pages/academy/AcademyWrongNotebook';
import AcademyKoreanProgress from '@/pages/academy/AcademyKoreanProgress';
// 2026-12-21 원장님 필수 기능 3종 (리포트 · 등하원 · 반/상담 — 모두 0원)
import AcademyReports from '@/pages/academy/AcademyReports';
import AcademyCheckin from '@/pages/academy/AcademyCheckin';
import AcademyMakeup from '@/pages/academy/AcademyMakeup';
import AcademyInquiries from '@/pages/academy/AcademyInquiries';
// 2026-12-21 학원별 전용 앱 설정 · 공지·알림 (모두 0원)
import AcademyNotices from '@/pages/academy/AcademyNotices';
import AcademyApp from '@/pages/academy/AcademyApp';
import ParentReportPublic from '@/pages/public/ParentReportPublic';
import KioskCheckin from '@/pages/public/KioskCheckin';
import WrongNotebook from '@/pages/WrongNotebook';
import HQCsvImport from '@/pages/hq/HQCsvImport';
import StudentLayout from '@/components/student/StudentLayout';
import StudentHome from '@/pages/student/StudentHome';
import StudentGames from '@/pages/student/StudentGames';
import StudentGamePlay from '@/pages/student/StudentGamePlay';
import StudentHistory from '@/pages/student/StudentHistory';
import StudentRanking from '@/pages/student/StudentRanking';
import StudentAiTutor from '@/pages/student/StudentAiTutor';
import StudentReading from '@/pages/student/StudentReading';
import StudentHoneycomb from '@/pages/student/StudentHoneycomb';
import StudentEscape from '@/pages/student/StudentEscape';
import StudentKorean from '@/pages/student/StudentKorean';
import StudentKoreanGames from '@/pages/student/StudentKoreanGames';
import AcademyBattle from '@/pages/academy/AcademyBattle';
import ClassBattleJoin from '@/pages/battle/ClassBattleJoin';
import ClassBattleStage from '@/pages/battle/ClassBattleStage';
import BattleStageOpen from '@/pages/battle/BattleStageOpen';
// Add page imports here

/**
 * 🎵 화면 길에 따른 BGM 분위기
 *   · 방탈출(escape) → 미스터리(0.08)  · 읽기 훈련(reading)·한국어 수업(korean) → 잔잔한 앰비언트(0.08)
 *   · 그 외 모든 게임·퀴즈·홈 → 밝고 경쾌한 아케이드(0.12)
 */
export function bgmMoodForPath(pathname) {
  const p = String(pathname || '/');
  if (/(^|\/)escape(\/|$)/.test(p)) return 'mystery';
  if (/(^|\/)reading(\/|$)/.test(p)) return 'calm';
  if (/(^|\/)korean(\/|$)/.test(p)) return 'calm';
  return 'bright';
}

function BgmMoodSync() {
  const location = useLocation();
  useEffect(() => {
    setBgmMood(bgmMoodForPath(location.pathname));
  }, [location.pathname]);
  return null;
}

/** 로컬 세션(로그아웃/로그인 이동)에서 react-router navigate 를 쓸 수 있게 연결 */
function NavigatorBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    registerNavigator((path) => navigate(path));
  }, [navigate]);
  return null;
}

/**
 * DEMO 역할 전환 배지는 데모 도구다.
 * 학부모가 보는 공개 응답 페이지(#/p/...)에는 노출하지 않는다.
 */
function DemoSwitcherGate() {
  const location = useLocation();
  if (location.pathname.startsWith('/p/')) return null;
  // 학원 관계자에게 그대로 보내는 소개서·튜터 체험 화면에는 데모 배지를 띄우지 않는다.
  if (location.pathname === '/intro' || location.pathname.startsWith('/intro/')) return null;
  // 학생 입장·16:9 중계화면은 그 자체가 공유 화면이라 데모 배지를 띄우지 않는다.
  if (location.pathname.startsWith('/battle/')) return null;
  // 코리언클릭 2027 모집공고·게임 체험(/demo)은 외부에 그대로 공유하는 공개 페이지 — 좌하단 데모 배지가 본문·푸터·카드를 가리지 않게 숨긴다.
  if (location.pathname.startsWith('/a/koreanclick/recruit')) return null;
  if (location.pathname === '/demo') return null;
  // 학부모 학습 리포트(#/r/<토큰>) · 등하원 키패드(#/kiosk/<학원코드>)는 학부모·태블릿에 그대로 띄우는 공개 화면 — 데모 배지를 숨긴다.
  if (location.pathname.startsWith('/r/')) return null;
  if (location.pathname.startsWith('/kiosk/')) return null;
  return <DemoRoleSwitcher />;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* PUBLIC - 인증 불필요 */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/demo" element={<DemoHome />} />
        <Route path="/contact" element={<ContactPage />} />
      </Route>

      {/* INTRO - 학원 관계자용 원페이지 소개서 (공개, 헤더·푸터 없이 독립 렌더링) */}
      <Route path="/intro" element={<IntroPage />} />
      <Route path="/intro/tutor" element={<IntroTutorPage />} />
      {/* READING SHADOWING - 로그인 없이 체험 (가맹점 홈·소개서에서 연결) */}
      <Route path="/reading" element={<ReadingPage />} />
      {/* HONEYCOMB ALPHABET BATTLE - 로그인 없이 체험 */}
      <Route path="/honeycomb" element={<HoneycombPage />} />
      {/* MAZE ESCAPE - 로그인 없이 체험 (미로 방탈출 영어 퀴즈) */}
      <Route path="/escape" element={<EscapePage />} />
      {/* WORKSHEET QUIZ - 시험지 QR을 찍으면 열리는 복습 게임 (로그인 없이) */}
      <Route path="/quiz-qr" element={<QuizQrPage />} />

      {/* KOREAN STARTER - 코리언클릭 국제교육원 왕초보 6단계 (로그인 없이 바로 시작) */}
      <Route path="/a/:academyCode/korean" element={<KoreanCoursePage />} />
      {/* 한국어 게임 — 말문클릭에서 검수해 옮긴 한국어 문제로만 플레이(로그인 없이) */}
      <Route path="/a/:academyCode/korean-games" element={<KoreanGamesPage />} />
      {/* 코리언클릭 새 수업 방식 원페이지 모집공고 · 3분 레벨테스트 (로그인 없이) */}
      <Route path="/a/:academyCode/recruit" element={<KoreanRecruitPage />} />
      {/* 학생증·수료증 QR 진위 확인 (로그인 없이) */}
      <Route path="/verify/korean/:number" element={<KoreanVerifyPage />} />

      {/* ACADEMY PUBLIC SITE - 인증 불필요, 독립 렌더링 */}
      <Route path="/a/:academyCode" element={<AcademySitePage />} />

      {/* PARENT ABSENCE REPLY - 인증 불필요, 학부모 1초 결석 사유 응답 */}
      <Route path="/p/absence" element={<ParentAbsenceReply />} />

      {/* 학부모 주간/월간 학습 리포트 — 로그인 없이 공유 링크(#/r/<토큰>)만 누르면 열린다 (0원) */}
      <Route path="/r/:token" element={<ParentReportPublic />} />
      {/* 등·하원 키패드 — 학원 입구 태블릿·폰에 띄워 두는 공개 화면 (#/kiosk/<학원코드>) */}
      <Route path="/kiosk/:academyCode" element={<KioskCheckin />} />

      {/* 수업 대결방 — 방 코드로 입구 / 학생 입장(로그인 없이 이름만) / 16:9 실시간 중계화면(줌 화면 공유) */}
      <Route path="/battle" element={<BattleStageOpen />} />
      <Route path="/battle/j/:code" element={<ClassBattleJoin />} />
      <Route path="/battle/s/:code" element={<ClassBattleStage />} />

      {/* HQ - 인증 + HQ 권한 */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route
          element={
            <HQRouteGuard>
              <HQLayout />
            </HQRouteGuard>
          }
        >
          <Route path="/hq/dashboard" element={<Dashboard />} />
          <Route path="/hq/academies" element={<AcademyList />} />
          <Route path="/hq/franchise-inquiries" element={<FranchiseInquiries />} />
          <Route path="/hq/academies/new" element={<AcademyCreate />} />
          <Route path="/hq/academies/:id" element={<AcademyDetail />} />
          <Route path="/hq/academies/:id/onboarding" element={<AcademyOnboarding />} />
          <Route path="/hq/questions" element={<HQQuestions />} />
          <Route path="/hq/students" element={<HQStudents />} />
          <Route path="/hq/analytics" element={<HQAnalytics />} />
          <Route path="/hq/games" element={<HQGames />} />
          {/* 게임 UI 테마(A/B/C) — 본사가 정하면 모든 학원 학생 화면에 실시간 반영 */}
          <Route path="/hq/theme" element={<HQTheme />} />
          <Route path="/hq/ai-tutor" element={<HQAiTutor />} />
          <Route path="/hq/logs" element={<HQLogs />} />
          <Route path="/hq/billing/plans" element={<HQBillingPlans />} />
          {/* 본사 전용 비공개 결제 테스트실 — 다른 화면에는 링크를 두지 않는다 */}
          <Route path="/hq/payment-lab" element={<HQPaymentLab />} />
          <Route path="/hq/csv-import" element={<HQCsvImport />} />
          {/* 한국어 직영 가맹점(코리언클릭 국제교육원) 세팅·운영 현황 — 본사 전용 */}
          <Route path="/hq/korean" element={<HQKorean />} />
        </Route>
        <Route element={<AcademyLayout />}>
          {/* #/academy — 원장 화면 입구(짧은 주소). 대시보드로 바로 보낸다. */}
          <Route path="/academy" element={<Navigate to="/academy/dashboard" replace />} />
          <Route path="/academy/dashboard" element={<AcademyDashboard />} />
          <Route path="/academy/profile" element={<AcademyProfile />} />
          <Route path="/academy/students" element={<AcademyStudents />} />
          <Route path="/academy/teachers" element={<AcademyTeachers />} />
          <Route path="/academy/classes" element={<AcademyClasses />} />
          {/* 학부모 학습 리포트 (주간/월간 · 0원 공유 링크) */}
          <Route path="/academy/reports" element={<AcademyReports />} />
          {/* 등·하원 키패드 설정 (PIN · 키오스크 링크) */}
          <Route path="/academy/checkin" element={<AcademyCheckin />} />
          {/* 등하원 현황 · 결석 보강 캘린더 */}
          <Route path="/academy/makeup" element={<AcademyMakeup />} />
          {/* 신규 상담 · 레벨테스트 · 학생/반 등록 전환 */}
          <Route path="/academy/inquiries" element={<AcademyInquiries />} />
          {/* 학원 공지사항 · 알림 (AcademyNotice — academy_id 로만 범위 제한) */}
          <Route path="/academy/notices" element={<AcademyNotices />} />
          {/* 학원 전용 앱 설정 — 아이콘 미리보기 · 설치 링크 · QR · 설치 안내 복사 */}
          <Route path="/academy/app" element={<AcademyApp />} />
          <Route path="/academy/assignments" element={<AcademyAssignments />} />
          <Route path="/academy/homework" element={<AcademyHomework />} />
          <Route path="/academy/growth" element={<AcademyGrowth />} />
          <Route path="/academy/worksheet" element={<AcademyWorksheet />} />
          <Route path="/academy/attendance" element={<AcademyAttendance />} />
          <Route path="/academy/games" element={<AcademyGames />} />
          {/* 게임 UI 테마 선택 (기본 A · 클린 화이트) — 원장·관리자 */}
          <Route path="/academy/theme" element={<AcademyTheme />} />
          {/* 학생 오답노트 — 학생이 게임에서 틀린 문제를 학원에서 본다 */}
          <Route path="/academy/wrong-notebook" element={<AcademyWrongNotebook />} />
          {/* 왕초보 한국어 6단계 통합관리 — 코리언클릭 국제교육원 직영 과정 */}
          <Route path="/academy/korean" element={<AcademyKoreanProgress />} />
          {/* 오늘 배운 단원 1클릭 수업 대결방 (+16:9 중계화면) */}
          <Route path="/academy/battle" element={<AcademyBattle />} />
          <Route path="/academy/ai-tutor" element={<AcademyAiTutor />} />
          <Route path="/academy/website" element={<AcademyWebsite />} />
          <Route path="/academy/website/preview" element={<AcademyWebsitePreview />} />
          <Route path="/academy/games/play/:gameCode" element={<GamePlay />} />
          <Route path="/academy/students/:studentId/history" element={<AcademyStudentHistory />} />
          <Route path="/academy/analytics" element={<AcademyAnalytics />} />
          <Route path="/academy/analytics/classes/:classId" element={<ClassAnalyticsDetail />} />
          <Route path="/academy/ranking" element={<AcademyRanking />} />
          <Route path="/academy/csv-import" element={<AcademyCsvImport />} />
          {/* 교사·원장 문제 업로드 → 게임·방탈출 출제 (2026-12-16) */}
          <Route path="/academy/question-upload" element={<AcademyQuestionUpload />} />
          <Route path="/academy/billing" element={<AcademyBilling />} />
          <Route path="/academy/tuition" element={<AcademyTuition />} />
        </Route>

        {/* STUDENT - 인증 + STUDENT 권한 */}
        <Route element={<StudentLayout />}>
          <Route path="/student/home" element={<StudentHome />} />
          <Route path="/student/games" element={<StudentGames />} />
          <Route path="/student/games/:gameCode" element={<StudentGamePlay />} />
          <Route path="/student/tutor" element={<StudentAiTutor />} />
          <Route path="/student/reading" element={<StudentReading />} />
          <Route path="/student/honeycomb" element={<StudentHoneycomb />} />
          <Route path="/student/escape" element={<StudentEscape />} />
          {/* 왕초보 한국어 6단계 — 카드로 외우고 게임으로 확인, 이력 자동 저장 */}
          <Route path="/student/korean" element={<StudentKorean />} />
          {/* 한국어 트랙 게임 — 말문클릭에서 검수해 옮긴 한국어 문제만 나온다(track: 'ko') */}
          <Route path="/student/korean-games" element={<StudentKoreanGames />} />
          <Route path="/student/history" element={<StudentHistory />} />
          <Route path="/student/ranking" element={<StudentRanking />} />
        </Route>

        {/* 누적 오답노트 — 학생·선생님이 같은 주소로 연다 (#/wrong-notebook) */}
        <Route path="/wrong-notebook" element={<WrongNotebook />} />
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <KoreanLangProvider>
          <Router>
            <NavigatorBridge />
            <DemoAcademyLinkBridge />
            <ScrollToTop />
            <BgmMoodSync />
            <ScheduledCallWatcher />
            <AuthenticatedApp />
            <DemoSwitcherGate />
          </Router>
        </KoreanLangProvider>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App