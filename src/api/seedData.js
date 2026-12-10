/**
 * seedData.js — 플레이온(영고) 데모 시드 데이터.
 *
 * Base44 Entity 스키마(base44/entities/*.jsonc)를 그대로 따르는 초기 데이터.
 *  - 영고 테스트 학원 2곳 + 에이스 영어학원
 *  - 반 / 학생 / 선생님 / 문제 / 게임 8종 / 과제 / 학습결과 / 출석 / 플랜 / 로그
 *
 * 모든 날짜는 시드 생성 시점 기준 상대 날짜로 계산한다.
 */

const DAY = 24 * 60 * 60 * 1000;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GAMES = [
  {
    game_code: 'GAME-001',
    game_name: '영어 단어 타이핑',
    category: 'VOCABULARY',
    question_type: 'WORD_TYPING',
    description: '우리말 단어를 보고 영어 단어를 정확히 입력하는 스피드 타이핑 게임',
    priority: 'P1',
    status: 'ACTIVE',
    version: '1.2.0',
  },
  {
    game_code: 'GAME-002',
    game_name: '단어 스펠링 챌린지',
    category: 'VOCABULARY',
    question_type: 'SPELLING',
    description: '제시된 뜻에 맞는 영어 단어 스펠링을 맞히는 게임',
    priority: 'P2',
    status: 'ACTIVE',
    version: '1.0.3',
  },
  {
    game_code: 'GAME-003',
    game_name: '문법 빈칸 채우기',
    category: 'GRAMMAR',
    question_type: 'GRAMMAR_FILL',
    description: '문장의 빈칸에 알맞은 문법 요소를 넣는 게임',
    priority: 'P2',
    status: 'ACTIVE',
    version: '1.1.0',
  },
  {
    game_code: 'GAME-004',
    game_name: '문장 어순 배열',
    category: 'SENTENCE',
    question_type: 'SENTENCE_ORDER',
    description: '흐트러진 단어 카드를 끌어 올바른 영어 어순으로 배열하는 게임',
    priority: 'P1',
    status: 'ACTIVE',
    version: '1.4.2',
  },
  {
    game_code: 'GAME-005',
    game_name: '영작 문장 완성',
    category: 'SENTENCE',
    question_type: 'SENTENCE_BUILD',
    description: '우리말 문장을 보고 영어 문장을 완성하는 게임',
    priority: 'P2',
    status: 'ACTIVE',
    version: '1.0.0',
  },
  {
    game_code: 'GAME-006',
    game_name: '단어 뜻 객관식',
    category: 'VOCABULARY',
    question_type: 'MULTIPLE_CHOICE',
    description: '영어 단어의 올바른 우리말 뜻을 4지선다로 고르는 게임',
    priority: 'P1',
    status: 'ACTIVE',
    version: '1.5.0',
  },
  {
    game_code: 'GAME-007',
    game_name: '그림 보고 단어 고르기',
    category: 'VISUAL',
    question_type: 'VISUAL_CHOICE',
    description: '그림을 보고 알맞은 영어 단어를 고르는 유아·초등용 게임',
    priority: 'P3',
    status: 'ACTIVE',
    version: '0.9.8',
  },
  {
    game_code: 'GAME-009',
    game_name: '듣고 정답 선택',
    category: 'LISTENING',
    question_type: 'LISTENING_CHOICE',
    description: '영어 음성을 듣고 알맞은 뜻을 고르는 리스닝 게임',
    priority: 'P1',
    status: 'ACTIVE',
    version: '1.1.5',
  },
];

const WORD_TYPING = [
  ['사과', 'apple'],
  ['학교', 'school'],
  ['친구', 'friend'],
  ['도서관', 'library'],
  ['선생님', 'teacher'],
  ['바나나', 'banana'],
  ['행복한', 'happy'],
  ['가족', 'family'],
  ['연필', 'pencil'],
  ['계절', 'season'],
];

const MULTIPLE_CHOICE = [
  ['apple의 뜻은?', '사과', ['사과', '바나나', '포도', '수박'], 'apple은 사과를 의미합니다.'],
  ['book의 뜻은?', '책', ['책', '연필', '지우개', '자'], 'book은 책을 의미합니다.'],
  ['school의 뜻은?', '학교', ['학교', '병원', '도서관', '공원'], 'school은 학교를 의미합니다.'],
  ['friend의 뜻은?', '친구', ['친구', '가족', '이웃', '선생님'], 'friend는 친구를 의미합니다.'],
  ['happy의 뜻은?', '행복한', ['행복한', '슬픈', '화난', '피곤한'], 'happy는 행복한을 의미합니다.'],
  ['winter의 뜻은?', '겨울', ['겨울', '여름', '봄', '가을'], 'winter는 겨울을 의미합니다.'],
  ['doctor의 뜻은?', '의사', ['의사', '요리사', '운전사', '농부'], 'doctor는 의사를 의미합니다.'],
  ['river의 뜻은?', '강', ['강', '바다', '산', '호수'], 'river는 강을 의미합니다.'],
  ['quiet의 뜻은?', '조용한', ['조용한', '시끄러운', '빠른', '느린'], 'quiet는 조용한을 의미합니다.'],
  ['travel의 뜻은?', '여행하다', ['여행하다', '공부하다', '요리하다', '청소하다'], 'travel은 여행하다를 의미합니다.'],
];

const SENTENCE_ORDER = [
  ['나는 학교에 간다', 'I go to school'],
  ['그는 책을 읽는다', 'He reads a book'],
  ['그녀는 피아노를 친다', 'She plays the piano'],
  ['우리는 축구를 좋아한다', 'We like soccer'],
  ['나는 아침을 먹는다', 'I eat breakfast'],
  ['그들은 공원에 있다', 'They are in the park'],
  ['그는 매우 친절하다', 'He is very kind'],
  ['나는 영어를 공부한다', 'I study English'],
  ['그녀는 커피를 마신다', 'She drinks coffee'],
  ['우리는 영화를 본다', 'We watch a movie'],
];

const LISTENING = [
  ['apple', ['사과', '바나나', '포도', '수박']],
  ['book', ['책', '연필', '지우개', '노트']],
  ['school', ['학교', '병원', '공원', '도서관']],
  ['water', ['물', '불', '흙', '공기']],
  ['friend', ['친구', '가족', '이웃', '선생님']],
  ['orange', ['오렌지', '사과', '포도', '복숭아']],
  ['teacher', ['선생님', '학생', '의사', '요리사']],
  ['summer', ['여름', '겨울', '봄', '가을']],
];

const SPELLING = [
  ['사과', 'apple'],
  ['학교', 'school'],
  ['물', 'water'],
  ['친구', 'friend'],
  ['가을', 'autumn'],
  ['겨울', 'winter'],
];

const GRAMMAR_FILL = [
  ['I ___ a student.', 'am', 'be동사 현재형: I am'],
  ['She ___ apples.', 'likes', '3인칭 단수 현재형'],
  ['They ___ playing soccer.', 'are', '복수 주어 + be동사'],
  ['He ___ to school yesterday.', 'went', 'go의 과거형'],
  ['We ___ English every day.', 'study', '현재형 동사'],
  ['___ you like coffee?', 'Do', '일반동사 의문문'],
];

const SENTENCE_BUILD = [
  ['나는 아침마다 조깅을 한다', 'I jog every morning'],
  ['그녀는 어제 영화를 봤다', 'She watched a movie yesterday'],
  ['우리는 다음 주에 여행을 간다', 'We will travel next week'],
  ['그는 영어 선생님이 되고 싶다', 'He wants to be an English teacher'],
  ['그들은 점심을 먹고 있다', 'They are having lunch'],
];

const VISUAL_CHOICE = [
  ['과일 그림에 알맞은 단어는?', 'apple', ['apple', 'car', 'dog', 'book']],
  ['동물 그림에 알맞은 단어는?', 'cat', ['cat', 'tree', 'cup', 'star']],
  ['교통수단 그림에 알맞은 단어는?', 'bus', ['bus', 'bread', 'rain', 'milk']],
  ['날씨 그림에 알맞은 단어는?', 'sunny', ['sunny', 'windy', 'cloudy', 'snowy']],
  ['가구 그림에 알맞은 단어는?', 'chair', ['chair', 'shoes', 'phone', 'pencil']],
];

const STUDENT_NAMES_ACE = [
  '박주은', '박민준', '이서연', '최지호', '정하윤', '강도윤', '조은우', '윤서진',
  '장예준', '임하은', '한지우', '오시우', '서지안', '신유준', '권나윤', '황건우',
  '안채원', '송준서', '문예린', '홍시현', '전다은', '고은찬', '배수아', '백지훈',
];

const STUDENT_NAMES_T1 = [
  '유하준', '남지민', '심예원', '노아인', '하태윤', '구소율',
  '변재원', '탁은비', '진하람', '편서우', '길다인', '마주원',
];

const STUDENT_NAMES_T2 = ['천유찬', '방가온', '연수빈', '설도현', '음하늘', '피소민'];

const AUDIT_ACTIONS = [
  ['ACADEMY_CREATE', 'Academy', '학원 생성'],
  ['ACADEMY_UPDATE', 'Academy', '학원 정보 수정'],
  ['STUDENT_CREATE', 'StudentProfile', '학생 등록'],
  ['STUDENT_STATUS_CHANGE', 'StudentProfile', '학생 상태 변경'],
  ['TEACHER_CREATE', 'TeacherProfile', '강사 등록'],
  ['CLASS_CREATE', 'AcademyClass', '반 생성'],
  ['QUESTION_CREATE', 'Question', '문제 등록'],
  ['QUESTION_UPDATE', 'Question', '문제 수정'],
  ['ASSIGNMENT_PUBLISH', 'LearningAssignment', '과제 배포'],
  ['ATTENDANCE_OVERRIDE', 'AttendanceRecord', '출석 수동 변경'],
  ['SITE_CONFIG_SAVE', 'AcademySiteConfig', '홈페이지 저장'],
  ['SITE_PUBLISH', 'AcademySiteConfig', '홈페이지 공개'],
  ['CSV_IMPORT_COMPLETE', 'CSVUploadBatch', 'CSV 문제 업로드'],
  ['BILLING_PLAN_UPDATE', 'BillingPlan', '요금제 수정'],
  ['GAME_CONFIG_UPDATE', 'AcademyGameConfig', '게임 사용 설정 변경'],
];

export function buildSeed() {
  const rand = mulberry32(20261210);
  const now = new Date();
  const nowMs = now.getTime();
  const iso = (msAgo) => new Date(nowMs - msAgo).toISOString();
  const dayIso = (daysAgo, hour = 10, minute = 0) => {
    const d = new Date(nowMs - daysAgo * DAY);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const ymd = (daysAgo) => {
    const d = new Date(nowMs - daysAgo * DAY);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const db = {
    User: [],
    Academy: [],
    AcademyClass: [],
    AcademyMember: [],
    AcademyPaymentMethod: [],
    AcademySiteConfig: [],
    AcademySubscription: [],
    AcademyGameConfig: [],
    AttendanceRecord: [],
    AuditLog: [],
    BillingPlan: [],
    CSVUploadBatch: [],
    CSVUploadError: [],
    ContactInquiry: [],
    GameCatalog: [],
    GameResult: [],
    GameSession: [],
    GameSessionQuestion: [],
    LearningAssignment: [],
    LearningAssignmentItem: [],
    Question: [],
    QuestionResult: [],
    StudentProfile: [],
    TeacherProfile: [],
  };

  const push = (name, row, createdAgo) => {
    db[name].push({
      id: row.id,
      ...row,
      created_date: row.created_date || iso(createdAgo === undefined ? 30 * DAY : createdAgo),
      updated_date: row.updated_date || iso(createdAgo === undefined ? 30 * DAY : createdAgo),
      created_by: row.created_by || 'hq@playon.kr',
    });
  };

  /* ---------------- 사용자 ---------------- */
  const users = [
    { id: 'u_hq_admin', email: 'hq@playon.kr', full_name: '성헌 (본사 슈퍼관리자)', role: 'admin' },
    { id: 'u_owner_ace', email: 'owner@ace-english.kr', full_name: '김서연 원장', role: 'user' },
    { id: 'u_owner_yg1', email: 'owner@younggo1.kr', full_name: '박준호 원장', role: 'user' },
    { id: 'u_owner_yg2', email: 'owner@younggo2.kr', full_name: '최민지 원장', role: 'user' },
    { id: 'u_teacher_ace1', email: 'jieun.lee@ace-english.kr', full_name: '이지은', role: 'user' },
    { id: 'u_teacher_ace2', email: 'david.kim@ace-english.kr', full_name: 'David Kim', role: 'user' },
    { id: 'u_teacher_yg1', email: 'haneul@younggo1.kr', full_name: '정하늘', role: 'user' },
    { id: 'u_student_demo', email: 'jueun.park@ace-english.kr', full_name: '박주은', role: 'user' },
  ];
  users.forEach((u, i) => push('User', u, (60 - i) * DAY));

  /* ---------------- 학원 ---------------- */
  const academies = [
    {
      id: 'acm_ace',
      academy_code: 'ACE-ENG',
      academy_name: '에이스 영어학원',
      logo_url: '',
      primary_color: '#2563EB',
      secondary_color: '#EFF6FF',
      status: 'ACTIVE',
      contract_status: 'ACTIVE',
    },
    {
      id: 'acm_yg1',
      academy_code: 'YG-TEST1',
      academy_name: '영고 테스트 학원 1호점',
      logo_url: '',
      primary_color: '#7C3AED',
      secondary_color: '#F5F3FF',
      status: 'TEST',
      contract_status: 'TRIAL',
    },
    {
      id: 'acm_yg2',
      academy_code: 'YG-TEST2',
      academy_name: '영고 테스트 학원 2호점',
      logo_url: '',
      primary_color: '#059669',
      secondary_color: '#ECFDF5',
      status: 'TEST',
      contract_status: 'TRIAL',
    },
  ];
  academies.forEach((a, i) => push('Academy', a, (55 - i * 9) * DAY));

  /* ---------------- 멤버십 ---------------- */
  const memberships = [
    { id: 'mem_owner_ace', user_id: 'u_owner_ace', academy_id: 'acm_ace', role: 'ACADEMY_OWNER', status: 'ACTIVE' },
    { id: 'mem_owner_yg1', user_id: 'u_owner_yg1', academy_id: 'acm_yg1', role: 'ACADEMY_OWNER', status: 'ACTIVE' },
    { id: 'mem_owner_yg2', user_id: 'u_owner_yg2', academy_id: 'acm_yg2', role: 'ACADEMY_OWNER', status: 'ACTIVE' },
    { id: 'mem_teacher_ace1', user_id: 'u_teacher_ace1', academy_id: 'acm_ace', role: 'TEACHER', status: 'ACTIVE' },
    { id: 'mem_teacher_ace2', user_id: 'u_teacher_ace2', academy_id: 'acm_ace', role: 'TEACHER', status: 'ACTIVE' },
    { id: 'mem_teacher_yg1', user_id: 'u_teacher_yg1', academy_id: 'acm_yg1', role: 'TEACHER', status: 'ACTIVE' },
  ];
  memberships.forEach((m, i) => push('AcademyMember', m, (50 - i) * DAY));

  /* ---------------- 선생님 ---------------- */
  const teachers = [
    { id: 'tch_ace1', academy_id: 'acm_ace', user_id: 'u_teacher_ace1', teacher_name: '이지은', teacher_code: 'ACE-T01', status: 'ACTIVE' },
    { id: 'tch_ace2', academy_id: 'acm_ace', user_id: 'u_teacher_ace2', teacher_name: 'David Kim', teacher_code: 'ACE-T02', status: 'ACTIVE' },
    { id: 'tch_yg1', academy_id: 'acm_yg1', user_id: 'u_teacher_yg1', teacher_name: '정하늘', teacher_code: 'YG1-T01', status: 'ACTIVE' },
  ];
  teachers.forEach((t, i) => push('TeacherProfile', t, (48 - i) * DAY));

  /* ---------------- 반 ---------------- */
  const classes = [
    { id: 'cls_ace_e1', academy_id: 'acm_ace', class_name: '초등 파닉스 A반', class_code: 'ACE-E1', teacher_id: 'tch_ace1', status: 'ACTIVE' },
    { id: 'cls_ace_m1', academy_id: 'acm_ace', class_name: '중등 문법 B반', class_code: 'ACE-M1', teacher_id: 'tch_ace2', status: 'ACTIVE' },
    { id: 'cls_ace_h1', academy_id: 'acm_ace', class_name: '고등 내신 심화반', class_code: 'ACE-H1', teacher_id: 'tch_ace1', status: 'ACTIVE' },
    { id: 'cls_yg1_e1', academy_id: 'acm_yg1', class_name: '초등 영어 A반', class_code: 'YG1-E1', teacher_id: 'tch_yg1', status: 'ACTIVE' },
    { id: 'cls_yg1_m1', academy_id: 'acm_yg1', class_name: '중등 영어 B반', class_code: 'YG1-M1', teacher_id: 'tch_yg1', status: 'ACTIVE' },
    { id: 'cls_yg2_e1', academy_id: 'acm_yg2', class_name: '초등 기초반', class_code: 'YG2-E1', teacher_id: null, status: 'ACTIVE' },
  ];
  classes.forEach((c, i) => push('AcademyClass', c, (46 - i * 2) * DAY));

  /* ---------------- 학생 ---------------- */
  const studentGroups = [
    { academy_id: 'acm_ace', classIds: ['cls_ace_e1', 'cls_ace_m1', 'cls_ace_h1'], names: STUDENT_NAMES_ACE, code: 'ACE' },
    { academy_id: 'acm_yg1', classIds: ['cls_yg1_e1', 'cls_yg1_m1'], names: STUDENT_NAMES_T1, code: 'YG1' },
    { academy_id: 'acm_yg2', classIds: ['cls_yg2_e1'], names: STUDENT_NAMES_T2, code: 'YG2' },
  ];

  const students = [];
  let studentSeq = 0;
  for (const group of studentGroups) {
    group.names.forEach((name, idx) => {
      studentSeq += 1;
      const classId = group.classIds[idx % group.classIds.length];
      const isDemo = group.academy_id === 'acm_ace' && idx === 0;
      const userId = isDemo ? 'u_student_demo' : `u_stu_${group.code.toLowerCase()}_${idx + 1}`;
      if (!isDemo) {
        push(
          'User',
          {
            id: userId,
            email: `${group.code.toLowerCase()}${idx + 1}@student.playon.kr`,
            full_name: name,
            role: 'user',
          },
          (45 - idx) * DAY
        );
      }
      const number = `${group.code}-${String(idx + 1).padStart(3, '0')}`;
      // 수납관리 데모용 등록일: 일부는 이번 달 중도 등록, 일부는 장기 등록
      let joinedAt = dayIso(40 - (idx % 20), 9, 0);
      if (group.academy_id === 'acm_ace') {
        if (idx === 3) joinedAt = dayIso(6, 9, 0);
        if (idx === 5) joinedAt = dayIso(400, 9, 0);
        if (idx === 8) joinedAt = dayIso(240, 9, 0);
        if (idx === 12) joinedAt = dayIso(30, 9, 0);
      }
      const student = {
        id: isDemo ? 'stu_demo_jueun' : `stu_${group.code.toLowerCase()}_${idx + 1}`,
        academy_id: group.academy_id,
        user_id: userId,
        student_number: number,
        student_name: name,
        nickname: name.slice(1),
        class_id: classId,
        level: idx % 3 === 0 ? '초급' : idx % 3 === 1 ? '중급' : '고급',
        status: 'ACTIVE',
        joined_at: joinedAt,
        last_active_at: iso(Math.floor(rand() * 6) * DAY + rand() * DAY),
      };
      students.push(student);
      push('StudentProfile', student, (44 - (idx % 25)) * DAY);
      push(
        'AcademyMember',
        {
          id: `mem_${student.id}`,
          user_id: userId,
          academy_id: group.academy_id,
          role: 'STUDENT',
          status: 'ACTIVE',
        },
        (44 - (idx % 25)) * DAY
      );
    });
  }

  /* ---------------- 게임 카탈로그 ---------------- */
  GAMES.forEach((g, i) => push('GameCatalog', { ...g }, (40 - i) * DAY));

  /* ---------------- 게임 설정 (학원별) ---------------- */
  for (const academy of academies) {
    GAMES.forEach((g, i) => {
      const disabled = academy.id === 'acm_yg2' && (g.game_code === 'GAME-007' || g.game_code === 'GAME-005');
      push(
        'AcademyGameConfig',
        {
          id: `agc_${academy.id}_${g.game_code}`,
          academy_id: academy.id,
          game_code: g.game_code,
          enabled: !disabled,
        },
        (30 - i) * DAY
      );
    });
  }
  // 카탈로그 우선순위와 무관한 중복 방지: 위에서 생성한 id 그대로 사용

  /* ---------------- 문제 ---------------- */
  let qSeq = 0;
  const addQuestion = (row) => {
    qSeq += 1;
    push(
      'Question',
      {
        id: `q_${String(qSeq).padStart(4, '0')}`,
        owner_type: 'GLOBAL',
        academy_id: null,
        category: '',
        level: '초급',
        explanation: '',
        option_1: '',
        option_2: '',
        option_3: '',
        option_4: '',
        image_url: '',
        audio_url: '',
        extra_data: null,
        source_type: 'MANUAL',
        upload_batch_id: '',
        status: 'ACTIVE',
        ...row,
      },
      (35 - (qSeq % 30)) * DAY
    );
  };

  WORD_TYPING.forEach(([ko, en]) => {
    addQuestion({
      question_type: 'WORD_TYPING',
      game_code: 'GAME-001',
      category: 'VOCABULARY',
      question_text: ko,
      answer: en,
      explanation: `${en}은(는) '${ko}'을(를) 의미합니다.`,
    });
  });

  SPELLING.forEach(([ko, en]) => {
    addQuestion({
      question_type: 'SPELLING',
      game_code: 'GAME-002',
      category: 'VOCABULARY',
      question_text: ko,
      answer: en,
      level: '중급',
    });
  });

  GRAMMAR_FILL.forEach(([text, answer, note]) => {
    addQuestion({
      question_type: 'GRAMMAR_FILL',
      game_code: 'GAME-003',
      category: 'GRAMMAR',
      question_text: text,
      answer,
      explanation: note,
      level: '중급',
    });
  });

  SENTENCE_ORDER.forEach(([ko, en]) => {
    addQuestion({
      question_type: 'SENTENCE_ORDER',
      game_code: 'GAME-004',
      category: 'SENTENCE',
      question_text: ko,
      answer: en,
      extra_data: { tokens: en.split(' ') },
    });
  });

  SENTENCE_BUILD.forEach(([ko, en]) => {
    addQuestion({
      question_type: 'SENTENCE_BUILD',
      game_code: 'GAME-005',
      category: 'SENTENCE',
      question_text: ko,
      answer: en,
      level: '중급',
    });
  });

  MULTIPLE_CHOICE.forEach(([text, answer, options, note]) => {
    addQuestion({
      question_type: 'MULTIPLE_CHOICE',
      game_code: 'GAME-006',
      category: 'VOCABULARY',
      question_text: text,
      answer,
      option_1: options[0],
      option_2: options[1],
      option_3: options[2],
      option_4: options[3],
      explanation: note,
    });
  });

  VISUAL_CHOICE.forEach(([text, answer, options]) => {
    addQuestion({
      question_type: 'VISUAL_CHOICE',
      game_code: 'GAME-007',
      category: 'VISUAL',
      question_text: text,
      answer,
      option_1: options[0],
      option_2: options[1],
      option_3: options[2],
      option_4: options[3],
      level: '초급',
    });
  });

  LISTENING.forEach(([answer, options]) => {
    addQuestion({
      question_type: 'LISTENING_CHOICE',
      game_code: 'GAME-009',
      category: 'LISTENING',
      question_text: '음성을 듣고 알맞은 뜻을 고르세요.',
      answer,
      option_1: options[0],
      option_2: options[1],
      option_3: options[2],
      option_4: options[3],
      audio_url: `/younggo-academy/audio/${answer}.mp3`,
      level: '초급',
    });
  });

  /* ---------------- 과제 ---------------- */
  const assignmentPlans = [
    { id: 'asg_ace_e1_today', academy_id: 'acm_ace', class_id: 'cls_ace_e1', title: '오늘의 단어 + 문장 학습', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_ace_m1_today', academy_id: 'acm_ace', class_id: 'cls_ace_m1', title: '중등 문법 집중 훈련', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_ace_h1_today', academy_id: 'acm_ace', class_id: 'cls_ace_h1', title: '내신 대비 어휘 100제', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_ace_e1_y', academy_id: 'acm_ace', class_id: 'cls_ace_e1', title: '어제의 단어 학습', date: dayIso(1, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_ace_m1_y', academy_id: 'acm_ace', class_id: 'cls_ace_m1', title: '어제의 문장 배열', date: dayIso(1, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_ace_e1_d2', academy_id: 'acm_ace', class_id: 'cls_ace_e1', title: '주간 복습 (수요일)', date: dayIso(2, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_yg1_e1_today', academy_id: 'acm_yg1', class_id: 'cls_yg1_e1', title: '테스트 학원 오늘의 학습', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_yg1_m1_today', academy_id: 'acm_yg1', class_id: 'cls_yg1_m1', title: '중등 테스트 과제', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
    { id: 'asg_yg2_e1_today', academy_id: 'acm_yg2', class_id: 'cls_yg2_e1', title: '기초 단어 20개', date: dayIso(0, 0, 30), status: 'PUBLISHED' },
  ];

  assignmentPlans.forEach((a, i) => {
    push(
      'LearningAssignment',
      {
        id: a.id,
        academy_id: a.academy_id,
        title: a.title,
        target_type: 'CLASS',
        class_id: a.class_id,
        student_id: null,
        assignment_date: a.date,
        attendance_required: true,
        status: a.status,
        timezone: 'Asia/Seoul',
        published_at: a.date,
        due_at: new Date(new Date(a.date).getTime() + 15 * 60 * 60 * 1000).toISOString(),
        created_by_user_id: a.academy_id === 'acm_ace' ? 'u_owner_ace' : 'u_owner_yg1',
        created_by_role: 'ACADEMY_OWNER',
      },
      (i + 1) * DAY
    );

    const items =
      a.academy_id === 'acm_ace' && a.class_id === 'cls_ace_h1'
        ? [
            { game_code: 'GAME-001', required_count: 2, min_accuracy_percent: 80 },
            { game_code: 'GAME-006', required_count: 2, min_accuracy_percent: 85 },
            { game_code: 'GAME-004', required_count: 1, min_accuracy_percent: 80 },
          ]
        : [
            { game_code: 'GAME-006', required_count: 1, min_accuracy_percent: 80 },
            { game_code: 'GAME-001', required_count: 1, min_accuracy_percent: 70 },
            { game_code: 'GAME-004', required_count: 1, min_accuracy_percent: 70 },
          ];

    items.forEach((item, idx) => {
      push(
        'LearningAssignmentItem',
        {
          id: `asgi_${a.id}_${idx + 1}`,
          academy_id: a.academy_id,
          assignment_id: a.id,
          game_code: item.game_code,
          requirement_type: 'COMPLETED_SESSION_COUNT',
          required_count: item.required_count,
          min_accuracy_percent: item.min_accuracy_percent,
          sequence_no: idx,
          is_required: true,
        },
        (i + 1) * DAY
      );
    });
  });

  /* ---------------- 학습 세션 / 결과 ---------------- */
  const playableGames = ['GAME-006', 'GAME-001', 'GAME-004', 'GAME-009', 'GAME-002', 'GAME-003'];
  let sessionSeq = 0;

  const gamesForAcademy = (academyId) =>
    playableGames.filter((code) => {
      if (academyId === 'acm_yg2' && code === 'GAME-005') return false;
      return true;
    });

  for (const student of students) {
    const sessionCount = 4 + Math.floor(rand() * 6);
    for (let n = 0; n < sessionCount; n += 1) {
      const daysAgo = n === 0 ? 0 : Math.floor(rand() * 13) + 1;
      const gamePool = gamesForAcademy(student.academy_id);
      const gameCode = gamePool[Math.floor(rand() * gamePool.length)];
      const total = 5 + Math.floor(rand() * 3);
      const correct = Math.max(2, Math.round(total * (0.55 + rand() * 0.45)));
      const accuracy = Math.round((correct / total) * 100);
      const startedAt = dayIso(daysAgo, 14 + Math.floor(rand() * 4), Math.floor(rand() * 60));
      const duration = 90 + Math.floor(rand() * 210);
      sessionSeq += 1;
      const sessionId = `ses_${String(sessionSeq).padStart(4, '0')}`;
      const finishedAt = new Date(new Date(startedAt).getTime() + duration * 1000).toISOString();

      push(
        'GameSession',
        {
          id: sessionId,
          academy_id: student.academy_id,
          student_id: student.id,
          game_code: gameCode,
          session_status: 'COMPLETED',
          started_at: startedAt,
          finished_at: finishedAt,
          duration_seconds: duration,
          question_count: total,
          source_type: 'ACADEMY_GAME',
        },
        nowMs - new Date(startedAt).getTime()
      );

      push(
        'GameResult',
        {
          id: `grs_${String(sessionSeq).padStart(4, '0')}`,
          academy_id: student.academy_id,
          session_id: sessionId,
          student_id: student.id,
          game_code: gameCode,
          total_questions: total,
          correct_count: correct,
          wrong_count: total - correct,
          accuracy_percent: accuracy,
          score: correct * 15 + (accuracy >= 90 ? 20 : 0),
          duration_seconds: duration,
          completed_at: finishedAt,
        },
        nowMs - new Date(finishedAt).getTime()
      );
    }

    // 일부 세션은 문제 단위 결과까지 남긴다 (세션 상세 다이얼로그용)
    if (student.id === 'stu_demo_jueun') {
      const lastSession = db.GameSession[db.GameSession.length - 1];
      if (lastSession) {
        const questions = db.Question.filter((q) => q.game_code === lastSession.game_code).slice(0, 6);
        questions.forEach((q, idx) => {
          push(
            'QuestionResult',
            {
              id: `qrs_demo_${idx + 1}`,
              academy_id: student.academy_id,
              session_id: lastSession.id,
              student_id: student.id,
              game_code: q.game_code,
              question_id: q.id,
              question_type: q.question_type,
              selected_answer: idx % 4 === 3 ? '오답보기' : q.answer,
              correct_answer_snapshot: q.answer,
              is_correct: idx % 4 !== 3,
              response_time_ms: 1800 + Math.floor(rand() * 3200),
              attempt_number: 1,
              answered_at: lastSession.finished_at,
            },
            nowMs - new Date(lastSession.finished_at).getTime()
          );
        });
      }
    }
  }

  /* ---------------- 오늘의 학습을 살아 있게: 데모 학생 오늘 결과 ---------------- */
  const demoStudent = students.find((s) => s.id === 'stu_demo_jueun');
  if (demoStudent) {
    const todayStart = dayIso(0, 9, 10);
    const todaySessionId = 'ses_today_demo_1';
    push(
      'GameSession',
      {
        id: todaySessionId,
        academy_id: demoStudent.academy_id,
        student_id: demoStudent.id,
        game_code: 'GAME-006',
        session_status: 'COMPLETED',
        started_at: todayStart,
        finished_at: new Date(new Date(todayStart).getTime() + 168000).toISOString(),
        duration_seconds: 168,
        question_count: 6,
        source_type: 'ACADEMY_GAME',
      },
      2 * 60 * 60 * 1000
    );
    push(
      'GameResult',
      {
        id: 'grs_today_demo_1',
        academy_id: demoStudent.academy_id,
        session_id: todaySessionId,
        student_id: demoStudent.id,
        game_code: 'GAME-006',
        total_questions: 6,
        correct_count: 6,
        wrong_count: 0,
        accuracy_percent: 100,
        score: 110,
        duration_seconds: 168,
        completed_at: new Date(new Date(todayStart).getTime() + 168000).toISOString(),
      },
      2 * 60 * 60 * 1000
    );
    push(
      'GameSession',
      {
        id: 'ses_today_demo_2',
        academy_id: demoStudent.academy_id,
        student_id: demoStudent.id,
        game_code: 'GAME-001',
        session_status: 'PLAYING',
        started_at: iso(25 * 60 * 1000),
        finished_at: null,
        duration_seconds: 0,
        question_count: 0,
        source_type: 'ACADEMY_GAME',
      },
      25 * 60 * 1000
    );
  }

  /* ---------------- 출석 (오늘 + 지난 6일) ---------------- */
  const attendanceByStudentDay = new Map();
  for (const result of db.GameResult) {
    const date = new Date(result.completed_at);
    const key = `${result.student_id}|${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    if (!attendanceByStudentDay.has(key)) attendanceByStudentDay.set(key, []);
    attendanceByStudentDay.get(key).push(result);
  }

  for (let d = 0; d < 7; d += 1) {
    const dateKey = ymd(d);
    for (const student of students) {
      if (student.academy_id === 'acm_yg2' && d > 2) continue;
      const results = attendanceByStudentDay.get(`${student.id}|${dateKey}`) || [];
      const required = 3;
      const completed = Math.min(results.length, required);
      let status = 'PENDING';
      if (completed >= required) status = 'PRESENT_AUTO';
      else if (completed > 0) status = 'IN_PROGRESS';
      else if (d === 0) status = 'PENDING';
      else status = rand() > 0.12 ? 'PRESENT_MANUAL' : 'ABSENT';
      if (d > 0 && status === 'PRESENT_MANUAL' && rand() > 0.9) status = 'EXCUSED';

      push(
        'AttendanceRecord',
        {
          id: `att_${student.id}_${dateKey}`,
          attendance_key: `${dateKey}|${student.class_id}|${student.id}`,
          academy_id: student.academy_id,
          student_id: student.id,
          class_id: student.class_id,
          attendance_date: dateKey,
          status,
          decision_source: status === 'PRESENT_AUTO' ? 'AUTO' : 'MANUAL',
          required_item_count: required,
          completed_item_count: completed,
          qualified_at: status === 'PRESENT_AUTO' ? iso(d * DAY + 3600000) : null,
          finalized_at: status.startsWith('PRESENT') || status === 'ABSENT' ? iso(d * DAY + 7200000) : null,
          override_by_user_id: status === 'PRESENT_MANUAL' ? 'u_owner_ace' : null,
          override_by_role: status === 'PRESENT_MANUAL' ? 'ACADEMY_OWNER' : null,
          override_reason: status === 'EXCUSED' ? '학부모 병가 연락' : null,
          last_evaluated_at: iso(d * DAY + 1800000),
        },
        d * DAY + 3600000
      );
    }
  }

  /* ---------------- 요금제 / 구독 ---------------- */
  const plans = [
    { id: 'plan_basic', plan_code: 'PLAYON_BASIC', name: '플레이온 베이직', status: 'ACTIVE', amount: 99000, currency: 'KRW', billing_cycle: 'MONTHLY', stripe_price_id: 'price_demo_basic' },
    { id: 'plan_active', plan_code: 'PLAYON_ACTIVE', name: '플레이온 액티브', status: 'ACTIVE', amount: 199000, currency: 'KRW', billing_cycle: 'MONTHLY', stripe_price_id: 'price_demo_active' },
    { id: 'plan_pro', plan_code: 'PLAYON_PRO', name: '플레이온 프로', status: 'ACTIVE', amount: 299000, currency: 'KRW', billing_cycle: 'MONTHLY', stripe_price_id: 'price_demo_pro' },
  ];
  plans.forEach((p, i) => push('BillingPlan', p, (50 - i) * DAY));

  push(
    'AcademySubscription',
    {
      id: 'sub_ace',
      academy_id: 'acm_ace',
      plan_code: 'PLAYON_ACTIVE',
      provider: 'STRIPE',
      billing_status: 'ACTIVE',
      next_billing_at: new Date(nowMs + 18 * DAY).toISOString(),
      last_billed_at: new Date(nowMs - 12 * DAY).toISOString(),
      stripe_customer_id: 'cus_demo_ace',
      stripe_subscription_id: 'sub_demo_ace',
      subscription_status: 'active',
      trial_ends_at: null,
      current_period_end: new Date(nowMs + 18 * DAY).toISOString(),
      cancel_at_period_end: false,
    },
    50 * DAY
  );
  push(
    'AcademySubscription',
    {
      id: 'sub_yg1',
      academy_id: 'acm_yg1',
      plan_code: 'PLAYON_BASIC',
      provider: 'STRIPE',
      billing_status: 'ACTIVE',
      next_billing_at: new Date(nowMs + 9 * DAY).toISOString(),
      last_billed_at: new Date(nowMs - 21 * DAY).toISOString(),
      stripe_customer_id: 'cus_demo_yg1',
      stripe_subscription_id: 'sub_demo_yg1',
      subscription_status: 'trialing',
      trial_ends_at: new Date(nowMs + 9 * DAY).toISOString(),
      current_period_end: new Date(nowMs + 9 * DAY).toISOString(),
      cancel_at_period_end: false,
    },
    40 * DAY
  );
  push(
    'AcademySubscription',
    {
      id: 'sub_yg2',
      academy_id: 'acm_yg2',
      plan_code: 'PLAYON_BASIC',
      provider: 'STRIPE',
      billing_status: 'PENDING_PAYMENT_METHOD',
      next_billing_at: null,
      last_billed_at: null,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      subscription_status: 'incomplete',
      trial_ends_at: new Date(nowMs + 4 * DAY).toISOString(),
      current_period_end: null,
      cancel_at_period_end: false,
    },
    20 * DAY
  );

  push(
    'AcademyPaymentMethod',
    {
      id: 'pm_ace_toss',
      academy_id: 'acm_ace',
      provider: 'TOSS',
      provider_customer_key: 'demo-customer-ace',
      provider_billing_key: 'demo-billing-key-ace',
      status: 'ACTIVE',
      registered_at: new Date(nowMs - 12 * DAY).toISOString(),
      revoked_at: null,
    },
    12 * DAY
  );

  /* ---------------- 홈페이지 설정 ---------------- */
  push(
    'AcademySiteConfig',
    {
      id: 'site_ace',
      academy_id: 'acm_ace',
      template_id: 'TEMPLATE-06',
      site_title: '에이스 영어학원',
      site_subtitle: '게임으로 배우는 진짜 영어, 에이스에서 시작하세요',
      logo_url: '',
      footer_logo_url: '',
      primary_color: '#2563EB',
      secondary_color: '#EFF6FF',
      intro_title: '20년 전통, 결과로 증명하는 영어 교육',
      intro_text:
        '에이스 영어학원은 초등 파닉스부터 고등 내신·수능까지 한 곳에서 책임지는 영어 전문 학원입니다. 매일의 학습 데이터를 학부모님과 실시간으로 공유합니다.',
      phone: '02-555-0188',
      address: '서울특별시 강남구 테헤란로 152, 3층',
      business_name: '에이스영어학원',
      representative_name: '김서연',
      business_registration_number: '214-88-01923',
      business_info_visible: true,
      show_games: true,
      show_ranking: true,
      show_student_login: true,
      show_contact: true,
      published: true,
      consultation_text: '상담 문의를 남겨 주시면 24시간 안에 연락드립니다.',
      consultation_phone: '02-555-0188',
      kakao_url: 'https://pf.kakao.com/_demoace',
      naver_map_url: 'https://map.naver.com/p/search/에이스영어학원',
      business_hours_text: '평일 13:00 - 21:00 / 토요일 10:00 - 16:00',
      instagram_url: 'https://instagram.com/ace_english_demo',
      blog_url: 'https://blog.naver.com/ace_english_demo',
      youtube_url: '',
      hero_image_url: '',
      programs: [
        { title: '초등 파닉스·리딩', description: '파닉스부터 영어책 읽기까지 탄탄한 기초를 만듭니다.', badge: '초등' },
        { title: '중등 내신 대비', description: '학교별 기출 분석과 서술형 대비로 내신 1등급을 목표합니다.', badge: '중등' },
        { title: '고등 수능·모의고사', description: '매주 실전 모의고사와 오답 데이터 분석으로 등급을 올립니다.', badge: '고등' },
        { title: '게임형 단어 학습', description: '배틀링고 8종 게임으로 지루한 단어 암기를 매일의 놀이로 바꿉니다.', badge: 'PLAYON' },
      ],
    },
    30 * DAY
  );
  push(
    'AcademySiteConfig',
    {
      id: 'site_yg1',
      academy_id: 'acm_yg1',
      template_id: 'TEMPLATE-02',
      site_title: '영고 테스트 학원 1호점',
      site_subtitle: '게임으로 배우는 초등 영어',
      logo_url: '',
      footer_logo_url: '',
      primary_color: '#7C3AED',
      secondary_color: '#F5F3FF',
      intro_title: '아이가 먼저 찾는 영어 학원',
      intro_text: '영고 테스트 학원 1호점은 게임 학습으로 매일 영어를 접하는 초등 전문 학원입니다.',
      phone: '031-777-1122',
      address: '경기도 성남시 분당구 판교로 256',
      business_name: '영고테스트학원',
      representative_name: '박준호',
      business_info_visible: false,
      show_games: true,
      show_ranking: true,
      show_student_login: true,
      show_contact: true,
      published: false,
      consultation_text: '',
      consultation_phone: '031-777-1122',
      kakao_url: '',
      naver_map_url: '',
      business_hours_text: '평일 14:00 - 20:00',
      instagram_url: '',
      blog_url: '',
      youtube_url: '',
      hero_image_url: '',
      programs: [
        { title: '초등 영어 A반', description: '게임으로 익히는 기초 어휘', badge: '초등' },
        { title: '중등 영어 B반', description: '문법과 독해를 함께', badge: '중등' },
      ],
    },
    28 * DAY
  );

  /* ---------------- CSV 업로드 이력 ---------------- */
  const batches = [
    { id: 'csv_ace_1', academy_id: 'acm_ace', status: 'COMPLETED', filename: 'ace_g1_단어_120문제.csv', game_code: 'GAME-006', total: 120, valid: 120, invalid: 0, dup: 0, imported: 120, source: 'ACADEMY' },
    { id: 'csv_ace_2', academy_id: 'acm_ace', status: 'PARTIAL', filename: 'ace_g1_문장배열_45문제.csv', game_code: 'GAME-004', total: 45, valid: 41, invalid: 3, dup: 1, imported: 41, source: 'ACADEMY' },
    { id: 'csv_hq_1', academy_id: null, status: 'COMPLETED', filename: 'hq_global_단어_300문제.csv', game_code: 'GAME-001', total: 300, valid: 300, invalid: 0, dup: 0, imported: 300, source: 'HEADQUARTERS' },
  ];
  batches.forEach((b, i) => {
    push(
      'CSVUploadBatch',
      {
        id: b.id,
        academy_id: b.academy_id,
        uploaded_by: b.source === 'ACADEMY' ? 'u_owner_ace' : 'u_hq_admin',
        uploaded_role: b.source === 'ACADEMY' ? 'ACADEMY_OWNER' : 'HQ_SUPER_ADMIN',
        source: b.source,
        filename: b.filename,
        file_url: '',
        file_size: b.total * 120,
        game_code: b.game_code,
        question_type: '',
        total_rows: b.total,
        valid_rows: b.valid,
        invalid_rows: b.invalid,
        duplicate_rows: b.dup,
        imported_rows: b.imported,
        status: b.status,
        preview_data: null,
        error_summary: b.status === 'PARTIAL' ? '3개 행 형식 오류, 1개 중복' : null,
        completed_at: new Date(nowMs - (5 - i) * DAY).toISOString(),
      },
      (5 - i) * DAY
    );
  });

  ['분사구문 extra_data 누락', 'options 4개 미만', '알 수 없는 game_code'].forEach((msg, i) => {
    push(
      'CSVUploadError',
      {
        id: `csve_${i + 1}`,
        batch_id: 'csv_ace_2',
        row_number: 12 + i * 7,
        column_name: i === 0 ? 'extra_data' : i === 1 ? 'option_4' : 'game_code',
        error_type: i === 0 ? 'INVALID_EXTRA_DATA' : i === 1 ? 'INVALID_OPTION' : 'INVALID_GAME',
        error_message: msg,
        raw_data: 'GAME-004,SENTENCE_ORDER,샘플 문장,샘플,,',
      },
      4 * DAY
    );
  });

  /* ---------------- 상담 문의 ---------------- */
  const inquiries = [
    ['송파 키즈 영어', '이현정', '010-2244-1188', 'lee@example.com', '30~50명', '게임 학습 도입 상담을 받고 싶습니다. 학원 설명회 일정 문의드려요.', 'NEW', 1],
    ['분당 리딩어학원', '정민수', '010-8899-2200', 'jung@example.com', '50~100명', '다른 학원에서도 사용할 수 있는지, 요금제 문의드립니다.', 'CONTACTED', 3],
    ['일산 초등 영어', '한지원', '010-3311-7788', 'han@example.com', '10~30명', '학생 출석 관리를 게임 학습으로 자동화할 수 있나요?', 'NEW', 0.4],
    ['대전 튼튼영어', '오세훈', '010-5566-3344', 'oh@example.com', '100명 이상', '지점 3개를 함께 운영하려고 합니다. 본사 대시보드 궁금합니다.', 'CLOSED', 8],
  ];
  inquiries.forEach((row, i) => {
    push(
      'ContactInquiry',
      {
        id: `inq_${i + 1}`,
        academy_name: row[0],
        contact_name: row[1],
        phone: row[2],
        email: row[3],
        student_count: row[4],
        message: row[5],
        status: row[6],
      },
      row[7] * DAY
    );
  });

  /* ---------------- 감사 로그 ---------------- */
  const actorFor = (academyId) => {
    if (academyId === 'acm_ace') return { user_id: 'u_owner_ace', email: 'owner@ace-english.kr', role: 'ACADEMY_OWNER' };
    if (academyId === 'acm_yg1') return { user_id: 'u_owner_yg1', email: 'owner@younggo1.kr', role: 'ACADEMY_OWNER' };
    if (academyId === 'acm_yg2') return { user_id: 'u_owner_yg2', email: 'owner@younggo2.kr', role: 'ACADEMY_OWNER' };
    return { user_id: 'u_hq_admin', email: 'hq@playon.kr', role: 'HQ_SUPER_ADMIN' };
  };

  for (let i = 0; i < 34; i += 1) {
    const academy = academies[i % academies.length];
    const action = AUDIT_ACTIONS[i % AUDIT_ACTIONS.length];
    const actor = actorFor(i % 5 === 0 ? null : academy.id);
    push(
      'AuditLog',
      {
        id: `log_${String(i + 1).padStart(3, '0')}`,
        actor_user_id: actor.user_id,
        actor_email: actor.email,
        actor_role: actor.role,
        action: action[0],
        target_type: action[1],
        target_id: `${action[1].toLowerCase()}_${i + 1}`,
        target_label: `${action[2]} · ${academy.academy_name}`,
        academy_id: academy.id,
        before_data: null,
        after_data: { note: action[2] },
        metadata: { source: 'demo-seed' },
      },
      Math.floor(rand() * 6 * DAY) + 1800000
    );
  }

  return db;
}
