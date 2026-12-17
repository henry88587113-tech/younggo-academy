/**
 * koreanWebzine.js — 코리언클릭 국제교육원 '웹진(Webzine)' 형태 한국어 교재
 *
 * 왜 웹진인가
 *  · 기존 교재는 한글 낱자(ㄱ·ㄴ·ㅏ)를 카드 한 장씩 보는 방식이라, 외국인 왕초보가
 *    "글자를 하나씩 외우는 숙제"로 느끼고 흥미를 잃었다. (성헌님 2026-12-17 지시)
 *  · 그래서 초급·중급 **수준별 단원(unit)** 안에 읽기 글 · 예문 · 발음 · 핵심 표현을
 *    한 편의 웹진 기사처럼 묶었다. 단원 하나를 읽고 → 이해 확인 3문제를 통과해야
 *    `✅ 예습 완료`가 찍힌다. (스크롤만 내리고 넘기는 꼼수 방지)
 *
 * 구조
 *   unit.level      'beginner' | 'intermediate'  (초급반 · 중급반)
 *   unit.blocks     읽기 글 조각 — lead | section | example | phrase | tip
 *   unit.cards      이 단원에서 함께 보는 교재 카드 id (src/data/koreanCourse.js 의 items)
 *   unit.check      이해 확인 3문제 — answer 는 options 의 index
 *
 * 이 파일은 화면·qa-gate·서버 집계가 함께 읽는다. (값을 고치면 한 곳만 고친다)
 */

export const KOREAN_LEVELS = {
  beginner: {
    id: 'beginner',
    label: '초급반',
    label_en: 'Beginner',
    slot: '목요일 1교시',
    slot_en: 'Thursday · Period 1',
    time: '20:00 ~ 21:00 (KST)',
    time_en: '20:00–21:00 (KST)',
    emoji: '🌱',
    color: '#0E7490',
    soft: '#ECFEFF',
    desc: '한글을 처음 배우는 반 — 글자를 읽고, 첫 문장을 말합니다.',
    desc_en: 'For first-time learners: read Hangul and say your first sentences.',
  },
  intermediate: {
    id: 'intermediate',
    label: '중급반',
    label_en: 'Intermediate',
    slot: '목요일 2교시',
    slot_en: 'Thursday · Period 2',
    time: '21:00 ~ 22:00 (KST)',
    time_en: '21:00–22:00 (KST)',
    emoji: '🚀',
    color: '#B4232A',
    soft: '#FFF5F2',
    desc: '읽고 말할 수 있는 반 — 시제와 문장을 넓혀 회화로 이어 갑니다.',
    desc_en: 'For learners who can read: tenses, patterns and real conversation.',
  },
};

export const KOREAN_UNITS = [
  /* ───────────────────────────── 초급반 ───────────────────────────── */
  {
    id: 'b1',
    level: 'beginner',
    no: 1,
    emoji: '가',
    title: '한글 첫소리 — 모음과 자음',
    title_en: 'First sounds: vowels & consonants',
    summary: '소리를 먼저 익히고, 그 소리가 글자가 되는 순서로 읽습니다.',
    summary_en: 'Hear the sound first, then meet the letter that carries it.',
    minutes: 10,
    goals: ['기본 모음 6개를 소리로 구별한다', '자음 6개의 소리를 안다', '내 이름을 한글로 읽어 본다'],
    blocks: [
      {
        type: 'lead',
        text: '한글은 "소리 나는 대로 글자가 되는" 문자입니다. 오늘은 모음 ㅏ·ㅓ·ㅗ·ㅜ·ㅡ·ㅣ와 자음 ㄱ·ㄴ·ㅁ·ㅅ·ㅇ·ㅎ만 익히면, 그 조합으로 이미 36개의 글자를 읽을 수 있습니다.',
        text_en: 'Hangul is a sound-based alphabet. With six vowels and six consonants you can already read dozens of syllables.',
      },
      {
        type: 'section',
        h: '① 모음은 입 모양이다',
        p: 'ㅏ는 입을 크게 벌려 "아", ㅓ는 힘을 빼고 "어", ㅗ는 입술을 동그랗게 "오", ㅜ는 입술을 앞으로 "우", ㅡ는 입술을 옆으로 편평하게 "으", ㅣ는 "이" 입니다. 소리를 내면서 입 모양을 거울로 보면 훨씬 빨리 익습니다.',
        p_en: 'Each vowel is a mouth shape. Say them aloud while watching your mouth in a mirror.',
      },
      { type: 'example', ko: '아 · 어 · 오 · 우 · 으 · 이', rom: 'a · eo · o · u · eu · i', en: 'The six basic vowels, in order.' },
      {
        type: 'section',
        h: '② 자음은 소리가 나는 자리',
        p: 'ㄱ은 목 뒤에서(기역), ㄴ은 혀끝이 잇몸에(니은), ㅁ은 두 입술을 닫아(미음), ㅅ은 이 사이로(시옷), ㅇ은 목을 열어(이응), ㅎ은 숨을 내쉬며(히읗) 냅니다. 글자 이름과 실제 소리가 조금 다르니, 이름은 "찾는 이름", 소리는 "말할 때 소리"로 나눠 기억하세요.',
        p_en: 'Consonants are named differently from how they sound. Learn the name to find the letter and the sound to speak it.',
      },
      { type: 'example', ko: '이응은 앞에서 소리가 없어요 — 아, 이', rom: 'ieung is silent at the start — a, i', en: 'ㅇ at the beginning of a syllable makes no sound; it holds the vowel.' },
      {
        type: 'tip',
        text: '수업 전에 이 단원만 읽어도 첫 수업에서 "내 이름 쓰기"를 바로 합니다. 이름을 한글로 적어 오면 1교시 시작이 훨씬 즐겁습니다.',
      },
    ],
    cards: ['hg-01', 'hg-02', 'hg-05', 'hg-07', 'hg-08', 'hg-10', 'hg-11', 'hg-12', 'hg-13', 'hg-14', 'hg-15', 'hg-16'],
    check: [
      {
        q: 'ㅏ 는 어떻게 읽나요?',
        q_en: 'How do you read ㅏ?',
        options: ['아 (a)', '오 (o)', '이 (i)', '우 (u)'],
        answer: 0,
        why: 'ㅏ는 입을 크게 벌려 "아"라고 읽습니다.',
      },
      {
        q: '단어 앞에 오면 소리가 나지 않는 글자는?',
        q_en: 'Which letter is silent at the start of a syllable?',
        options: ['ㅇ (이응)', 'ㅁ (미음)', 'ㅅ (시옷)', 'ㅎ (히읗)'],
        answer: 0,
        why: 'ㅇ은 첫소리에서는 자리를 채우기만 하고 소리가 없습니다. (아 = a)',
      },
      {
        q: '"ㅁ" 의 소리는?',
        q_en: 'What sound does ㅁ make?',
        options: ['m (미음)', 'n (니은)', 'g (기역)', 's (시옷)'],
        answer: 0,
        why: 'ㅁ은 두 입술을 닫고 내는 m 소리입니다. (마 = ma)',
      },
    ],
  },
  {
    id: 'b2',
    level: 'beginner',
    no: 2,
    emoji: '나',
    title: '첫 글자 읽기 — 가 · 나 · 다, 그리고 인사',
    title_en: 'Reading your first syllables — and saying hello',
    summary: '자음과 모음을 합쳐 첫 글자를 읽고, 첫 인사말을 통째로 익힙니다.',
    summary_en: 'Combine consonant + vowel, then learn your first real phrases.',
    minutes: 10,
    goals: ['가·나·다를 읽고 뜻을 안다', '안녕하세요 · 감사합니다를 말한다', '내 이름을 소개하는 한 문장을 만든다'],
    blocks: [
      {
        type: 'lead',
        text: '자음 + 모음 = 글자 한 칸. ㄱ + ㅏ = 가(ga), ㄴ + ㅏ = 나(na), ㄷ + ㅏ = 다(da). 오늘부터는 글자가 아니라 "말"을 읽습니다.',
        text_en: 'consonant + vowel = one block. Today you stop reading letters and start reading words.',
      },
      {
        type: 'section',
        h: '① 글자 세 칸으로 문장이 된다',
        p: '가다(to go) · 나(I/me) · 다(all)는 첫 수업에서 가장 먼저 만나는 글자입니다. 여기에 인사말 두 개만 더하면 첫 대화가 완성됩니다.',
      },
      { type: 'phrase', ko: '안녕하세요', rom: 'annyeonghaseyo', en: 'Hello', note: '하루 중 언제나 씁니다.' },
      { type: 'phrase', ko: '감사합니다', rom: 'gamsahamnida', en: 'Thank you', note: '받은 것에 대한 가장 정중한 인사.' },
      {
        type: 'section',
        h: '② 내 이름 소개하기',
        p: '제 이름은 ___이에요 / 예요. 이름 끝에 받침이 있으면 "이에요", 없으면 "예요"를 붙입니다. 이 한 문장이면 처음 만난 사람과 바로 이야기가 시작됩니다.',
        p_en: 'My name is ___. Use 이에요 after a final consonant, 예요 after a vowel.',
      },
      { type: 'example', ko: '제 이름은 리나예요.', rom: 'je ireumeun Rina-yeyo.', en: 'My name is Rina.' },
      { type: 'example', ko: '제 이름은 하산이에요.', rom: 'je ireumeun Hasan-ieyo.', en: 'My name is Hasan.' },
      {
        type: 'tip',
        text: '인사는 통째로 외우면 됩니다. 문법을 알기 전에 소리부터 입에 붙이면, 첫 수업에서 바로 눈이 마주칩니다.',
      },
    ],
    cards: ['hg-17', 'hg-18', 'hg-19', 'hg-20', 'wd-01', 'wd-02', 'wd-16', 'wd-17'],
    check: [
      {
        q: '"나" 는 무슨 뜻일까요?',
        q_en: 'What does 나 mean?',
        options: ['I / me', 'you', 'all', 'to go'],
        answer: 0,
        why: '나 = I / me. ㄴ + ㅏ 로 만든 글자입니다.',
      },
      {
        q: '아침에 만난 선생님께 하는 인사는?',
        q_en: 'What do you say when you meet your teacher?',
        options: ['안녕하세요', '감사합니다', '제 이름은 리나예요', '물'],
        answer: 0,
        why: '안녕하세요(Hello)는 하루 중 언제나 쓰는 첫 인사입니다.',
      },
      {
        q: '이름이 "하산"일 때 알맞은 문장은?',
        q_en: 'Which sentence is correct for the name "Hasan"?',
        options: ['제 이름은 하산이에요.', '제 이름은 하산예요.', '제 이름은 하산입니다요.', '제 이름은 하산이요.'],
        answer: 0,
        why: '받침(ㄴ)이 있으므로 "이에요"를 붙입니다.',
      },
    ],
  },
  {
    id: 'b3',
    level: 'beginner',
    no: 3,
    emoji: '숫',
    title: '숫자 — 고유어와 한자어',
    title_en: 'Numbers — native and Sino-Korean',
    summary: '물건을 셀 때와 돈·시간을 말할 때 쓰는 숫자가 다릅니다.',
    summary_en: 'Korean uses two number systems: one for counting things, one for money, dates and minutes.',
    minutes: 12,
    goals: ['하나~열을 센다', '일~십을 읽는다', '몇 시·몇 분을 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '한국어에는 숫자가 두 벌 있습니다. 사람·물건을 셀 때는 고유어(하나·둘·셋), 돈·날짜·전화번호·분은 한자어(일·이·삼)를 씁니다. 시(hour)는 고유어, 분(minute)은 한자어라서 한 문장에 두 벌이 함께 나옵니다.',
        text_en: 'Native numbers count things; Sino numbers handle money, dates and minutes. Hours use native, minutes use Sino.',
      },
      {
        type: 'section',
        h: '① 고유어 — 세는 말',
        p: '하나 · 둘 · 셋 · 넷 … 열. 물건 앞에서는 "한 개, 두 개, 세 개"처럼 모양이 조금 바뀝니다. 사과 세 개, 친구 두 명처럼 셉니다.',
      },
      { type: 'example', ko: '사과 세 개 주세요.', rom: 'sagwa se gae juseyo.', en: 'Three apples, please.' },
      {
        type: 'section',
        h: '② 한자어 — 돈·날짜·시간',
        p: '일 · 이 · 삼 … 십. 2026년은 "이천이십육 년", 3,000원은 "삼천 원"입니다. 전화번호도 한 자리씩 한자어로 읽습니다.',
      },
      { type: 'example', ko: '삼천 원이에요.', rom: 'samcheon won-ieyo.', en: 'It is 3,000 won.' },
      { type: 'example', ko: '지금은 세 시 삼십 분이에요.', rom: 'jigeumeun se si samsip bun-ieyo.', en: 'It is 3:30 now.' },
      {
        type: 'tip',
        text: '시는 고유어(한 시·두 시·세 시), 분은 한자어(십 분·삼십 분)라고만 기억하면 절반은 끝납니다.',
      },
    ],
    cards: ['nm-01', 'nm-03', 'nm-05', 'nm-10', 'nm-11', 'nm-13', 'nm-20', 'dt-14', 'dt-15', 'dt-16'],
    check: [
      {
        q: '"열" 은 숫자 몇일까요?',
        q_en: 'What number is 열?',
        options: ['10', '5', '7', '100'],
        answer: 0,
        why: '열 = ten (native). 고유어 숫자의 10입니다.',
      },
      {
        q: '돈 3,000원을 읽으면?',
        q_en: 'How do you read 3,000 won?',
        options: ['삼천 원', '세천 원', '셋천 원', '삼 세 원'],
        answer: 0,
        why: '돈은 한자어로 읽습니다 — 삼천 원.',
      },
      {
        q: '"세 시" 에서 "세" 는 어느 숫자일까요?',
        q_en: 'In "세 시" (three o’clock), which number system is 세?',
        options: ['고유어 (셋이 세로 바뀜)', '한자어 (삼)', '영어 three', '숫자가 아님'],
        answer: 0,
        why: '시(hour)는 고유어를 씁니다. 셋 → 세 시.',
      },
    ],
  },
  {
    id: 'b4',
    level: 'beginner',
    no: 4,
    emoji: '목',
    title: '요일과 시간 — 우리 수업은 목요일',
    title_en: 'Days & time — class is on Thursday',
    summary: '요일 이름과 오늘·내일·어제를 익혀 수업 시간을 말합니다.',
    summary_en: 'Learn the days of the week so you can say when class is.',
    minutes: 10,
    goals: ['월~일을 읽는다', '오늘·내일·어제를 쓴다', '"목요일 세 시에 수업이 있어요"를 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '요일 이름은 한자어입니다 — 월(달) · 화(불) · 수(물) · 목(나무) · 금(쇠) · 토(흙) · 일(해). 뜻을 알면 외우기 쉽습니다. 코리언클릭 수업은 목요일, 초급은 1교시, 중급은 2교시입니다.',
        text_en: 'Each day name carries an element: moon, fire, water, wood, metal, earth, sun. Our class is on Thursday.',
      },
      {
        type: 'section',
        h: '① 오늘 · 내일 · 어제',
        p: '시간을 말할 때 가장 많이 쓰는 세 단어입니다. "오늘 목요일이에요"처럼 요일과 함께 쓰면 바로 문장이 됩니다.',
      },
      { type: 'example', ko: '오늘은 목요일이에요.', rom: 'oneureun mogyoireyo.', en: 'Today is Thursday.' },
      { type: 'example', ko: '내일 수업이 있어요.', rom: 'naeil sueobi isseoyo.', en: 'I have class tomorrow.' },
      {
        type: 'section',
        h: '② 수업 시간 말하기',
        p: '"시간에"는 때를 나타내는 말입니다. 목요일 세 시에 수업이 있어요 = I have class at 3 on Thursday.',
      },
      { type: 'phrase', ko: '목요일 세 시에 수업이 있어요.', rom: 'mogyoil se sie sueobi isseoyo.', en: 'I have class at 3 o’clock on Thursday.', note: '초급반은 1교시, 중급반은 2교시에 만납니다.' },
      {
        type: 'tip',
        text: '수업 전날 "내일 수업이 있어요"를 소리 내어 말해 보세요. 예습 알림을 스스로 만드는 가장 좋은 방법입니다.',
      },
    ],
    cards: ['dt-01', 'dt-04', 'dt-07', 'dt-08', 'dt-09', 'dt-10', 'dt-11', 'dt-13', 'dt-14', 'dt-16'],
    check: [
      {
        q: '"목요일" 은 영어로?',
        q_en: 'What day is 목요일?',
        options: ['Thursday', 'Tuesday', 'Friday', 'Monday'],
        answer: 0,
        why: '목(나무) + 요일 — Thursday입니다. 우리 수업이 있는 날!',
      },
      {
        q: '"어제" 의 뜻은?',
        q_en: 'What does 어제 mean?',
        options: ['yesterday', 'today', 'tomorrow', 'morning'],
        answer: 0,
        why: '어제 = yesterday. 오늘 = today, 내일 = tomorrow.',
      },
      {
        q: '"목요일 세 시에 수업이 있어요" 의 뜻은?',
        q_en: 'What does this sentence mean?',
        options: [
          'I have class at 3 o’clock on Thursday.',
          'I have class at 3 o’clock on Tuesday.',
          'There is no class on Thursday.',
          'Class is at 4 o’clock on Thursday.',
        ],
        answer: 0,
        why: '목요일(Thursday) + 세 시(3 o’clock) + 수업이 있어요(I have class).',
      },
    ],
  },

  /* ───────────────────────────── 중급반 ───────────────────────────── */
  {
    id: 'i1',
    level: 'intermediate',
    no: 1,
    emoji: '색',
    title: '색과 사물 — 이거 빨간색이에요',
    title_en: 'Colors & things — "this is red"',
    summary: '색 이름 + 지시말로 첫 문장을 바로 만듭니다.',
    summary_en: 'Color words plus "this/that" make your first full sentences.',
    minutes: 10,
    goals: ['색 이름 8개를 말한다', '이거·그거·저거를 구별한다', '사물의 색을 설명한다'],
    blocks: [
      {
        type: 'lead',
        text: '색은 문장을 가장 빨리 만드는 재료입니다. "이거 빨간색이에요"는 단어 세 개로 끝나는 완전한 문장이고, 물건을 가리키는 말(이거·그거·저거)만 바꾸면 바로 응용됩니다.',
        text_en: 'Colors are the fastest way to a full sentence: "this is red".',
      },
      {
        type: 'section',
        h: '① 가까운 것부터',
        p: '이거 = this (가까이) / 그거 = that (조금 멀리) / 저거 = that over there (아주 멀리). 손가락으로 가리키는 거리라고 생각하면 됩니다.',
      },
      { type: 'example', ko: '이거 빨간색이에요.', rom: 'igeo ppalgansaegieyo.', en: 'This is red.' },
      { type: 'example', ko: '저거 무슨 색이에요?', rom: 'jeogeo museun saegieyo?', en: 'What color is that over there?' },
      {
        type: 'section',
        h: '② 색 이름은 "빛깔 + 색"',
        p: '빨강 → 빨간색, 파랑 → 파란색, 노랑 → 노란색처럼 뒤에 "색"을 붙이면 그대로 색 이름이 됩니다. 검은색·흰색은 예외로 통째로 외웁니다.',
      },
      { type: 'phrase', ko: '무슨 색 좋아해요?', rom: 'museun saek joahaeyo?', en: 'What color do you like?' },
      {
        type: 'tip',
        text: '수업에서 쓰는 색 카드를 준비해 오면, 1시간 안에 "이거 무슨 색이에요?" 게임을 바로 할 수 있습니다.',
      },
    ],
    cards: ['cl-01', 'cl-02', 'cl-03', 'cl-04', 'cl-05', 'cl-06', 'cl-08', 'cl-15', 'wd-07', 'wd-08'],
    check: [
      {
        q: '"파란색" 은 무슨 색일까요?',
        q_en: 'What color is 파란색?',
        options: ['blue', 'green', 'yellow', 'black'],
        answer: 0,
        why: '파랑 + 색 = 파란색(blue).',
      },
      {
        q: '아주 멀리 있는 것을 가리키는 말은?',
        q_en: 'Which word points at something far away?',
        options: ['저거', '이거', '그거', '무슨'],
        answer: 0,
        why: '이거(가까이) · 그거(조금 멀리) · 저거(아주 멀리).',
      },
      {
        q: '"이거 무슨 색이에요?" 에 알맞은 대답은?',
        q_en: 'Which is a natural answer?',
        options: ['빨간색이에요.', '빨간색 좋아해요.', '이거 색이에요.', '네, 색이에요.'],
        answer: 0,
        why: '색을 묻는 질문에는 "___색이에요"로 답합니다.',
      },
    ],
  },
  {
    id: 'i2',
    level: 'intermediate',
    no: 2,
    emoji: '말',
    title: '매일 쓰는 단어 — 사물과 사람',
    title_en: 'Everyday words — things and people',
    summary: '첫 대화에 반드시 나오는 17마디를 문장 속에서 익힙니다.',
    summary_en: 'The 17 words that appear in every first conversation, used in sentences.',
    minutes: 12,
    goals: ['기초 단어 12개를 문장에 넣어 말한다', '이름·직업을 소개한다', '사랑·친구 같은 감정 단어를 쓴다'],
    blocks: [
      {
        type: 'lead',
        text: '단어를 따로 외우면 금방 잊습니다. 오늘은 "사람 · 장소 · 사물" 세 묶음으로 나눠, 각 단어를 한 문장에 넣어 읽습니다.',
        text_en: 'Words stick when they live inside a sentence. Read each word inside one line.',
      },
      {
        type: 'section',
        h: '① 사람',
        p: '사람 · 친구 · 선생님 · 학생 · 이름. 자기소개는 이 다섯 단어로 거의 끝납니다.',
      },
      { type: 'example', ko: '저는 학생이에요. 친구는 선생님이에요.', rom: 'jeoneun haksaengieyo. chinguneun seonsaengnimieyo.', en: 'I am a student. My friend is a teacher.' },
      {
        type: 'section',
        h: '② 장소와 사물',
        p: '집 · 학교 · 책 · 물 · 밥 · 돈 · 고양이 · 강아지. 장소에는 "에"를 붙여 "학교에 가요"처럼 씁니다.',
      },
      { type: 'example', ko: '학교에 가요. 집에서 밥을 먹어요.', rom: 'hakgyoe gayo. jibeseo babeul meogeoyo.', en: 'I go to school. I eat at home.' },
      { type: 'phrase', ko: '만나서 반가워요.', rom: 'mannaseo bangawoyo.', en: 'Nice to meet you.', note: '처음 만난 사람에게 쓰는 인사.' },
      {
        type: 'tip',
        text: '단어 10개를 외우는 것보다, 3개를 넣은 문장 3개를 말하는 편이 회화에 훨씬 빨리 붙습니다.',
      },
    ],
    cards: ['wd-01', 'wd-02', 'wd-03', 'wd-04', 'wd-05', 'wd-06', 'wd-07', 'wd-08', 'wd-11', 'wd-13', 'wd-14', 'wd-15'],
    check: [
      {
        q: '"학교" 는 어디일까요?',
        q_en: 'What is 학교?',
        options: ['school', 'house', 'friend', 'money'],
        answer: 0,
        why: '학교 = school. 장소를 나타내는 기본 단어입니다.',
      },
      {
        q: '"저는 학생이에요" 의 뜻은?',
        q_en: 'What does 저는 학생이에요 mean?',
        options: ['I am a student.', 'I am a teacher.', 'This is a school.', 'I go to school.'],
        answer: 0,
        why: '저는(I) + 학생(student) + 이에요(am).',
      },
      {
        q: '처음 만난 사람에게 하는 인사는?',
        q_en: 'Which greeting fits a first meeting?',
        options: ['만나서 반가워요.', '안녕히 가세요.', '맛있어요.', '얼마예요?'],
        answer: 0,
        why: '만나서 반가워요 = Nice to meet you.',
      },
    ],
  },
  {
    id: 'i3',
    level: 'intermediate',
    no: 3,
    emoji: '동',
    title: '동사 — 현재와 과거',
    title_en: 'Verbs — present & past',
    summary: '가다·먹다·하다·보다·자다를 현재와 과거로 말합니다.',
    summary_en: 'Five core verbs in the present and past tense.',
    minutes: 12,
    goals: ['동사 기본형 5개를 안다', '과거형 -았/었어요를 만든다', '어제 한 일을 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '동사는 문장의 심장입니다. 기본형(가다·먹다)은 사전에 있는 모양이고, 실제 대화에서는 "가요 · 먹어요"처럼 바꿔 씁니다. 과거는 모음에 따라 -았어요 / -었어요를 붙입니다.',
        text_en: 'Dictionary forms end in 다; in speech they change. Past tense adds -았/었어요.',
      },
      {
        type: 'section',
        h: '① 현재 — 지금 하는 일',
        p: '가다 → 가요, 먹다 → 먹어요, 하다 → 해요, 보다 → 봐요, 자다 → 자요. 규칙이 조금씩 다르니 소리로 익히는 편이 빠릅니다.',
      },
      { type: 'example', ko: '저는 아침에 밥을 먹어요.', rom: 'jeoneun achime babeul meogeoyo.', en: 'I eat breakfast in the morning.' },
      {
        type: 'section',
        h: '② 과거 — 이미 한 일',
        p: 'ㅏ·ㅗ 모음 뒤에는 -았어요(가다 → 갔어요), 그 밖의 모음 뒤에는 -었어요(먹다 → 먹었어요). 하다 동사는 했어요가 됩니다.',
      },
      { type: 'example', ko: '어제 친구를 만났어요.', rom: 'eoje chingureul mannasseoyo.', en: 'I met a friend yesterday.' },
      { type: 'phrase', ko: '주말에 뭐 했어요?', rom: 'jumare mwo haesseoyo?', en: 'What did you do on the weekend?', note: '월요일 첫 질문으로 자주 씁니다.' },
      {
        type: 'tip',
        text: '과거형은 "이미 끝난 일"에만 씁니다. 오늘 한 일을 말할 때도 끝났으면 과거형입니다.',
      },
    ],
    cards: ['vb-01', 'vb-02', 'vb-04', 'vb-05', 'vb-07', 'vb-08', 'vb-10', 'vb-11', 'vb-13', 'vb-14'],
    check: [
      {
        q: '"먹다" 의 과거형은?',
        q_en: 'What is the past form of 먹다?',
        options: ['먹었어요', '먹어요', '먹을 거예요', '먹다요'],
        answer: 0,
        why: 'ㅓ 뒤에는 -었어요 → 먹었어요 (ate).',
      },
      {
        q: '"갔어요" 의 기본형은?',
        q_en: 'Which dictionary form matches 갔어요?',
        options: ['가다', '오다', '보다', '자다'],
        answer: 0,
        why: '가다 → 갔어요 (went).',
      },
      {
        q: '"어제 친구를 만났어요" 는 언제 일인가요?',
        q_en: 'When did the meeting happen?',
        options: ['어제 (yesterday)', '오늘 (today)', '내일 (tomorrow)', '지금 (now)'],
        answer: 0,
        why: '어제 = yesterday. 과거형 만났어요와 함께 쓰였습니다.',
      },
    ],
  },
  {
    id: 'i4',
    level: 'intermediate',
    no: 4,
    emoji: '문',
    title: '미래와 문장 넓히기',
    title_en: 'Future & longer sentences',
    summary: '-을/ㄹ 거예요로 계획을 말하고, 이유·시간을 붙여 문장을 늘립니다.',
    summary_en: 'Talk about plans with -을/ㄹ 거예요 and extend sentences with time and reason.',
    minutes: 12,
    goals: ['미래형 -을/ㄹ 거예요를 만든다', '시간 표현을 문장 앞에 붙인다', '계획을 묻고 답한다'],
    blocks: [
      {
        type: 'lead',
        text: '미래는 "-을 거예요 / -ㄹ 거예요"입니다. 받침이 있으면 -을 거예요(먹을 거예요), 없으면 -ㄹ 거예요(갈 거예요). 계획·약속·예측에 모두 씁니다.',
        text_en: 'Future: -을/ㄹ 거예요. Plans, promises and predictions all use it.',
      },
      {
        type: 'section',
        h: '① 계획 말하기',
        p: '내일 · 다음 주 · 주말 같은 시간 표현을 문장 앞에 두면 훨씬 자연스럽습니다.',
      },
      { type: 'example', ko: '내일 학교에 갈 거예요.', rom: 'naeil hakgyoe gal geoyeyo.', en: 'I will go to school tomorrow.' },
      { type: 'example', ko: '주말에 뭐 할 거예요?', rom: 'jumare mwo hal geoyeyo?', en: 'What will you do on the weekend?' },
      {
        type: 'section',
        h: '② 이유와 함께 말하기',
        p: '"왜냐하면"은 이유를 붙일 때 씁니다. 짧은 문장 두 개를 이어 주면 대화가 길어집니다.',
      },
      { type: 'phrase', ko: '한국어를 배울 거예요. 왜냐하면 한국 친구가 있어요.', rom: 'hangugeoreul baeul geoyeyo. waenyahamyeon hanguk chinguga isseoyo.', en: 'I will learn Korean because I have a Korean friend.' },
      {
        type: 'tip',
        text: '다음 수업에서 "이번 주에 뭐 할 거예요?"를 서로 물어보세요. 미래형이 입에 붙는 가장 빠른 연습입니다.',
      },
    ],
    cards: ['vb-03', 'vb-06', 'vb-09', 'vb-12', 'vb-15', 'dt-08', 'dt-09', 'dt-04'],
    check: [
      {
        q: '"가다" 의 미래형은?',
        q_en: 'What is the future form of 가다?',
        options: ['갈 거예요', '갔어요', '가요', '가다요'],
        answer: 0,
        why: '받침이 없으므로 -ㄹ 거예요 → 갈 거예요 (will go).',
      },
      {
        q: '"먹다" 의 미래형은?',
        q_en: 'What is the future form of 먹다?',
        options: ['먹을 거예요', '먹었어요', '먹어요', '먹다'],
        answer: 0,
        why: '받침(ㄱ)이 있으므로 -을 거예요 → 먹을 거예요.',
      },
      {
        q: '"왜냐하면" 은 어떤 말일까요?',
        q_en: 'What does 왜냐하면 do?',
        options: ['이유를 붙인다 (because)', '시간을 말한다 (when)', '장소를 말한다 (where)', '부정한다 (not)'],
        answer: 0,
        why: '왜냐하면 = because. 뒤에 이유 문장이 옵니다.',
      },
    ],
  },
];

/** 단원 하나 */
export function getKoreanUnit(unitId) {
  return KOREAN_UNITS.find((u) => u.id === unitId) || null;
}

/** 반(초급·중급)에 배정된 단원 */
export function unitsForLevel(level) {
  const id = KOREAN_LEVELS[level] ? level : 'beginner';
  return KOREAN_UNITS.filter((u) => u.level === id);
}

/** 반별 통계 */
export function koreanWebzineStats() {
  const perLevel = { beginner: { units: 0, cards: 0, checks: 0 }, intermediate: { units: 0, cards: 0, checks: 0 } };
  for (const unit of KOREAN_UNITS) {
    const bucket = perLevel[unit.level];
    if (!bucket) continue;
    bucket.units += 1;
    bucket.cards += unit.cards.length;
    bucket.checks += unit.check.length;
  }
  return { total: KOREAN_UNITS.length, perLevel };
}

/**
 * 이해 확인 문항을 화면이 쓰는 모양으로 바꾼다.
 *  - 정답이 늘 첫 번째 보기에 오면 찍어도 맞으므로, 단원 id 로 만든 고정 순서로 보기를 섞는다.
 *    (같은 단원·같은 문항이면 언제 열어도 같은 순서 — 저장·검사가 흔들리지 않는다)
 */
export function unitCheckQuestions(unit) {
  if (!unit) return [];
  return unit.check.map((q, i) => {
    const options = [...q.options];
    const seed = `${unit.id}-c${i + 1}`.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100000, 7);
    for (let k = options.length - 1; k > 0; k -= 1) {
      const j = (seed + k * 37 + i * 11) % (k + 1);
      [options[k], options[j]] = [options[j], options[k]];
    }
    const answer = q.options[q.answer];
    return {
      id: `${unit.id}-c${i + 1}`,
      unit_id: unit.id,
      q: q.q,
      q_en: q.q_en || '',
      options,
      answer,
      answerIndex: options.indexOf(answer),
      why: q.why || '',
    };
  });
}

/** 단원의 교재 카드 id 모음 */
export function unitCardIds(unit) {
  return unit ? [...unit.cards] : [];
}
