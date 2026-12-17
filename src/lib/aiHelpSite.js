/**
 * aiHelpSite.js — 플레이온(younggo-academy) 💬 AI 안내 도우미 지식 (2026-12-17 v3)
 *
 * 엔진은 `aiHelpWidget.js`(4개 사이트 공용 v3). 여기에는 이 사이트의 링크·사실(FACT SHEET)·
 * 질문 칩·내장 매뉴얼(intents)만 둔다.
 *
 * 원칙
 *  · 사이트는 HashRouter 라서 내부 화면은 `#/academy/dashboard` 처럼 # 뒤 경로로 보낸다.
 *  · FACTS 는 실제 소스(App.jsx 라우트 · AcademySidebar · StudentSidebar · HQSidebar ·
 *    AcademyQuestionUpload · AcademyTheme · koreanWebzine · koreanBank)에서 확인한 것만 적는다.
 *    (없는 메뉴·가격·날짜를 적으면 AI 가 그것을 사실처럼 말하게 된다.)
 *  · 요금은 화면에 고정 금액이 없으므로 숫자를 적지 않는다(도입 상담으로 보낸다).
 *  · 원장·학생 화면은 로그인해야 열리므로, 로그인 전 방문자에게는 공개 화면부터 안내한다.
 */
export const AI_HELP_SITE = {
  apiSite: 'playon',
  url: 'https://henry88587113-tech.github.io/younggo-academy/',
  hashRoutes: true,
  name: { ko: '플레이온', en: 'PLAYON' },
  links: {
    /* ── 공개(로그인 없이) ── */
    home: { ko: '플레이온 홈', en: 'PLAYON home', href: '#/' },
    intro: { ko: '플레이온 소개', en: 'Introduction', href: '#/intro' },
    features: { ko: '기능 보기', en: 'Features', href: '#/features' },
    demo: { ko: '체험 화면', en: 'Demo screens', href: '#/demo' },
    tutorIntro: { ko: 'AI 아바타 튜터 소개', en: 'AI avatar tutor', href: '#/intro/tutor' },
    contact: { ko: '도입 문의 (1분)', en: 'Partnership inquiry', href: '#/contact' },
    escapeDemo: { ko: '미로 방탈출 체험', en: 'Escape room demo', href: '#/escape' },
    honeycombDemo: { ko: '벌집 알파벳 대결 체험', en: 'Honeycomb alphabet demo', href: '#/honeycomb' },
    readingDemo: { ko: '읽기 쉐도잉 체험', en: 'Reading shadowing demo', href: '#/reading' },
    quizQr: { ko: 'QR 퀴즈', en: 'QR quiz', href: '#/quiz-qr' },
    parentAbsence: { ko: '학부모 결석 응답', en: 'Parent absence reply', href: '#/p/absence' },
    sales: {
      ko: '통합 영업센터(파트너)',
      en: 'Partner sales center',
      href: 'https://henry88587113-tech.github.io/younggo-academy/sales/',
    },
    academyGuide: {
      ko: '원장님 운영 가이드',
      en: 'Owner operations guide',
      href: 'https://henry88587113-tech.github.io/younggo-academy/webzine/academy/',
    },
    studentGuide: {
      ko: '학생 완벽 가이드',
      en: 'Student guide',
      href: 'https://henry88587113-tech.github.io/younggo-academy/webzine/student/',
    },

    /* ── 원장(가맹점) 화면 ── */
    academyDashboard: { ko: '원장 Dashboard', en: 'Academy dashboard', href: '#/academy/dashboard' },
    academyStudents: { ko: '학생관리', en: 'Students', href: '#/academy/students' },
    academyTeachers: { ko: '강사관리', en: 'Teachers', href: '#/academy/teachers' },
    academyClasses: { ko: '반관리', en: 'Classes', href: '#/academy/classes' },
    academyAssignments: { ko: '숙제관리', en: 'Assignments', href: '#/academy/assignments' },
    academyHomework: { ko: '게임 숙제 현황', en: 'Homework status', href: '#/academy/homework' },
    academyGrowth: { ko: '성장 그래프', en: 'Growth graph', href: '#/academy/growth' },
    academyWorksheet: { ko: '시험지·QR 생성기', en: 'Worksheet & QR maker', href: '#/academy/worksheet' },
    academyAttendance: { ko: '출석관리', en: 'Attendance', href: '#/academy/attendance' },
    academyGames: { ko: '게임관리', en: 'Game manager', href: '#/academy/games' },
    academyAiTutor: { ko: 'AI 튜터', en: 'AI tutor', href: '#/academy/ai-tutor' },
    academyWebsite: { ko: '홈페이지 관리', en: 'Academy website', href: '#/academy/website' },
    academyAnalytics: { ko: '학습통계', en: 'Learning analytics', href: '#/academy/analytics' },
    academyRanking: { ko: '랭킹', en: 'Ranking', href: '#/academy/ranking' },
    academyCsv: { ko: 'CSV 업로드', en: 'CSV import', href: '#/academy/csv-import' },
    academyQuestionUpload: { ko: '문제 업로드', en: 'Question upload', href: '#/academy/question-upload' },
    academyWrongNotebook: { ko: '학생 오답노트', en: 'Wrong-answer notebook', href: '#/academy/wrong-notebook' },
    academyKorean: { ko: '한국어 6단계', en: 'Korean 6 stages', href: '#/academy/korean' },
    academyBattle: { ko: '수업 대결방', en: 'Class battle room', href: '#/academy/battle' },
    academyTheme: { ko: '게임 UI 테마', en: 'Game UI theme', href: '#/academy/theme' },
    academyTuition: { ko: '원생 수납관리', en: 'Tuition', href: '#/academy/tuition' },
    academyBilling: { ko: '구독 관리', en: 'Subscription', href: '#/academy/billing' },

    /* ── 학생 화면 ── */
    studentHome: { ko: '학생 홈', en: 'Student home', href: '#/student/home' },
    studentGames: { ko: '게임', en: 'Games', href: '#/student/games' },
    studentKorean: { ko: '한국어 6단계', en: 'Korean 6 stages', href: '#/student/korean' },
    studentKoreanGames: { ko: '한국어 게임', en: 'Korean games', href: '#/student/korean-games' },
    studentEscape: { ko: '미로 방탈출', en: 'Escape room', href: '#/student/escape' },
    studentHoneycomb: { ko: '벌집 알파벳 대결', en: 'Honeycomb battle', href: '#/student/honeycomb' },
    studentReading: { ko: '읽기 쉐도잉', en: 'Reading shadowing', href: '#/student/reading' },
    studentTutor: { ko: 'AI 아바타 튜터', en: 'AI avatar tutor', href: '#/student/tutor' },
    studentHistory: { ko: '학습 이력', en: 'Learning history', href: '#/student/history' },
    studentRanking: { ko: '랭킹', en: 'Ranking', href: '#/student/ranking' },
    wrongNotebook: { ko: '오답노트', en: 'Wrong-answer notebook', href: '#/wrong-notebook' },

    /* ── 코리언클릭(한국어 트랙) 공개 화면 ── */
    koreanCourse: { ko: '한국어 과정(웹진)', en: 'Korean course', href: '#/a/koreanclick/korean' },
    koreanGames: { ko: '한국어 게임 3종', en: 'Korean games', href: '#/a/koreanclick/korean-games' },
    koreanRecruit: { ko: '2027년 모집공고', en: '2027 recruitment', href: '#/a/koreanclick/recruit' },

    /* ── 본사(HQ) ── */
    hqDashboard: { ko: '본사 Dashboard', en: 'HQ dashboard', href: '#/hq/dashboard' },
    hqInquiries: { ko: '가맹신청 관리', en: 'Partnership inquiries', href: '#/hq/franchise-inquiries' },
    hqAcademies: { ko: '학원관리', en: 'Academy list', href: '#/hq/academies' },
    hqStudents: { ko: '본사 학생관리', en: 'HQ students', href: '#/hq/students' },
    hqQuestions: { ko: '본사 문제관리', en: 'HQ questions', href: '#/hq/questions' },
    hqGames: { ko: '본사 게임관리', en: 'HQ games', href: '#/hq/games' },
    hqKorean: { ko: '한국어 직영', en: 'Korean direct academy', href: '#/hq/korean' },
    hqAnalytics: { ko: '본사 통계', en: 'HQ analytics', href: '#/hq/analytics' },
    hqAiTutor: { ko: '본사 AI 튜터', en: 'HQ AI tutor', href: '#/hq/ai-tutor' },
    hqLogs: { ko: '본사 로그', en: 'HQ logs', href: '#/hq/logs' },
  },
  facts: [
    '- 플레이온(PLAYON)은 학원 운영을 화면 하나로 끝내는 학원 플랫폼이다. 주소는 henry88587113-tech.github.io/younggo-academy 이다.',
    '- 세 계층으로 나뉜다: 본사(플레이온 HQ) · 가맹점 원장·강사 화면(#/academy/…) · 학생 화면(#/student/…). 학원 홈페이지는 #/a/학원코드 로 열린다.',
    '- 로그인 없이 볼 수 있는 공개 화면: 플레이온 홈(#/), 소개(#/intro), 기능(#/features), 체험 화면(#/demo), AI 아바타 튜터 소개(#/intro/tutor), 도입 문의(#/contact), 미로 방탈출 체험(#/escape), 벌집 알파벳 대결(#/honeycomb), 읽기 쉐도잉(#/reading).',
    '- 원장 화면 왼쪽 메뉴: Dashboard · 학원정보 · 학생관리 · 강사관리 · 반관리 · 숙제관리 · 게임 숙제 현황 · 성장 그래프 · 시험지·QR 생성기 · 출석관리 · 게임관리 · AI 튜터 · 홈페이지 관리 · 학습통계 · 랭킹 · CSV 업로드 · 문제 업로드 · 학생 오답노트 · (한국어 트랙이면) 한국어 6단계 · 수업 대결방 · 게임 UI 테마 · 원생 수납관리 · 구독 관리. 맨 아래 연동에 배틀링고 대회가 있다.',
    '- 강사 계정은 메뉴가 줄어 있다: 숙제관리 · 출석관리 · 문제 업로드 · 학생 오답노트 네 가지를 쓴다.',
    '- 학생 화면 메뉴: 홈 · (한국어 트랙이면) 한국어 6단계 · 게임(또는 한국어 게임) · 오답노트 · 읽기 쉐도잉 · 벌집 알파벳 대결 · 미로 방탈출 · AI 아바타 튜터 · 학습 이력 · 랭킹. 맨 아래 배틀링고 대회.',
    '- 본사 화면 메뉴: Dashboard · 가맹신청 관리 · 학원관리 · 학생관리 · 문제관리 · 게임관리 · 게임 UI 테마 · AI 튜터 · 한국어 직영 · 통계 · CSV 업로드 · 플랜 관리 · 로그 · 결제 테스트실(비공개). 사이드바에서 코리언클릭 원장 화면(#/academy/korean)으로 바로 건너갈 수 있다.',
    '- 문제 올리기(원장·강사): 원장 화면의 [문제 업로드](#/academy/question-upload)에서 ① 엑셀·CSV 파일, ② 붙여넣기, ③ 직접 입력 중 아무 방법으로나 문제를 넣고, 게임·방탈출에 출제한다. 저장 전에 자동 검사가 돈다.',
    '- 그림책·교재 사진도 문제가 된다: 같은 문제 업로드 화면의 [그림책·교재] 탭에서 교재·그림책 사진이나 PDF(1~3쪽)를 올리고, 문제 유형 5종 중 고르면 AI가 그림+문제 초안을 만든다. 선생님이 그림·문제·보기를 고친 뒤 저장하면 그림 보고 단어 고르기·카드 뒤집기·방탈출 등에 그림과 함께 출제된다.',
    '- CSV 업로드(#/academy/csv-import)는 학생 명단을 한꺼번에 넣는 화면이다. 문제 파일은 [문제 업로드]에서 올린다.',
    '- 게임은 18종·1,652문항이다(GAME-001 영어 단어 타이핑 … GAME-018 단어 빠르게 맞추기). 원장 화면 [게임관리]에서 학원에 켤 게임을 고르고 학생 화면 그대로 미리 플레이할 수 있다.',
    '- 게임 UI 테마는 [게임 UI 테마]에서 A 클린 화이트(기본) · B 전자칠판 고가독성 · C 프리미엄 네이비 중 하나를 고른다. 학원 하나에 하나이고, 저장하면 학생 화면에 새로고침 없이 바로 적용된다.',
    '- 오답노트: 학생이 게임에서 틀린 문제가 자동으로 쌓인다. 학생은 [오답노트](#/wrong-notebook), 원장·강사는 [학생 오답노트](#/academy/wrong-notebook)에서 학원 전체를 본다.',
    '- 한국어 트랙(코리언클릭 국제교육원): 원장 화면 [한국어 6단계](#/academy/korean)에서 학생별 카드 통과·게임 점수·이번 주 학습·학생증 발급까지 한 표로 본다. 학생은 [한국어 6단계](#/student/korean)에서 웹진 교재를 읽고 이해 확인 3문제를 푼다.',
    '- 한국어 게임은 3종·597문항이다: KG-001 한국어 4지선다(525) · KG-002 한국어 단어 타이핑(30) · KG-003 한국어 문장 어순(42). 영어 문항은 한국어 트랙에 섞이지 않는다.',
    '- 코리언클릭 2027년 1년 과정 모집: 2026년 12월 17일 ~ 2027년 1월 2일, 초급반(1타임 20:00~21:00) 20명 · 중급반(2타임 21:00~22:00) 20명. 모집공고·레벨테스트·신청서는 [#/a/koreanclick/recruit](#/a/koreanclick/recruit) 한 페이지에서 이어진다.',
    '- 신청서에는 이름·국적·성별·전화·WhatsApp·이메일·레벨테스트 점수가 들어가고, 제출하면 신청번호(KC27-…)가 나온다. 접수된 신청서는 원장 화면 [한국어 6단계]의 [2027 모집 신청자] 표에서 보고 상태(접수·승인·대기)를 바꾸거나 CSV로 내려받는다.',
    '- 신청 완료 화면에서 [1] 앱 설치와 [2] 30초 자기소개(Before) 영상으로 이어진다.',
    '- 30초 말하기 영상: 학생이 Before/After 영상을 올리면 학원 구글 드라이브 폴더에 쌓인다. 원장 화면 [한국어 6단계]의 [30초 말하기 영상 · 드라이브 연결]에서 Apps Script 웹앱 주소와 폴더 ID를 한 번 넣으면 연결된다(연동 전에는 이 기기 미리보기). 영상 원본은 Firestore에 저장하지 않고 목록 정보만 남긴다.',
    '- 학생증·수료증: 학생이 발급받으면 번호(예: KCC-2026-XXXXX)와 바코드·QR이 붙고, 원장 화면 표의 [학생증·수료증] 칸에서 번호를 누르면 진위확인 화면(#/verify/korean/번호)이 열린다.',
    '- 숙제 확인: 원장 화면 [한국어 6단계]와 [게임 숙제 현황]에서 학생별 웹진 예습(이해 확인 3문제) · 맞춤 숙제 · 주 3회/60분 학습 완료 여부를 보고, 미완료 학생만 추려 안내 문구를 복사하거나 메일로 보낼 수 있다.',
    '- 수업 대결방(2026-12-17 추가): 원장·강사가 [수업 대결방]에서 오늘 수업한 단원(한국어) 또는 레벨(영어)을 고르고 [이 단원으로 수업 대결방 열기]를 한 번 누르면, ① 학생 입장 링크+QR ② Zoom 화면 공유용 16:9 실시간 중계화면 링크가 함께 뜬다. 학생이 링크로 들어와 풀면 중계화면의 순위표·진행도 바·현재 문제가 실시간으로 움직이고, 끝나면 1~3등 팡파레가 울린다. 방·학생·문제는 학원별로 격리되어 다른 학원 방은 원장 화면 목록에도 중계에도 뜨지 않는다(본사 화면 제외).',
    '- 출석: [출석관리]에서 오늘 출석·결석·공결을 보고, 결석 학생에게 [보강] 게임 미션을 발급한다. 학부모에게 [1초 응답 링크]를 보내면 학부모가 아픔/병원·가족 일정·기타 버튼 하나로 사유를 남긴다(로그인 없이 #/p/absence).',
    '- 수납: [원생 수납관리]에서 월별 청구·납부·미납을 보고 형제 할인·중도 등록 일할 계산을 한다. 구독·결제수단은 [구독 관리]에서 본다.',
    '- AI 아바타 튜터: 학생 화면 [AI 아바타 튜터]에서 영어·한국어로 말하며 발음과 문장을 고쳐 준다. 학원에서 켠 경우 학생 1명 하루 30회까지 쓸 수 있고, 원장 화면 [AI 튜터]에서 켜고 끈다.',
    '- 학원 홈페이지: [홈페이지 관리]에서 템플릿·로고·대표색·학원 소개를 고치면 #/a/학원코드 공개 홈페이지에 바로 반영된다. 개인 도메인은 CNAME 안내를 따른다.',
    '- 시험지·QR 생성기: [시험지·QR 생성기]에서 종이 시험지를 만들고 QR로 학생 태블릿 문제 풀이에 연결한다.',
    '- 학원 이름·코드·로고·테마는 [학원정보]에서 바꾼다. 학원 코드는 학생 초대 링크(#/a/학원코드, #/student/…)에 쓰인다.',
    '- 앱 설치: 원장·학생 화면 위쪽의 [앱 설치] 버튼으로 플레이온을 폰 홈 화면에 설치한다(안드로이드 크롬·아이폰 사파리). 알림을 허용하면 결석·숙제 알림이 온다.',
    '- 계정은 원장(ACADEMY_OWNER)·강사(TEACHER)·학생(STUDENT)으로 나뉘고, 학원에서 받은 초대 링크나 메일로 들어온다. 본사는 등록된 본사 계정 또는 본사 PIN으로 들어간다.',
    '- 요금은 학원 규모(학생 수)에 따라 달라서 화면에 고정 금액이 없다. 도입 문의로 남기면 담당자가 맞춤 견적을 준다.',
    '- 학원 가맹·도입은 [도입 문의](#/contact)에서 학원 이름과 연락처만 남기면 된다. 영업·파트너로 참여하려면 통합 영업센터에서 신청하고 사원 코드를 받는다.',
    '- 공개 대회는 이 사이트에 없다. 여러 학원이 겨루는 공식 대회는 자매 사이트 배틀링고(battlelingo.com)에서 열리고, 학원 메뉴의 [배틀링고 대회]로 연결된다.',
    '- 사이트 오류·불편은 화면 오른쪽 아래 🐛 버그 신고 버튼으로 알리면 지금 화면 주소와 함께 개발팀에 전달된다.',
    '- 원장님용 자세한 사용법은 [원장님 운영 가이드], 학생용은 [학생 완벽 가이드]에 그림과 함께 정리돼 있다.',
  ].join('\n'),
  introLinks: ['intro', 'academyGuide'],
  guideLinks: ['academyGuide', 'academyQuestionUpload', 'academyKorean', 'contact'],
  fallbackLinks: ['academyGuide', 'contact', 'features'],
  unknown: {
    ko: '그 부분은 제가 화면 기준으로 딱 잘라 말하기 어려워요. 대신 원장님들이 가장 많이 찾는 곳을 아래에 바로 걸어 뒀어요 — 어느 쪽이 궁금하세요?',
    en: "I can't pin that down from the screen, but these are the places owners look for most — which one do you need?",
  },
  chips: [
    { ko: '교재·문제 어떻게 올려요?', en: 'How do I upload textbooks or questions?' },
    { ko: '숙제 완료·미완료 어디서 봐요?', en: 'Where do I check homework status?' },
    { ko: '수업 대결방 어떻게 열어요?', en: 'How do I open a class battle room?' },
    { ko: '도입 비용이 궁금해요', en: 'How much does it cost?' },
  ],
  intents: [
    {
      id: 'upload',
      strong: [
        '교재 업로드', '문제 업로드', '업로드', '올리는', '올리려', '올려', '등록하려', '문제 넣', '교재 올',
        '그림책', '교재 사진', '사진 찍', '엑셀', 'csv',
      ],
      keywords: {
        ko: ['교재', '문제', '올리', '넣', '등록', '업로드', '엑셀', 'csv', '그림책', '사진', 'pdf', '파일'],
        en: ['upload', 'add questions', 'textbook', 'csv', 'excel', 'pdf', 'photo', 'picture book', 'image'],
      },
      answer: {
        ko: '교재·문제는 원장 화면의 [문제 업로드]에서 올려요. ① 엑셀·CSV 파일 ② 붙여넣기 ③ 직접 입력 중 하나로 넣거나, [그림책·교재] 탭에서 교재 사진·PDF를 올리면 AI가 그림+문제 초안을 만들어요. 저장하면 게임·방탈출에 바로 출제되고, 학생 명단은 [CSV 업로드]로 따로 넣습니다 — 어떤 교재를 올리실 건가요?',
        en: 'Open Question upload in the owner screen: CSV/Excel, pasted text or typing, or the Picture book tab where photos/PDF of a textbook become picture questions with AI drafts. Students are imported separately under CSV import. Which one are you adding?',
      },
      links: ['academyQuestionUpload', 'academyCsv', 'academyGames'],
      followups: {
        ko: ['그림책 문제는 어떻게 만들어요?', '올린 문제가 게임에 안 보여요'],
        en: ['How do picture questions work?', 'My questions do not show up'],
      },
    },
    {
      id: 'homework',
      strong: ['숙제 완료', '숙제 미완료', '숙제 확인', '미완료', '안 한 학생'],
      keywords: {
        ko: ['숙제', '과제', '완료', '미완료', '안 한', '이력', '예습', '주 3회', '60분'],
        en: ['homework', 'assignment', 'completed', 'incomplete', 'missing', 'history'],
      },
      answer: {
        ko: '[한국어 6단계] 원장 화면의 숙제 현황에서 학생별 웹진 예습(3문제) · 맞춤 숙제 · 주 3회/60분이 완료/미완료로 나뉘어 보여요. 미완료 학생만 추리면 안내 문구를 복사하거나 메일로 바로 보낼 수 있고, 영어 가맹점은 [게임 숙제 현황]에서 같은 방식으로 봅니다 — 어느 학생부터 확인하시겠어요?',
        en: 'Korean 6 stages shows each student as done or not for webzine prep (3 questions), personal homework and the 3-days/60-minutes goal. Filter to incomplete students, then copy the message or email it. English academies use Homework status. Which student first?',
      },
      links: ['academyKorean', 'academyHomework', 'academyAttendance'],
      followups: {
        ko: ['미완료 학생에게 메일 보내려면?', '주 3회/60분은 어떻게 세나요?'],
        en: ['How do I email the incomplete students?', 'How is 3 days / 60 minutes counted?'],
      },
    },
    {
      id: 'battle',
      strong: ['수업 대결', '대결방', '중계화면', '중계 화면', '16:9', '실시간 순위'],
      keywords: {
        ko: ['대결', '방 열', '방 만들', '중계', '순위', '실시간', '게임 같이', '수업 게임', '줌', 'zoom', 'qr'],
        en: ['battle', 'room', 'broadcast', 'live', 'leaderboard', 'zoom', 'qr', 'play together'],
      },
      answer: {
        ko: '[수업 대결방]에서 오늘 수업한 단원(한국어)이나 레벨(영어)을 고르고 [이 단원으로 수업 대결방 열기]를 한 번 누르면 끝이에요. 학생 입장 링크+QR과 Zoom 공유용 16:9 실시간 중계화면 링크가 함께 뜨고, 시작을 누르면 순위표·진행도가 실시간으로 움직입니다. 방과 학생은 학원별로 격리돼 다른 학원에는 보이지 않아요 — 오늘 몇 시 수업에 쓰실 건가요?',
        en: 'In Class battle room pick the unit (Korean) or level (English) and press “open a class battle with this unit”: you get a join link with QR and a 16:9 live stage link for Zoom. Start it and the leaderboard moves in real time. Rooms are isolated per academy. What time is the class?',
      },
      links: ['academyBattle', 'academyKorean', 'academyGames'],
      followups: {
        ko: ['학생은 어떻게 들어와요?', '중계화면은 어떻게 공유해요?'],
        en: ['How do students join?', 'How do I share the stage?'],
      },
    },
    {
      id: 'korean',
      strong: ['한국어 6단계', '한국어 과정', '코리언클릭', '한국어 수업'],
      keywords: {
        ko: ['한국어', '코리언클릭', '웹진', '단계', '초급', '중급', '외국인'],
        en: ['korean', 'koreanclick', 'webzine', 'beginner', 'intermediate'],
      },
      answer: {
        ko: '한국어 트랙은 [한국어 6단계]예요. 학생은 웹진 교재를 읽고 이해 확인 3문제를 통과하면 예습 완료가 찍히고, 원장 화면에서는 학생별 진행·이번 주 학습·학생증 발급을 한 표로 봅니다. 공개 과정 소개는 [#/a/koreanclick/korean]에서 볼 수 있어요 — 학생에게 보낼 링크가 필요하신가요?',
        en: 'The Korean track is Korean 6 stages: students read the webzine unit and pass three comprehension questions, and the owner table shows progress, weekly study and documents. The public course page is /a/koreanclick/korean. Need the link to send students?',
      },
      links: ['academyKorean', 'koreanCourse', 'studentKorean'],
      followups: {
        ko: ['2027 모집공고 보여 주세요', '학생증은 어떻게 발급해요?'],
        en: ['Show the 2027 recruitment', 'How are student cards issued?'],
      },
    },
    {
      id: 'recruit',
      strong: ['2027', '모집공고', '모집 기간', '수강 신청서', '신청자'],
      keywords: {
        ko: ['모집', '공고', '신청서', '신청자', '원서', '접수', '레벨테스트', '레벨 테스트'],
        en: ['recruitment', 'apply', 'application', 'applicant', 'enrol', 'level test'],
      },
      answer: {
        ko: '2027년 1년 과정 모집은 [#/a/koreanclick/recruit]에서 해요. 모집 기간은 2026년 12월 17일 ~ 2027년 1월 2일이고, 초급반 20:00~21:00·중급반 21:00~22:00 각 20명입니다. 레벨테스트 뒤 신청서를 내면 신청번호가 나오고, 접수된 신청서는 원장 화면 [한국어 6단계]의 [2027 모집 신청자] 표에서 확인합니다 — 링크를 어디에 붙이실 건가요?',
        en: 'The 2027 one-year course runs its recruitment at /a/koreanclick/recruit, 17 Dec 2026 – 2 Jan 2027, 20 seats each for the beginner (20:00–21:00) and intermediate (21:00–22:00) classes. Applicants take the level test, submit the form and get an application number; the owner table lists them. Where will you post the link?',
      },
      links: ['koreanRecruit', 'academyKorean', 'studentGuide'],
      followups: {
        ko: ['신청서를 원장이 어떻게 확인해요?', '앱 설치도 안내해야 하나요?'],
        en: ['How does the owner see applications?', 'Should they install the app?'],
      },
    },
    {
      id: 'theme',
      strong: ['테마', 'A/B/C', '전자칠판', '네이비'],
      keywords: {
        ko: ['테마', '디자인', '색', '칠판', '글씨 크게', '화면'],
        en: ['theme', 'design', 'color', 'board', 'readability'],
      },
      answer: {
        ko: '[게임 UI 테마]에서 A 클린 화이트(기본) · B 전자칠판 고가독성(교실 큰 화면) · C 프리미엄 네이비(상담·제안용) 중 하나를 고르면 돼요. 학원 하나에 하나이고, 저장하면 학생 화면에 새로고침 없이 바로 적용됩니다 — 어느 반 교실에 맞추실 건가요?',
        en: 'Under Game UI theme choose A clean white (default), B high-contrast board for classroom screens, or C premium navy for consultations. One theme per academy and it applies to students instantly. Which room are you tuning it for?',
      },
      links: ['academyTheme', 'academyGames'],
      followups: {
        ko: ['게임은 몇 종류예요?', '학생 화면에서 바로 보이나요?'],
        en: ['How many games are there?', 'Do students see it right away?'],
      },
    },
    {
      id: 'games',
      strong: ['게임', '18종', '미로 방탈출', '벌집'],
      keywords: {
        ko: ['게임', '18종', '문항', '방탈출', '벌집', '쉐도잉', '오답노트'],
        en: ['game', 'games', 'escape', 'honeycomb', 'shadowing', 'notebook'],
      },
      answer: {
        ko: '게임은 18종·1,652문항이고 원장 화면 [게임관리]에서 학원에 켤 게임을 고른 뒤 학생 화면 그대로 미리 플레이할 수 있어요. 틀린 문제는 [오답노트]에 자동으로 쌓이고, 미로 방탈출·벌집 알파벳·읽기 쉐도잉은 공개 체험(#/escape, #/honeycomb, #/reading)으로도 볼 수 있습니다 — 어떤 게임부터 보시겠어요?',
        en: 'There are 18 games with 1,652 questions; Game manager lets you enable them and preview as a student. Wrong answers collect in the notebook, and the escape room, honeycomb battle and reading shadowing have public demos. Which game first?',
      },
      links: ['academyGames', 'academyWrongNotebook', 'escapeDemo'],
      followups: {
        ko: ['오답노트는 원장이 어디서 봐요?', '한국어 게임도 있나요?'],
        en: ['Where does the owner see the notebook?', 'Are there Korean games?'],
      },
    },
    {
      id: 'wrongnotebook',
      strong: ['오답노트', '틀린 문제'],
      keywords: {
        ko: ['오답', '틀린', '복습', '다시 풀'],
        en: ['wrong answer', 'mistake', 'review'],
      },
      answer: {
        ko: '틀린 문제는 학생 게임이 끝날 때 [오답노트]에 자동으로 쌓여요. 학생은 학생 화면의 [오답노트]에서 다시 풀고, 원장·강사는 [학생 오답노트]에서 학원 전체 학생의 오답을 한 번에 봅니다 — 어느 반을 먼저 보시겠어요?',
        en: 'Wrong answers collect automatically in the notebook. Students re-solve them in their own notebook, and owners/teachers see the whole academy under Student wrong answers. Which class first?',
      },
      links: ['academyWrongNotebook', 'wrongNotebook', 'academyGames'],
      followups: {
        ko: ['숙제 현황도 볼 수 있어요?', '게임은 몇 종류예요?'],
        en: ['Can I also see homework status?', 'How many games are there?'],
      },
    },
    {
      id: 'cards',
      strong: ['학생증', '수료증', '바코드', '진위'],
      keywords: {
        ko: ['학생증', '수료증', '발급', '바코드', '진위', 'qr'],
        en: ['student card', 'certificate', 'barcode', 'verify', 'issue'],
      },
      answer: {
        ko: '학생이 학생증·수료증을 발급받으면 번호(예: KCC-2026-XXXXX)와 바코드·QR이 붙어요. 원장 화면 [한국어 6단계] 표의 [학생증·수료증] 칸에서 번호를 누르면 진위확인 화면이 열려서, 제출받은 종이가 진짜인지 바로 확인할 수 있습니다 — 발급 조건을 안내해 드릴까요?',
        en: 'When a student issues a student card or certificate it gets a number with barcode and QR; tap the number in the Korean 6 stages table to open the verification page. Want the issuing rules?',
      },
      links: ['academyKorean', 'koreanCourse'],
      followups: {
        ko: ['30초 영상은 어디에 저장돼요?', '한국어 수업은 어떻게 진행돼요?'],
        en: ['Where are the 30-second videos stored?', 'How does the Korean class run?'],
      },
    },
    {
      id: 'video',
      strong: ['30초 영상', '자기소개 영상', '드라이브'],
      keywords: {
        ko: ['영상', '드라이브', 'before', 'after', '자기소개', '촬영'],
        en: ['video', 'drive', 'before', 'after', 'introduction', 'record'],
      },
      answer: {
        ko: '30초 자기소개(Before)·수업 후(After) 영상은 학생이 올리면 학원 구글 드라이브 폴더에 쌓여요. 원장 화면 [한국어 6단계]의 [30초 말하기 영상 · 드라이브 연결]에서 Apps Script 웹앱 주소와 폴더 ID를 한 번 넣으면 연결되고, 영상 원본은 Firestore에 저장하지 않습니다 — 연결이 이미 되어 있나요?',
        en: 'Before/after 30-second videos land in the academy Google Drive folder. Connect it once under the Korean 6 stages screen with an Apps Script URL and folder ID; originals are not stored in Firestore. Is it already connected?',
      },
      links: ['academyKorean', 'studentGuide'],
      followups: {
        ko: ['모집공고에 영상 안내도 넣어요?', '학생은 어디서 촬영해요?'],
        en: ['Does the recruitment page mention the video?', 'Where do students record?'],
      },
    },
    {
      id: 'attendance',
      strong: ['출석', '출결', '결석', '보강'],
      keywords: {
        ko: ['출석', '출결', '결석', '결석생', '공결', '보강', '학부모', '알림'],
        en: ['attendance', 'absent', 'makeup', 'parent', 'notice'],
      },
      answer: {
        ko: '[출석관리]에서 오늘 출석·결석·공결을 보고, 결석 학생에게 [보강] 게임 미션을 바로 보낼 수 있어요. 학부모에게 [1초 응답 링크]를 보내면 로그인 없이 아픔/병원·가족 일정·기타 버튼 하나로 사유를 남깁니다 — 오늘 결석생부터 확인하시겠어요?',
        en: 'Attendance shows today’s present/absent/excused and lets you issue a makeup game mission. Send parents the one-tap reply link and they answer without signing in. Check today’s absences first?',
      },
      links: ['academyAttendance', 'parentAbsence', 'academyHomework'],
      followups: {
        ko: ['보강 미션은 어떻게 보내요?', '학부모 알림은 어떻게 가요?'],
        en: ['How do makeup missions work?', 'How do parents get notified?'],
      },
    },
    {
      id: 'tuition',
      strong: ['수납', '수강료', '미납', '구독'],
      keywords: {
        ko: ['수납', '수강료', '미납', '납부', '결제', '구독', '요금제'],
        en: ['tuition', 'payment', 'unpaid', 'subscription', 'billing'],
      },
      answer: {
        ko: '학생 수납은 [원생 수납관리]에서 월별 청구·납부·미납을 보고, 형제 할인·중도 등록 일할 계산·보강 계산을 처리해요. 플레이온 구독·결제수단은 [구독 관리]에서 확인합니다 — 이번 달 미납부터 보시겠어요?',
        en: 'Tuition handles monthly charges, payments and unpaid lists with sibling discounts and prorated joins; Subscription shows the PLAYON plan and payment method. Start with this month’s unpaid?',
      },
      links: ['academyTuition', 'academyBilling'],
      followups: {
        ko: ['도입 비용은 얼마예요?', '미납 안내 문자도 보낼 수 있어요?'],
        en: ['What does PLAYON cost?', 'Can I text unpaid parents?'],
      },
    },
    {
      id: 'aitutor',
      strong: ['AI 튜터', '아바타', 'AI 선생님'],
      keywords: {
        ko: ['ai', '아바타', '튜터', '회화', '발음', '말하기', '영어로 말'],
        en: ['ai', 'avatar', 'tutor', 'speaking', 'pronunciation', 'conversation'],
      },
      answer: {
        ko: 'AI 아바타 튜터는 학생 화면 [AI 아바타 튜터]에서 영어·한국어로 말하며 발음과 문장을 그 자리에서 고쳐 줘요. 학원에서 켜면 학생 1명 하루 30회까지 쓸 수 있고, 원장 화면 [AI 튜터]에서 켜고 끕니다. 공개 소개는 [AI 아바타 튜터 소개]에서 볼 수 있어요 — 우리 학원에도 켜 드릴까요?',
        en: 'The AI avatar tutor talks with students in English or Korean and corrects them on the spot, up to 30 times a day per student when enabled, under AI tutor in the owner screen. The public intro shows it live. Shall we enable it for your academy?',
      },
      links: ['tutorIntro', 'academyAiTutor', 'studentTutor'],
      followups: {
        ko: ['AI 튜터는 어떻게 켜요?', '수업 대결방도 있어요?'],
        en: ['How do I enable the AI tutor?', 'Is there a class battle too?'],
      },
    },
    {
      id: 'website',
      strong: ['홈페이지', '학원 사이트', '도메인', '로고'],
      keywords: {
        ko: ['홈페이지', '사이트', '도메인', '로고', '템플릿', '공개'],
        en: ['website', 'site', 'domain', 'logo', 'template'],
      },
      answer: {
        ko: '[홈페이지 관리]에서 템플릿·로고·대표색·학원 소개를 고치면 #/a/학원코드 공개 홈페이지에 바로 반영돼요. 개인 도메인을 쓰시려면 CNAME 안내를 따라 설정하면 됩니다 — 어떤 학원 사이트를 손보시겠어요?',
        en: 'Academy website edits the template, logo, color and intro, and the public page at /a/academy-code updates immediately; a personal domain follows the CNAME guide. Which academy site are we updating?',
      },
      links: ['academyWebsite', 'academyDashboard', 'features'],
      followups: {
        ko: ['도입 문의는 어디서 해요?', '학생 초대는 어떻게 해요?'],
        en: ['Where is the partnership inquiry?', 'How do I invite students?'],
      },
    },
    {
      id: 'account',
      strong: ['로그인', '회원가입', '계정', '비밀번호', '초대'],
      keywords: {
        ko: ['로그인', '가입', '계정', '비밀번호', '아이디', '초대', '본사'],
        en: ['login', 'log in', 'sign up', 'account', 'password', 'invite', 'hq'],
      },
      answer: {
        ko: '원장·강사·학생 계정은 학원에서 받은 초대 링크나 메일로 들어옵니다. 비밀번호를 잊으셨으면 로그인 화면의 비밀번호 찾기를 쓰시고, 본사 화면은 본사 계정 또는 본사 PIN으로 들어갑니다. 어떤 계정으로 들어오시려는데 막히셨나요?',
        en: 'Owner, teacher and student accounts come from the academy invitation link or email; use the reset link if you forgot the password, and the HQ screens take an HQ account or HQ PIN. Which account is stuck?',
      },
      links: ['academyDashboard', 'academyGuide'],
      followups: {
        ko: ['학생 초대 링크는 어디서 만들어요?', '본사 화면은 어디예요?'],
        en: ['Where do I create student invites?', 'Where are the HQ screens?'],
      },
    },
    {
      id: 'app',
      strong: ['앱 설치', '홈 화면', '푸시', '알림'],
      keywords: {
        ko: ['앱', '설치', '홈 화면', '푸시', '알림'],
        en: ['app', 'install', 'home screen', 'push', 'notification'],
      },
      answer: {
        ko: '원장·학생 화면 위쪽의 [앱 설치] 버튼을 누르면 플레이온이 폰 홈 화면에 설치돼요(안드로이드 크롬·아이폰 사파리). 설치하고 알림을 허용하면 결석·숙제 알림이 옵니다. 2027 신청 완료 화면에서도 [1] 앱 설치를 먼저 안내합니다 — 어떤 폰으로 설치하시나요?',
        en: 'Tap App install at the top of the owner or student screen to add PLAYON to the phone home screen (Chrome on Android, Safari on iPhone); allow notifications for absence and homework alerts. The 2027 application confirmation also asks for step 1, app install. Which phone?',
      },
      links: ['studentGuide', 'koreanRecruit'],
      followups: {
        ko: ['2027 모집공고 보여 주세요', '알림이 안 와요'],
        en: ['Show the 2027 recruitment', 'Notifications do not arrive'],
      },
    },
    {
      id: 'hq',
      strong: ['본사', '가맹신청', '가맹 신청', '학원관리'],
      keywords: {
        ko: ['본사', '가맹', '학원 목록', '승인', '로그', '통계'],
        en: ['hq', 'headquarters', 'franchise', 'academy list', 'approve'],
      },
      answer: {
        ko: '본사 화면에서 [가맹신청 관리]로 들어온 신청을 1클릭 승인하면 학원·공개 사이트·원장 계정이 자동으로 만들어지고, [학원관리]·[본사 통계]·[로그]로 전체 가맹점을 봅니다. 코리언클릭 원장 화면으로는 사이드바의 [코리언클릭 원장 화면]으로 바로 건너갑니다 — 신청 승인부터 보시겠어요?',
        en: 'HQ approves an inquiry in one click, which creates the academy, its public site and owner account; Academy list, HQ analytics and logs cover every branch, and the sidebar jumps to the Korean owner screen. Start with approvals?',
      },
      links: ['hqInquiries', 'hqAcademies', 'hqDashboard'],
      followups: {
        ko: ['도입 문의는 어디서 들어와요?', '한국어 직영은 어디서 봐요?'],
        en: ['Where do inquiries come in?', 'Where is the Korean direct academy?'],
      },
    },
    {
      id: 'franchise',
      strong: ['가맹', '도입', '상담', '영업', '파트너'],
      keywords: {
        ko: ['가맹', '가맹점', '도입', '문의', '상담', '원장', '영업', '파트너'],
        en: ['franchise', 'partnership', 'inquiry', 'contact', 'owner', 'sales', 'partner'],
      },
      answer: {
        ko: '학원 가맹·도입은 [도입 문의]에서 학원 이름과 연락처만 남기면 담당자가 바로 연락드려요. 영업·파트너로 참여하시려면 [통합 영업센터]에서 신청하고 사원 코드를 받으면 전용 링크로 실적이 쌓입니다 — 어느 지역 학원이신가요?',
        en: 'Leave the academy name and contact in the partnership inquiry and we call you back; to sell as a partner, apply in the partner sales center for a staff code and referral links. Where is your academy?',
      },
      links: ['contact', 'sales', 'features'],
      followups: {
        ko: ['비용은 어떻게 되나요?', '체험 화면 먼저 볼 수 있어요?'],
        en: ['What does it cost?', 'Can I try the demo first?'],
      },
    },
    {
      id: 'cost',
      strong: ['비용', '요금', '가격', '얼마'],
      keywords: {
        ko: ['비용', '요금', '가격', '얼마', '월 사용', '구독료'],
        en: ['cost', 'price', 'fee', 'how much', 'monthly'],
      },
      answer: {
        ko: '요금은 학원 규모(학생 수)에 따라 달라서 화면에 정해진 금액이 없어요. [도입 문의]로 학원 이름과 학생 수를 남겨 주시면 담당자가 맞춤 견적으로 연락드립니다 — 대략 몇 명 규모인가요?',
        en: 'Pricing depends on academy size, so there is no fixed number on screen. Leave your academy name and student count in the partnership inquiry and you will get a tailored quote. Roughly how many students?',
      },
      links: ['contact', 'features'],
      followups: {
        ko: ['체험 화면 먼저 볼 수 있어요?', '어떤 기능이 들어 있나요?'],
        en: ['Can I try the demo first?', 'What is included?'],
      },
    },
    {
      id: 'demo',
      strong: ['체험', '데모', '구경', '모범'],
      keywords: {
        ko: ['체험', '데모', '구경', '미리', '에이스', '샘플'],
        en: ['demo', 'try', 'preview', 'sample'],
      },
      answer: {
        ko: '도입 전에 [체험 화면]에서 학생·원장 화면을 눌러 볼 수 있고, 로그인 없이 미로 방탈출·벌집 알파벳·읽기 쉐도잉도 체험할 수 있어요. 모범 가맹점(에이스 영어학원) 공개 사이트도 열어 볼 수 있습니다 — 원장 화면부터 보시겠어요?',
        en: 'Demo screens lets you click through student and owner screens, and the escape room, honeycomb battle and reading shadowing run without signing in. The model academy site is open too. Start with the owner screen?',
      },
      links: ['demo', 'intro', 'escapeDemo'],
      followups: {
        ko: ['도입 문의 남기고 싶어요', 'AI 아바타 튜터도 보여 주세요'],
        en: ['I want to leave an inquiry', 'Show me the AI avatar tutor'],
      },
    },
    {
      id: 'tournament',
      strong: ['대회', '배틀링고'],
      keywords: {
        ko: ['대회', '참가', '배틀', '토너먼트', '공개'],
        en: ['tournament', 'battle', 'compete', 'contest'],
      },
      answer: {
        ko: '플레이온의 학원 대항 공개 대회는 자매 사이트 [배틀링고 대회]에서 열리고, 원장·학생 화면 맨 아래 메뉴로 연결돼요. 같은 학원 학생들끼리 오늘 배운 단원으로 겨루는 것은 이 사이트의 [수업 대결방]으로 열면 됩니다 — 어느 쪽이 궁금하세요?',
        en: 'Open tournaments between academies run on BattleLingo (linked at the bottom of the owner and student menus). For a match inside one class, use Class battle room here. Which one?',
      },
      links: ['academyBattle', 'academyGames'],
      followups: {
        ko: ['수업 대결방 어떻게 열어요?', '게임은 몇 종류예요?'],
        en: ['How do I open a class battle?', 'How many games are there?'],
      },
    },
    {
      id: 'trouble',
      strong: ['오류', '버그', '먹통', '안 돼'],
      keywords: {
        ko: ['오류', '에러', '버그', '안 돼', '안돼', '멈춰', '로딩', '느려'],
        en: ['bug', 'error', 'not working', "doesn't work", 'stuck', 'slow'],
      },
      answer: {
        ko: '불편을 드려 죄송해요. 화면 오른쪽 아래 🐛 버튼을 누르면 지금 화면 주소와 함께 개발팀에 바로 전달돼요. 잠시 뒤 새로고침도 한 번 해 보시고, 어떤 화면에서 생긴 일인지 알려 주시면 제가 같이 짚어 볼게요.',
        en: 'Sorry about that. Tap 🐛 at the bottom right and your page address goes straight to the team. A refresh can help too — which screen was it?',
      },
      links: ['academyGuide', 'contact'],
      followups: {
        ko: ['원장님 운영 가이드 보여 주세요', '다시 해 봤는데 또 안 돼요'],
        en: ['Show the owner guide', 'I retried and it still fails'],
      },
    },
    {
      id: 'guide',
      strong: ['가이드', '사용법', '처음'],
      keywords: {
        ko: ['가이드', '사용법', '설명', '처음', '매뉴얼', '시작'],
        en: ['guide', 'how to use', 'manual', 'tutorial', 'start'],
      },
      answer: {
        ko: '[원장님 운영 가이드]에 도입 → 학생 초대 → 숙제·출석 → 게임 수업 순서가 그림으로 정리돼 있고, 학생용은 [학생 완벽 가이드]에 있어요. 처음이시면 이 순서대로 하루 20분이면 충분합니다 — 어느 단계부터 보시겠어요?',
        en: 'The owner operations guide walks through sign-up, inviting students, homework and attendance, then games; students have their own guide. About 20 minutes a day is enough at the start. Which step first?',
      },
      links: ['academyGuide', 'studentGuide', 'academyDashboard'],
      followups: {
        ko: ['학생 초대는 어떻게 해요?', '숙제는 어떻게 내요?'],
        en: ['How do I invite students?', 'How do I assign homework?'],
      },
    },
    {
      id: 'invite',
      strong: ['학생 초대', '초대 링크', '학생 등록'],
      keywords: {
        ko: ['초대', '등록', '명단', '추가', '학생 계정', '링크'],
        en: ['invite', 'add student', 'roster', 'link', 'enroll'],
      },
      answer: {
        ko: '학생은 [학생관리]에서 한 명씩 추가하거나 [CSV 업로드]로 명단을 한꺼번에 넣어요. 학생에게는 학원 초대 링크(학원 코드가 들어간 주소)를 보내면 되고, 한국어 과정은 #/a/학원코드/korean 링크를 그대로 보내면 됩니다 — 몇 명을 넣으실 건가요?',
        en: 'Add students one by one in Students, or import the whole roster with CSV import. Send them the academy invite link (it carries the academy code); for the Korean course use /a/academy-code/korean. How many students?',
      },
      links: ['academyStudents', 'academyCsv', 'studentHome'],
      followups: {
        ko: ['숙제는 어떻게 내요?', '앱 설치도 안내해야 하나요?'],
        en: ['How do I assign homework?', 'Should they install the app?'],
      },
    },
  ],
};

export default AI_HELP_SITE;
