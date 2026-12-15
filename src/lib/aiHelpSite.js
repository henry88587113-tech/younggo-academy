/**
 * aiHelpSite.js — 플레이온(younggo-academy) 💬 AI 안내 도우미 지식
 *
 * 엔진은 `aiHelpWidget.js`. 여기에는 이 사이트의 링크·사실·질문 칩·내장 FAQ 만 둔다.
 *  · 사이트는 HashRouter 라서 내부 화면은 `#/contact` 처럼 # 뒤 경로로 보낸다.
 *  · 요금 숫자는 이 파일에 적지 않는다(상담으로 보낸다). 학원 규모별 견적은 담당자 몫.
 */
export const AI_HELP_SITE = {
  apiSite: 'playon',
  name: { ko: '플레이온', en: 'PLAYON' },
  links: {
    contact: { ko: '도입 문의 (1분)', en: 'Partnership inquiry', href: '#/contact' },
    intro: { ko: '플레이온 소개·체험', en: 'Introduction & demo', href: '#/intro' },
    demo: { ko: '체험 화면', en: 'Demo screens', href: '#/demo' },
    introTutor: { ko: 'AI 아바타 튜터 소개', en: 'AI avatar tutor', href: '#/intro/tutor' },
    features: { ko: '기능 보기', en: 'Features', href: '#/features' },
    battlelingo: { ko: '배틀링고 대회', en: 'BattleLingo tournaments', href: 'https://battlelingo.com' },
    partnerApply: {
      ko: '통합 영업센터(파트너)',
      en: 'Partner sales center',
      href: 'https://henry88587113-tech.github.io/younggo-academy/sales/',
    },
    login: { ko: '로그인', en: 'Log in', href: '#/login' },
    register: { ko: '회원가입', en: 'Sign up', href: '#/register' },
    guide: {
      ko: '30초 사용 가이드',
      en: '30-second guide',
      href: 'https://henry88587113-tech.github.io/battlelingo-learn/guide/playon.html',
    },
  },
  facts: [
    '- 플레이온은 학원 운영을 화면 하나로 끝내는 올인원 플랫폼이다: 출결·수납·숙제·성적·게임·AI 튜터·학원 홈페이지.',
    '- 가맹·도입 신청은 1분이면 된다: 학원 이름과 연락처만 남기면 담당자가 바로 연락한다.',
    '- 학원 로고와 테마를 고르면 그 학원 전용 사이트와 앱이 열린다.',
    '- 학생 명단을 올리고 게임 숙제를 내면, 출결과 미완료가 자동으로 표시된다.',
    '- 본사 관제 화면에서 전 가맹점 현황을 한눈에 본다.',
    '- 원장 대시보드에는 이탈 위험 경보가 있다.',
    '- 18종 게임 1,652문항과 AI 아바타 튜터가 들어 있다.',
    '- AI 아바타 튜터는 학생과 영어·한국어로 대화하며 발음과 문장을 고쳐 준다.',
    '- 도입 전에 모범 가맹점(에이스 영어학원) 화면을 먼저 구경할 수 있다.',
    '- 계정은 원장·선생님·학생으로 나뉘고, 학원에서 받은 초대 링크나 메일로 들어온다.',
    '- 요금은 학원 규모(학생 수)에 따라 달라진다. 화면에 고정 금액이 없으면 상담에서 안내한다.',
    '- 플레이온은 학원 운영 플랫폼이라 개인이 참가하는 공개 대회 메뉴가 없다. 공개 대회는 자매 사이트 배틀링고(battlelingo.com)에서 열린다.',
  ].join('\n'),
  introLinks: ['intro'],
  fallbackLinks: ['guide', 'contact'],
  chips: [
    { ko: '가맹점/학원 도입 문의', en: 'Academy partnership inquiry' },
    { ko: '학생·원장님 체험', en: 'Try the demo' },
    { ko: '아바타 튜터', en: 'AI avatar tutor' },
    { ko: '비용이 궁금해요', en: 'How much does it cost?' },
  ],
  intents: [
    {
      id: 'franchise',
      strong: ['가맹', '도입', '상담'],
      keywords: {
        ko: ['가맹', '가맹점', '도입', '문의', '상담', '학원', '원장'],
        en: ['franchise', 'partnership', 'inquiry', 'contact', 'academy', 'owner'],
      },
      answer: {
        ko: '가맹·도입 문의는 [도입 문의]에서 학원 이름과 연락처만 남기면 담당자가 바로 연락드려요. 1분이면 끝납니다.',
        en: 'Use the partnership inquiry form — academy name and contact is enough, and someone will call you back.',
      },
      links: ['contact', 'intro', 'guide'],
      followups: {
        ko: ['학생·원장님 체험', '비용이 궁금해요', '아바타 튜터'],
        en: ['Try the demo', 'How much does it cost?'],
      },
    },
    {
      id: 'demo',
      strong: ['체험', '데모', '모범'],
      keywords: {
        ko: ['체험', '구경', '데모', '모범', '에이스', '미리'],
        en: ['demo', 'try', 'preview', 'sample', 'test drive'],
      },
      answer: {
        ko: '도입 전에 모범 가맹점(에이스 영어학원) 화면을 먼저 구경해 보세요. [플레이온 소개·체험]에서 학생·원장 화면을 그대로 눌러 볼 수 있습니다.',
        en: 'Before signing up, look around the model academy (Ace English). Introduction & demo lets you click through student and owner screens.',
      },
      links: ['intro', 'demo', 'guide'],
      followups: {
        ko: ['가맹점/학원 도입 문의', '아바타 튜터'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'tutor',
      strong: ['아바타', '튜터'],
      keywords: {
        ko: ['아바타', '튜터', 'ai', '회화', '발음', '대화'],
        en: ['avatar', 'tutor', 'ai', 'speaking', 'pronunciation'],
      },
      answer: {
        ko: '플레이온 AI 아바타 튜터는 학생과 영어·한국어로 대화하고 발음·문장을 고쳐 줍니다. [AI 아바타 튜터 소개]에서 실제 화면을 보실 수 있어요.',
        en: 'The AI avatar tutor talks with students in English or Korean and corrects pronunciation. See it under AI avatar tutor.',
      },
      links: ['introTutor', 'demo'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'cost',
      strong: ['비용', '요금', '가격'],
      keywords: {
        ko: ['비용', '요금', '가격', '얼마', '월 사용', '구독', '결제'],
        en: ['cost', 'price', 'fee', 'how much', 'subscription', 'payment'],
      },
      answer: {
        ko: '요금은 학원 규모(학생 수)에 따라 달라서, 화면에 정해진 금액을 제가 말씀드리긴 어려워요. [도입 문의]로 남겨 주시면 담당자가 맞춤 견적을 드립니다.',
        en: 'Pricing depends on academy size, so I should not quote a number. Leave a partnership inquiry and you will get a tailored quote.',
      },
      links: ['contact', 'features'],
      followups: {
        ko: ['가맹점/학원 도입 문의', '기능 보기'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'features',
      strong: ['기능', '출결', '수납'],
      keywords: {
        ko: ['기능', '무엇', '뭘 할 수', '출결', '수납', '숙제', '성적', '관리'],
        en: ['feature', 'features', 'attendance', 'tuition', 'homework', 'grades'],
      },
      answer: {
        ko: '출결·수납·숙제·성적·게임·AI 튜터·학원 홈페이지까지 한 화면에서 됩니다. [기능 보기]에 항목별로 정리돼 있어요.',
        en: 'Attendance, tuition, homework, grades, games, AI tutoring and the academy website all in one screen — see Features.',
      },
      links: ['features', 'intro'],
      followups: {
        ko: ['학생·원장님 체험', '비용이 궁금해요'],
        en: ['Try the demo'],
      },
    },
    {
      id: 'account',
      strong: ['로그인'],
      keywords: {
        ko: ['로그인', '계정', '비밀번호', '아이디', '초대', '학생 계정'],
        en: ['login', 'log in', 'account', 'password', 'invite'],
      },
      answer: {
        ko: '원장·선생님·학생 계정은 학원에서 보낸 초대 메일이나 링크로 들어오시면 됩니다. 비밀번호를 잊으셨으면 로그인 화면의 비밀번호 찾기를 써 주세요.',
        en: 'Owner, teacher and student accounts come from the academy invitation email or link. Forgot your password? Use the reset link on the login screen.',
      },
      links: ['login', 'register'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'tournament',
      strong: ['대회'],
      keywords: {
        ko: ['대회', '참가', '배틀', '토너먼트'],
        en: ['tournament', 'compete', 'battle'],
      },
      answer: {
        ko: '플레이온은 학원 운영 플랫폼이라 개인 참가 대회 메뉴가 없어요. 공개 대회는 자매 사이트 [배틀링고 대회]에서 열립니다. 학원에서 대회를 열고 싶으시면 [도입 문의]로 알려 주세요.',
        en: 'PLAYON runs academies, so there is no public tournament menu. Public tournaments run on BattleLingo; to hold one at your academy, leave a partnership inquiry.',
      },
      links: ['battlelingo', 'contact'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'guide',
      strong: ['가이드', '사용법'],
      keywords: {
        ko: ['가이드', '사용법', '어떻게 하', '설명', '30초', '시작'],
        en: ['guide', 'how to use', 'manual', 'tutorial', 'start'],
      },
      answer: {
        ko: '30초 사용 가이드에 영상과 그림 3단계가 있어요(도입 신청 → 로고·테마 고르기 → 학생 초대·첫 수업).',
        en: 'The 30-second guide shows three steps: apply → pick logo and theme → invite students.',
      },
      links: ['guide', 'intro', 'contact'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'partner',
      strong: ['영업', '파트너'],
      keywords: {
        ko: ['영업', '영업사원', '파트너', '사원 코드', '제휴'],
        en: ['sales', 'partner', 'reseller', 'referral'],
      },
      answer: {
        ko: '영업·파트너로 참여하시려면 [통합 영업센터(파트너)]에서 파트너 지원을 하시면 됩니다. 사원 코드를 받으면 전용 상담 링크로 실적이 쌓입니다.',
        en: 'To sell as a partner, apply in the partner sales center; you get a staff code and your own referral links.',
      },
      links: ['partnerApply', 'contact'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
    {
      id: 'student',
      strong: ['학생', '학부모'],
      keywords: {
        ko: ['학생', '학부모', '숙제', '결석', '게임 숙제'],
        en: ['student', 'parent', 'homework', 'absence'],
      },
      answer: {
        ko: '학생은 학원에서 받은 초대 링크로 들어와 게임 숙제와 AI 튜터를 씁니다. 학부모 결석 알림은 학원이 보낸 링크로 답하실 수 있어요.',
        en: 'Students join with the academy invitation link to do game homework and AI tutoring. Parents answer absence notices from the link the academy sends.',
      },
      links: ['login', 'features'],
      followups: {
        ko: ['아바타 튜터'],
        en: ['AI avatar tutor'],
      },
    },
    {
      id: 'trouble',
      strong: ['오류', '버그'],
      keywords: {
        ko: ['오류', '에러', '버그', '안 돼', '안돼', '멈춰', '로딩'],
        en: ['bug', 'error', 'not working', "doesn't work", 'stuck'],
      },
      answer: {
        ko: '불편을 드려 죄송해요. 화면 오른쪽 아래 🐛 버튼으로 알려 주시면 지금 화면 주소와 함께 개발팀에 바로 전달됩니다. 잠시 뒤 새로고침도 한 번 해 보세요.',
        en: 'Sorry about that. Tap 🐛 at the bottom right — your page address goes straight to the team. A refresh can help too.',
      },
      links: ['guide', 'contact'],
      followups: {
        ko: ['가맹점/학원 도입 문의'],
        en: ['Academy partnership inquiry'],
      },
    },
  ],
};

export default AI_HELP_SITE;
