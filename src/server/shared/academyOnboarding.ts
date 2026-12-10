/**
 * academyOnboarding (shared)
 * 학원 개통(Onboarding) 상태를 기존 데이터에서 도출하는 orchestration layer.
 * 별도 Entity/필드 추가 없이 derived status 로 계산한다.
 *
 * Derived Status:
 *   DRAFT  - 학원명/코드 미설정
 *   SETUP  - 필수 항목 일부 미충족
 *   READY  - 필수 항목 모두 충족 (운영 가능)
 *   ACTIVE - READY + 학생 1명 이상 등록
 *
 * Academy.status(ACTIVE/SUSPENDED/TEST/TERMINATED)와 충돌하지 않는다:
 *   - Academy.status = 학원의 운영/계약 상태 (본사 관리)
 *   - derivedStatus = 개통 체크리스트 진행도 (자동 계산)
 */
import { fail } from './academyPeople.ts';

export async function computeOnboardingStatus(svc, academy_id) {
  let academy;
  try {
    academy = await svc.entities.Academy.get(academy_id);
  } catch (e) {
    return { error: fail('ACADEMY-NOT-FOUND', '학원을 찾을 수 없습니다.') };
  }
  if (!academy) {
    return { error: fail('ACADEMY-NOT-FOUND', '학원을 찾을 수 없습니다.') };
  }

  const [members, classes, gameConfigs, students, globalGame006Questions, gameCatalog] = await Promise.all([
    svc.entities.AcademyMember.filter({ academy_id }),
    svc.entities.AcademyClass.filter({ academy_id }),
    svc.entities.AcademyGameConfig.filter({ academy_id }),
    svc.entities.StudentProfile.filter({ academy_id }),
    svc.entities.Question.filter({ owner_type: 'GLOBAL', game_code: 'GAME-006', status: 'ACTIVE' }, null, 5),
    svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'game_code'),
  ]);

  // --- Checklist items ---
  const hasName = !!(academy.academy_name && academy.academy_name.trim());
  const hasCode = !!(academy.academy_code && academy.academy_code.trim());
  const isOperational = academy.status === 'ACTIVE' || academy.status === 'TEST';
  const hasBranding = !!(academy.logo_url) || academy.primary_color !== '#2563EB';

  const adminMembers = (members || []).filter(
    (m) => (m.role === 'ACADEMY_OWNER' || m.role === 'ACADEMY_ADMIN') && m.status === 'ACTIVE'
  );
  const hasAdmin = adminMembers.length > 0;

  const hasClass = (classes || []).length > 0;

  const game006Config = (gameConfigs || []).find((c) => c.game_code === 'GAME-006');
  const hasGame006Enabled = game006Config?.enabled === true;

  const hasGlobalQuestions = (globalGame006Questions || []).length > 0;
  const hasStudent = (students || []).length > 0;

  const checklist = [
    { key: 'academy_name', label: '학원명 설정', done: hasName, required: true },
    { key: 'academy_code', label: '학원코드 설정', done: hasCode, required: true },
    { key: 'status_operational', label: '운영 가능 상태 (ACTIVE/TEST)', done: isOperational, required: true },
    { key: 'branding', label: '브랜딩 설정 (로고/색상)', done: hasBranding, required: false },
    { key: 'admin_linked', label: '관리자(원장/관리자) 연결', done: hasAdmin, required: true },
    { key: 'class_ready', label: '반(Class) 생성', done: hasClass, required: false },
    { key: 'game_enabled', label: '게임 설정 (GAME-006 활성화)', done: hasGame006Enabled, required: true },
    { key: 'content_ready', label: '문제 준비 (GLOBAL 문제 사용 가능)', done: hasGlobalQuestions, required: true },
    { key: 'student_registered', label: '학생 등록', done: hasStudent, required: false },
  ];

  const requiredItems = checklist.filter((c) => c.required);
  const completedRequired = requiredItems.filter((c) => c.done);
  const completedAll = checklist.filter((c) => c.done);

  const isReadyForOperation = requiredItems.every((c) => c.done);

  let derivedStatus;
  if (!hasName || !hasCode) {
    derivedStatus = 'DRAFT';
  } else if (isReadyForOperation && hasStudent) {
    derivedStatus = 'ACTIVE';
  } else if (isReadyForOperation) {
    derivedStatus = 'READY';
  } else {
    derivedStatus = 'SETUP';
  }

  // Fetch user details for admin members
  const adminDetails = [];
  for (const m of adminMembers) {
    try {
      const u = await svc.entities.User.get(m.user_id);
      adminDetails.push({
        membership_id: m.id,
        user_id: m.user_id,
        email: u.email,
        full_name: u.full_name || '',
        role: m.role,
        status: m.status,
      });
    } catch (e) {
      adminDetails.push({
        membership_id: m.id,
        user_id: m.user_id,
        email: '(unknown)',
        full_name: '',
        role: m.role,
        status: m.status,
      });
    }
  }

  return {
    academy,
    checklist,
    readiness: {
      brandingReady: hasBranding,
      adminReady: hasAdmin,
      gameReady: hasGame006Enabled,
      contentReady: hasGlobalQuestions,
      studentReady: hasStudent,
      classReady: hasClass,
      isReadyForOperation,
    },
    derivedStatus,
    completionCount: completedAll.length,
    totalCount: checklist.length,
    requiredCompletion: completedRequired.length,
    requiredTotal: requiredItems.length,
    admins: adminDetails,
    classCount: (classes || []).length,
    studentCount: (students || []).length,
    gameConfigCount: (gameConfigs || []).length,
    game006Enabled: hasGame006Enabled,
    globalQuestionCount: (globalGame006Questions || []).length,
    gameCatalogCount: (gameCatalog || []).length,
  };
}