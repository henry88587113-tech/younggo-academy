/**
 * koreanWebzine.js — 코리언클릭 국제교육원 '카드형 웹진' 한국어 교재 (초보 1~5 · 중급 1~5)
 *
 * 왜 카드형 웹진인가
 *  · 성헌님이 보내 주신 참고 이미지 4장(자연&날씨 20단어 · 쉬운 한국어 51문장 · 한글 자모 결합표 ·
 *    일상 장소 20단어)처럼, 번호 배지 + 파스텔 카드 + 큰 한글 + 로마자 + 색 알약 뜻 태그로
 *    보여 주면 왕초보도 첫 화면에서 바로 읽고 따라 말할 수 있다. (2026-12-18 지시)
 *  · 단원 하나 = 읽기 글(웹진 기사) + 카드 판(포스터) + 이해 확인 3문제.
 *    카드 판을 소리로 듣고, 3문제를 모두 맞혀야 `✅ 예습 완료`가 찍힌다. (스크롤만 내리는 꼼수 방지)
 *
 * 구조 (딱 10단계 — 초급반 5 + 중급반 5)
 *   초보 1 자모음·첫 단어 → 초보 2 기초 단어·필수 문장 → 초보 3 필수 동사
 *   → 초보 4 현재·과거·미래 시제 → 초보 5 부정문·실전 문장
 *   중급 1 TOPIK 어휘·연결어미 → 중급 2 감정·의견 → 중급 3 카페·직장·병원 실전 대화
 *   → 중급 4 뉴스·문화 읽기 → 중급 5 뉘앙스·존댓말/반말
 *
 *   unit.step       '초보 1' … '중급 5'  (학생·원장 화면의 진도 표·대결방 선택에 그대로 쓴다)
 *   unit.blocks     읽기 글 조각 — lead | section | example | phrase | tip
 *                   + 카드 판 — jamo | cards | sentences | verbs | table | dialogue | compare | reading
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
    step_word: '초보',
    step_word_en: 'Starter',
    steps: 5,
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
    step_word: '중급',
    step_word_en: 'Intermediate',
    steps: 5,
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

/* ───────────────────────── 자모 결합표 (초보 1) ───────────────────────── */

/** 기본 모음 10 — 소리와 로마자 */
export const HANGUL_VOWELS = [
  { ko: 'ㅏ', rom: 'a', mouth: '입을 크게 벌려 "아"' },
  { ko: 'ㅑ', rom: 'ya', mouth: '"이"에서 "아"로' },
  { ko: 'ㅓ', rom: 'eo', mouth: '힘을 빼고 "어"' },
  { ko: 'ㅕ', rom: 'yeo', mouth: '"이"에서 "어"로' },
  { ko: 'ㅗ', rom: 'o', mouth: '입술을 동그랗게 "오"' },
  { ko: 'ㅛ', rom: 'yo', mouth: '"이"에서 "오"로' },
  { ko: 'ㅜ', rom: 'u', mouth: '입술을 앞으로 "우"' },
  { ko: 'ㅠ', rom: 'yu', mouth: '"이"에서 "우"로' },
  { ko: 'ㅡ', rom: 'eu', mouth: '입술을 옆으로 "으"' },
  { ko: 'ㅣ', rom: 'i', mouth: '입술을 옆으로 "이"' },
];

/** 기본 자음 14 — 이름과 실제 소리 */
export const HANGUL_CONSONANTS = [
  { ko: 'ㄱ', name: '기역', rom: 'g', sound: 'g / k', emoji: '🔫' },
  { ko: 'ㄴ', name: '니은', rom: 'n', sound: 'n', emoji: '👃' },
  { ko: 'ㄷ', name: '디귿', rom: 'd', sound: 'd / t', emoji: '🚪' },
  { ko: 'ㄹ', name: '리을', rom: 'r', sound: 'r / l', emoji: '🌀' },
  { ko: 'ㅁ', name: '미음', rom: 'm', sound: 'm', emoji: '👄' },
  { ko: 'ㅂ', name: '비읍', rom: 'b', sound: 'b / p', emoji: '🪣' },
  { ko: 'ㅅ', name: '시옷', rom: 's', sound: 's', emoji: '⛰️' },
  { ko: 'ㅇ', name: '이응', rom: '', sound: 'silent / ng', emoji: '⭕' },
  { ko: 'ㅈ', name: '지읒', rom: 'j', sound: 'j', emoji: '🦶' },
  { ko: 'ㅊ', name: '치읓', rom: 'ch', sound: 'ch', emoji: '🎩' },
  { ko: 'ㅋ', name: '키읔', rom: 'k', sound: 'k', emoji: '🔑' },
  { ko: 'ㅌ', name: '티읕', rom: 't', sound: 't', emoji: '🪜' },
  { ko: 'ㅍ', name: '피읖', rom: 'p', sound: 'p', emoji: '🚩' },
  { ko: 'ㅎ', name: '히읗', rom: 'h', sound: 'h', emoji: '🎈' },
];

/** 한글 음절 조합 — 초성 index / 중성 index (유니코드) */
const HANGUL_FIRST = { 'ㄱ': 0, 'ㄴ': 2, 'ㄷ': 3, 'ㄹ': 5, 'ㅁ': 6, 'ㅂ': 7, 'ㅅ': 9, 'ㅇ': 11, 'ㅈ': 12, 'ㅊ': 14, 'ㅋ': 15, 'ㅌ': 16, 'ㅍ': 17, 'ㅎ': 18 };
const HANGUL_MIDDLE = { 'ㅏ': 0, 'ㅑ': 2, 'ㅓ': 4, 'ㅕ': 6, 'ㅗ': 8, 'ㅛ': 12, 'ㅜ': 13, 'ㅠ': 17, 'ㅡ': 18, 'ㅣ': 20 };

/** 자음 + 모음 → 글자 (가 · 갸 · 거 …). 화면과 검사가 같은 함수를 쓴다. */
export function composeHangul(consonant, vowel) {
  const c = HANGUL_FIRST[consonant];
  const v = HANGUL_MIDDLE[vowel];
  if (c === undefined || v === undefined) return '';
  return String.fromCharCode(0xac00 + (c * 21 + v) * 28);
}

/** 자모 결합표 — 자음 14줄 × 모음 10칸 (가갸거겨…) + 로마자 */
export function jamoTable() {
  return HANGUL_CONSONANTS.map((c) => ({
    ...c,
    cells: HANGUL_VOWELS.map((v) => ({
      ko: composeHangul(c.ko, v.ko),
      rom: `${c.rom}${v.rom}`.toLowerCase(),
      vowel: v.ko,
    })),
  }));
}

/* ───────────────────────── 카드 만들기 도우미 ───────────────────────── */

/** 단어 카드 — 큰 한글 + 로마자 + 색 알약 뜻 태그 + 그림(이모지) */
const w = (ko, rom, tag, emoji, tts) => ({ ko, rom, tag, emoji, ...(tts ? { tts } : {}) });
/** 문장 카드 — 큰 한글 + 로마자 + 뜻 */
const s = (ko, rom, en) => ({ ko, rom, en });
/** 동사 카드 — 기본형 + 현재·과거·미래 */
const v = (ko, rom, en, present, past, future) => ({ ko, rom, en, forms: { present, past, future } });
/** 대화 한 줄 */
const d = (who, ko, rom, en) => ({ who, ko, rom, en });

export const KOREAN_UNITS = [
  /* ═════════════════════════ 초급반 · 초보 1~5 ═════════════════════════ */
  {
    id: 'b1',
    level: 'beginner',
    no: 1,
    step: '초보 1',
    step_en: 'Starter 1',
    emoji: '가',
    title: '한글 자모음 & 첫 단어',
    title_en: 'Hangul letters & first words',
    summary: '모음 10개와 자음 14개만 알면 140글자를 읽습니다. 자모 결합표와 첫 단어 카드로 시작합니다.',
    summary_en: 'Ten vowels and fourteen consonants let you read 140 syllables. Start with the letter table and your first word cards.',
    minutes: 12,
    goals: ['기본 모음 10개를 소리로 구별한다', '자음 14개의 소리를 안다', '자음+모음으로 글자를 만든다', '첫 단어 12개를 읽고 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '한글은 소리 나는 대로 글자가 되는 문자입니다. 오늘은 모음 10개와 자음 14개만 익히면, 그 조합으로 140개의 글자를 읽을 수 있습니다.',
        text_en: 'Hangul is a sound-based alphabet. Learn 10 vowels and 14 consonants today and you can already read 140 syllables.',
      },
      {
        type: 'section',
        h: '① 모음은 입 모양이다',
        p: 'ㅏ는 입을 크게 벌려 "아", ㅓ는 힘을 빼고 "어", ㅗ는 입술을 동그랗게 "오", ㅜ는 입술을 앞으로 "우", ㅡ는 입술을 옆으로 편평하게 "으", ㅣ는 "이"입니다. 소리를 내면서 거울로 입 모양을 보면 훨씬 빨리 익습니다.',
        p_en: 'Each vowel is a mouth shape. Say them aloud while watching your mouth in a mirror.',
      },
      { type: 'jamo', h: '모음 10 · 자음 14', vowels: true, consonants: true },
      {
        type: 'section',
        h: '② 자음은 소리가 나는 자리',
        p: 'ㄱ은 목 뒤에서, ㄴ은 혀끝이 잇몸에, ㅁ은 두 입술을 닫아, ㅅ은 이 사이로, ㅇ은 목을 열어, ㅎ은 숨을 내쉬며 냅니다. 글자 이름(기역·니은)과 실제 소리(ㄱ·ㄴ)는 다르니 이름은 "찾는 이름", 소리는 "말할 때 소리"로 나눠 기억하세요.',
        p_en: 'Each consonant has a place where the sound is made. The letter name and the spoken sound are different — learn both.',
      },
      {
        type: 'section',
        h: '③ 자음 + 모음 = 글자',
        p: 'ㄱ + ㅏ = 가, ㄴ + ㅏ = 나, ㅎ + ㅏ = 하. 아래 표에서 아무 칸이나 눌러 소리를 들어 보세요. 같은 자음이라도 모음이 바뀌면 소리가 완전히 달라집니다.',
        p_en: 'Consonant + vowel makes a syllable block. Tap any cell below to hear it.',
      },
      { type: 'jamo', h: '자모 결합표 · 가갸거겨', table: true },
      {
        type: 'tip',
        text: '처음에는 글자를 하나씩 외우지 말고, "가 · 나 · 다"처럼 소리로 이어 읽어 보세요. 3일이면 내 이름을 한글로 쓸 수 있습니다.',
      },
      { type: 'cards', h: '첫 단어 12', p: '카드를 누르면 발음이 나옵니다. 그림을 보고 소리 내어 따라 해 보세요.', tone: 'mint', cols: 5, items: [
        w('물', 'mul', 'water', '💧'),
        w('밥', 'bap', 'rice', '🍚'),
        w('집', 'jip', 'house', '🏠'),
        w('사람', 'saram', 'person', '🧑'),
        w('나', 'na', 'me', '🙋'),
        w('너', 'neo', 'you', '👉'),
        w('엄마', 'eomma', 'mom', '👩'),
        w('아빠', 'appa', 'dad', '👨'),
        w('친구', 'chingu', 'friend', '🤝'),
        w('학교', 'hakgyo', 'school', '🏫'),
        w('꽃', 'kkot', 'flower', '🌸'),
        w('개', 'gae', 'dog', '🐶'),
      ] },
      { type: 'example', ko: '가 · 나 · 다 · 라 · 마', rom: 'ga · na · da · ra · ma', en: 'Your first five syllables — read them aloud.' },
      { type: 'phrase', ko: '안녕하세요', rom: 'annyeonghaseyo', en: 'Hello', note: '처음 만난 사람에게 — 하루에 10번 말해 보세요.' },
    ],
    cards: ['hg-01', 'hg-02', 'hg-03', 'hg-05', 'hg-11', 'hg-12', 'hg-17', 'hg-18', 'wd-01', 'wd-02', 'wd-05', 'wd-16'],
    check: [
      { q: '모음 ㅓ 의 소리는?', q_en: 'How does the vowel ㅓ sound?', options: ['어', '아', '오', '이'], answer: 0, why: 'ㅓ는 힘을 빼고 "어" 입니다. ㅏ는 입을 크게 벌린 "아"입니다.' },
      { q: 'ㄱ 과 ㅏ 를 합치면?', q_en: 'What do ㄱ and ㅏ make?', options: ['가', '나', '다', '하'], answer: 0, why: 'ㄱ + ㅏ = 가 (ga). 자음이 앞, 모음이 뒤에 옵니다.' },
      { q: '‘물’ 의 뜻은?', q_en: 'What does 물 mean?', options: ['water', 'rice', 'house', 'flower'], answer: 0, why: '물 = water. 밥은 rice, 집은 house 입니다.' },
    ],
  },

  {
    id: 'b2',
    level: 'beginner',
    no: 2,
    step: '초보 2',
    step_en: 'Starter 2',
    emoji: '날',
    title: '기초 단어 & 필수 문장',
    title_en: 'Essential words & sentences',
    summary: '자연·날씨 20단어, 일상 장소 20단어, 그리고 매일 쓰는 쉬운 문장 51개를 카드로 익힙니다.',
    summary_en: 'Twenty nature words, twenty everyday places and 51 easy sentences — all as cards.',
    minutes: 15,
    goals: ['자연·날씨 단어 20개를 말한다', '일상 장소 20개를 읽는다', '쉬운 문장 51개 중 10개를 외운다', '숫자·요일·시간을 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '단어는 그림과 함께 외우면 오래 남습니다. 오늘은 화면에 보이는 20개 + 20개 카드만 소리 내어 읽어 보세요. 문장 카드는 통째로 외우면 그대로 회화가 됩니다.',
        text_en: 'Words stay longer when paired with pictures. Read the 40 word cards aloud, then pick ten sentences and memorise them whole.',
      },
      { type: 'cards', h: '자연 & 날씨 20', p: '자연과 날씨에 관한 필수 한국어 단어입니다.', tone: 'sky', cols: 5, items: [
        w('비', 'bi', 'rain', '🌧️'),
        w('눈', 'nun', 'snow', '❄️'),
        w('바람', 'baram', 'wind', '🍃'),
        w('날씨', 'nalssi', 'weather', '⛅'),
        w('하늘', 'haneul', 'sky', '🌤️'),
        w('태양', 'taeyang', 'sun', '☀️'),
        w('달', 'dal', 'moon', '🌙'),
        w('별', 'byeol', 'star', '⭐'),
        w('꽃', 'kkot', 'flower', '🌸'),
        w('나무', 'namu', 'tree', '🌳'),
        w('강', 'gang', 'river', '🏞️'),
        w('바다', 'bada', 'sea', '🌊'),
        w('산', 'san', 'mountain', '⛰️'),
        w('동물', 'dongmul', 'animal', '🐘'),
        w('개', 'gae', 'dog', '🐶'),
        w('고양이', 'goyangi', 'cat', '🐱'),
        w('새', 'sae', 'bird', '🐦'),
        w('물고기', 'mulgogi', 'fish', '🐟'),
        w('봄', 'bom', 'spring', '🌷'),
        w('여름', 'yeoreum', 'summer', '🏖️'),
      ] },
      { type: 'cards', h: '일상 장소 20', p: '매일 지나치는 장소입니다. 지도에서 찾아보세요.', tone: 'violet', cols: 5, items: [
        w('학교', 'hakgyo', 'school', '🏫'),
        w('회사', 'hoesa', 'company', '🏢'),
        w('은행', 'eunhaeng', 'bank', '🏦'),
        w('병원', 'byeongwon', 'hospital', '🏥'),
        w('약국', 'yakguk', 'pharmacy', '💊'),
        w('식당', 'sikdang', 'restaurant', '🍽️'),
        w('카페', 'kape', 'cafe', '☕'),
        w('호텔', 'hotel', 'hotel', '🏨'),
        w('공항', 'gonghang', 'airport', '✈️'),
        w('역', 'yeok', 'station', '🚉'),
        w('시장', 'sijang', 'market', '🧺'),
        w('마트', 'mateu', 'mart', '🛒'),
        w('공원', 'gongwon', 'park', '🌳'),
        w('도서관', 'doseogwan', 'library', '📚'),
        w('화장실', 'hwajangsil', 'bathroom', '🚻'),
        w('집', 'jip', 'home', '🏠'),
        w('바다', 'bada', 'sea', '🌊'),
        w('산', 'san', 'mountain', '⛰️'),
        w('도시', 'dosi', 'city', '🏙️'),
        w('나라', 'nara', 'country', '🌏'),
      ] },
      {
        type: 'tip',
        text: '장소 이름 뒤에 "에 가요"를 붙이면 바로 문장이 됩니다 — 학교에 가요 (I go to school), 병원에 가요 (I go to the hospital).',
      },
      { type: 'sentences', h: '쉬운 한국어 51문장', p: '인사부터 쇼핑까지, 첫 회화에 바로 쓰는 문장입니다. 눌러서 듣고 따라 말하세요.', items: [
        s('안녕하세요', 'annyeonghaseyo', 'Hello'),
        s('감사합니다', 'gamsahamnida', 'Thank you'),
        s('미안해요', 'mianhaeyo', 'I am sorry'),
        s('괜찮아요', 'gwaenchanayo', 'It is okay'),
        s('네', 'ne', 'Yes'),
        s('아니요', 'aniyo', 'No'),
        s('좋아요', 'joayo', 'It is good / I like it'),
        s('싫어요', 'sireoyo', 'I do not like it'),
        s('사랑해요', 'saranghaeyo', 'I love you'),
        s('잘 지냈어요?', 'jal jinaesseoyo?', 'How have you been?'),
        s('잘 지내요', 'jal jinaeyo', 'I am doing well'),
        s('뭐예요?', 'mwoyeyo?', 'What is it?'),
        s('뭐 해요?', 'mwo haeyo?', 'What are you doing?'),
        s('어디예요?', 'eodiyeyo?', 'Where is it?'),
        s('어디 가요?', 'eodi gayo?', 'Where are you going?'),
        s('누구예요?', 'nuguyeyo?', 'Who is it?'),
        s('이름이 뭐예요?', 'ireumi mwoyeyo?', 'What is your name?'),
        s('제 이름은 ___예요', 'je ireumeun ___yeyo', 'My name is ___'),
        s('어디에서 왔어요?', 'eodieseo wasseoyo?', 'Where are you from?'),
        s('저는 ___에서 왔어요', 'jeoneun ___eseo wasseoyo', 'I am from ___'),
        s('몇 살이에요?', 'myeot sarieyo?', 'How old are you?'),
        s('잘 모르겠어요', 'jal moreugesseoyo', 'I am not sure / I do not know'),
        s('알아요', 'arayo', 'I know'),
        s('몰라요', 'mollayo', 'I do not know'),
        s('이해했어요', 'ihaehaesseoyo', 'I understand'),
        s('이해 못 했어요', 'ihae mot haesseoyo', 'I did not understand'),
        s('다시 말해 주세요', 'dasi malhae juseyo', 'Please say it again'),
        s('천천히 말해 주세요', 'cheoncheonhi malhae juseyo', 'Please speak slowly'),
        s('한국어를 공부해요', 'hangugeoreul gongbuhaeyo', 'I study Korean'),
        s('한국어를 배워요', 'hangugeoreul baewoyo', 'I learn Korean'),
        s('한국어를 잘 못해요', 'hangugeoreul jal motaeyo', 'I am not good at Korean'),
        s('영어 할 수 있어요?', 'yeongeo hal su isseoyo?', 'Can you speak English?'),
        s('도와주세요', 'dowajuseyo', 'Please help me'),
        s('잠시만요', 'jamsimanyo', 'Just a moment'),
        s('기다려 주세요', 'gidaryeo juseyo', 'Please wait'),
        s('괜찮습니다', 'gwaenchansseumnida', 'It is okay (polite)'),
        s('맛있어요', 'masisseoyo', 'It is delicious'),
        s('배고파요', 'baegopayo', 'I am hungry'),
        s('목말라요', 'mongmallayo', 'I am thirsty'),
        s('피곤해요', 'pigonhaeyo', 'I am tired'),
        s('졸려요', 'jollyeoyo', 'I am sleepy'),
        s('어디에 있어요?', 'eodie isseoyo?', 'Where is it?'),
        s('화장실이 어디예요?', 'hwajangsiri eodiyeyo?', 'Where is the bathroom?'),
        s('얼마예요?', 'eolmayeyo?', 'How much is it?'),
        s('이거 주세요', 'igeo juseyo', 'Please give me this'),
        s('물 주세요', 'mul juseyo', 'Please give me some water'),
        s('커피 마실래요?', 'keopi masillaeyo?', 'Would you like to drink coffee?'),
        s('같이 가요', 'gachi gayo', 'Let us go together'),
        s('나중에 봐요', 'najunge bwayo', 'See you later'),
        s('좋은 하루 보내세요', 'joeun haru bonaeseyo', 'Have a nice day'),
        s('잘 자요', 'jal jayo', 'Good night'),
        s('또 만나요', 'tto mannayo', 'See you again'),
      ] },
      { type: 'cards', h: '숫자 · 요일 · 시간', p: '물건을 셀 때는 고유어(하나·둘), 돈·날짜·시간은 한자어(일·이)를 씁니다.', tone: 'amber', cols: 5, items: [
        w('하나', 'hana', 'one', '1️⃣'),
        w('둘', 'dul', 'two', '2️⃣'),
        w('셋', 'set', 'three', '3️⃣'),
        w('넷', 'net', 'four', '4️⃣'),
        w('다섯', 'daseot', 'five', '5️⃣'),
        w('열', 'yeol', 'ten', '🔟'),
        w('일', 'il', 'one (Sino)', '💵'),
        w('이', 'i', 'two (Sino)', '💰'),
        w('삼', 'sam', 'three (Sino)', '3️⃣'),
        w('월요일', 'woryoil', 'Monday', '📅'),
        w('목요일', 'mogyoil', 'Thursday', '🗓️'),
        w('지금', 'jigeum', 'now', '⏰'),
      ] },
    ],
    cards: ['wd-01', 'wd-02', 'wd-03', 'wd-04', 'wd-05', 'nm-01', 'nm-02', 'nm-03', 'dt-01', 'dt-04', 'dt-08', 'wd-16'],
    check: [
      { q: '‘병원’ 의 뜻은?', q_en: 'What does 병원 mean?', options: ['hospital', 'bank', 'cafe', 'school'], answer: 0, why: '병원 = hospital. 은행은 bank, 카페는 cafe 입니다.' },
      { q: '가게에서 값을 물을 때 쓰는 말은?', q_en: 'Which sentence asks the price?', options: ['얼마예요?', '어디예요?', '누구예요?', '뭐 해요?'], answer: 0, why: '얼마예요? = How much is it? 값을 물을 때 씁니다.' },
      { q: '‘Please speak slowly’ 에 해당하는 말은?', q_en: 'Which one means “Please speak slowly”?', options: ['천천히 말해 주세요', '다시 말해 주세요', '기다려 주세요', '도와주세요'], answer: 0, why: '천천히 = slowly. 다시 말해 주세요는 "say it again" 입니다.' },
    ],
  },
  {
    id: 'b3',
    level: 'beginner',
    no: 3,
    step: '초보 3',
    step_en: 'Starter 3',
    emoji: '동',
    title: '필수 동사 24',
    title_en: 'Twenty-four must-know verbs',
    summary: '가다·오다·먹다부터 기다리다·놀다까지, 매일 쓰는 동사 24개를 현재형과 함께 익힙니다.',
    summary_en: 'From to go and to eat to to wait and to play — 24 everyday verbs in the present tense.',
    minutes: 15,
    goals: ['일상 동사 24개를 읽는다', '동사에 -아요/-어요를 붙인다', '동사로 짧은 문장을 만든다', '동사 카드로 게임을 한다'],
    blocks: [
      {
        type: 'lead',
        text: '동사 하나만 알아도 문장이 하나 늘어납니다. 오늘은 매일 쓰는 동사 24개를 현재형(가요·먹어요)으로 익히고, 내일 초보 4에서 과거·미래로 넓힙니다.',
        text_en: 'One verb adds one sentence. Learn 24 everyday verbs in the present tense today; past and future come in Starter 4.',
      },
      {
        type: 'section',
        h: '① 동사는 문장의 마지막에 온다',
        p: '한국어는 "나는 + 밥을 + 먹어요" 순서입니다. 동사는 언제나 문장 끝에 놓이고, 그 앞에 무엇을(목적어) 하는지가 옵니다. 영어와 순서가 달라서 처음에는 어색하지만, 이 순서만 익히면 바로 말할 수 있습니다.',
        p_en: 'Korean puts the verb last: I + rice + eat. Subject, object, then verb.',
      },
      { type: 'verbs', h: '필수 동사 24', p: '카드를 누르면 기본형 발음이 나옵니다. 아래 세 칸은 현재·과거·미래입니다.', items: [
        v('가다', 'gada', 'to go', '가요', '갔어요', '갈 거예요'),
        v('오다', 'oda', 'to come', '와요', '왔어요', '올 거예요'),
        v('먹다', 'meokda', 'to eat', '먹어요', '먹었어요', '먹을 거예요'),
        v('마시다', 'masida', 'to drink', '마셔요', '마셨어요', '마실 거예요'),
        v('자다', 'jada', 'to sleep', '자요', '잤어요', '잘 거예요'),
        v('보다', 'boda', 'to see / watch', '봐요', '봤어요', '볼 거예요'),
        v('읽다', 'ikda', 'to read', '읽어요', '읽었어요', '읽을 거예요'),
        v('쓰다', 'sseuda', 'to write', '써요', '썼어요', '쓸 거예요'),
        v('사다', 'sada', 'to buy', '사요', '샀어요', '살 거예요'),
        v('만나다', 'mannada', 'to meet', '만나요', '만났어요', '만날 거예요'),
        v('하다', 'hada', 'to do', '해요', '했어요', '할 거예요'),
        v('좋아하다', 'joahada', 'to like', '좋아해요', '좋아했어요', '좋아할 거예요'),
        v('싫어하다', 'sireohada', 'to dislike', '싫어해요', '싫어했어요', '싫어할 거예요'),
        v('배우다', 'baeuda', 'to learn', '배워요', '배웠어요', '배울 거예요'),
        v('가르치다', 'gareuchida', 'to teach', '가르쳐요', '가르쳤어요', '가르칠 거예요'),
        v('듣다', 'deutda', 'to listen', '들어요', '들었어요', '들을 거예요'),
        v('말하다', 'malhada', 'to speak', '말해요', '말했어요', '말할 거예요'),
        v('걷다', 'geotda', 'to walk', '걸어요', '걸었어요', '걸을 거예요'),
        v('타다', 'tada', 'to ride', '타요', '탔어요', '탈 거예요'),
        v('일어나다', 'ireonada', 'to get up', '일어나요', '일어났어요', '일어날 거예요'),
        v('앉다', 'anda', 'to sit', '앉아요', '앉았어요', '앉을 거예요'),
        v('웃다', 'utda', 'to laugh', '웃어요', '웃었어요', '웃을 거예요'),
        v('기다리다', 'gidarida', 'to wait', '기다려요', '기다렸어요', '기다릴 거예요'),
        v('놀다', 'nolda', 'to play / hang out', '놀아요', '놀았어요', '놀 거예요'),
      ] },
      {
        type: 'section',
        h: '② -아요 / -어요 고르는 법',
        p: '동사 마지막 모음이 ㅏ·ㅗ 이면 -아요(가다→가요, 보다→봐요), 나머지는 -어요(먹다→먹어요, 마시다→마셔요)입니다. "하다"는 언제나 "해요"가 됩니다. 이 세 가지만 기억하면 24개 동사를 모두 말할 수 있습니다.',
        p_en: 'If the last vowel is ㅏ or ㅗ use -ayo; otherwise -eoyo. 하다 always becomes 해요.',
      },
      { type: 'sentences', h: '동사로 만든 문장 10', p: '주어 + 목적어 + 동사 순서로 읽어 보세요.', items: [
        s('저는 밥을 먹어요', 'jeoneun babeul meogeoyo', 'I eat a meal'),
        s('저는 물을 마셔요', 'jeoneun mureul masyeoyo', 'I drink water'),
        s('친구를 만나요', 'chingureul mannayo', 'I meet a friend'),
        s('한국어를 배워요', 'hangugeoreul baewoyo', 'I learn Korean'),
        s('음악을 들어요', 'eumageul deureoyo', 'I listen to music'),
        s('책을 읽어요', 'chaegeul ilgeoyo', 'I read a book'),
        s('커피를 사요', 'keopireul sayo', 'I buy coffee'),
        s('학교에 가요', 'hakgyoe gayo', 'I go to school'),
        s('집에서 자요', 'jibeseo jayo', 'I sleep at home'),
        s('같이 놀아요', 'gachi norayo', 'Let us hang out together'),
      ] },
      { type: 'tip', text: '"저는"은 I, "친구를"은 a friend, "밥을"은 a meal 입니다. 목적어 뒤에 을/를을 붙이면 "무엇을 하는지"가 분명해집니다.' },
      { type: 'phrase', ko: '저는 매일 한국어를 공부해요', rom: 'jeoneun maeil hangugeoreul gongbuhaeyo', en: 'I study Korean every day', note: '오늘 배운 동사로 내 하루를 한 문장으로 말해 보세요.' },
    ],
    cards: ['vb-01', 'vb-04', 'vb-05', 'vb-07', 'vb-10', 'vb-13', 'wd-01', 'wd-02', 'wd-06', 'wd-13', 'wd-14', 'wd-15'],
    check: [
      { q: '‘먹다’ 의 현재형(존댓말)은?', q_en: 'What is the polite present form of 먹다?', options: ['먹어요', '먹었어요', '먹을 거예요', '먹다요'], answer: 0, why: '받침 있는 동사는 -어요 → 먹어요. 과거는 먹었어요, 미래는 먹을 거예요입니다.' },
      { q: '‘가다’ 의 과거형은?', q_en: 'What is the past form of 가다?', options: ['갔어요', '가요', '갈 거예요', '가았어요'], answer: 0, why: 'ㅏ 모음 뒤에는 -았어요 → 갔어요 (가 + 았 = 갔).' },
      { q: '바른 문장 순서는?', q_en: 'Which word order is correct?', options: ['저는 밥을 먹어요', '저는 먹어요 밥을', '밥을 먹어요 저는', '먹어요 저는 밥을'], answer: 0, why: '한국어는 주어 + 목적어 + 동사 순서입니다.' },
    ],
  },

  {
    id: 'b4',
    level: 'beginner',
    no: 4,
    step: '초보 4',
    step_en: 'Starter 4',
    emoji: '시',
    title: '시제 마스터 · 현재·과거·미래',
    title_en: 'Tense master: present, past, future',
    summary: '한 동사를 세 시제로 바꾸는 표 하나면 오늘 있었던 일, 지금 하는 일, 내일 할 일을 모두 말할 수 있습니다.',
    summary_en: 'One table turns any verb into today, yesterday and tomorrow.',
    minutes: 15,
    goals: ['현재 -아요/어요를 쓴다', '과거 -았어요/었어요를 쓴다', '미래 -(으)ㄹ 거예요를 쓴다', '시간 표현(어제·오늘·내일)과 함께 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '시제는 "언제"를 정하는 장치입니다. 같은 동사라도 갔어요 / 가요 / 갈 거예요 로 끝만 바뀝니다. 오늘 이 표 하나만 손에 익히면 내 하루를 전부 한국어로 말할 수 있습니다.',
        text_en: 'Tense only changes the ending: went / go / will go. Learn this table and you can tell your whole day in Korean.',
      },
      {
        type: 'section',
        h: '① 세 가지 끝말',
        p: '현재는 -아요/-어요(가요), 과거는 -았어요/-었어요(갔어요), 미래는 -(으)ㄹ 거예요(갈 거예요)입니다. 받침이 있으면 -을 거예요(먹을 거예요), 없으면 -ㄹ 거예요(갈 거예요)를 씁니다.',
        p_en: 'Present -ayo/-eoyo, past -asseoyo/-eosseoyo, future -(eu)l geoyeyo.',
      },
      { type: 'tenses', h: '한눈에 비교표', items: [
        { base: '가다', en: 'to go', present: '가요', past: '갔어요', future: '갈 거예요' },
        { base: '먹다', en: 'to eat', present: '먹어요', past: '먹었어요', future: '먹을 거예요' },
        { base: '마시다', en: 'to drink', present: '마셔요', past: '마셨어요', future: '마실 거예요' },
        { base: '하다', en: 'to do', present: '해요', past: '했어요', future: '할 거예요' },
        { base: '보다', en: 'to see', present: '봐요', past: '봤어요', future: '볼 거예요' },
        { base: '사다', en: 'to buy', present: '사요', past: '샀어요', future: '살 거예요' },
        { base: '만나다', en: 'to meet', present: '만나요', past: '만났어요', future: '만날 거예요' },
        { base: '읽다', en: 'to read', present: '읽어요', past: '읽었어요', future: '읽을 거예요' },
      ] },
      {
        type: 'section',
        h: '② 시간 말이 먼저 온다',
        p: '어제는 과거, 지금은 현재, 내일은 미래와 함께 씁니다. "어제 학교에 갔어요", "지금 학교에 가요", "내일 학교에 갈 거예요". 시간 말을 문장 앞에 두면 듣는 사람이 바로 이해합니다.',
        p_en: 'Put the time word first: yesterday + past, now + present, tomorrow + future.',
      },
      { type: 'cards', h: '시간 표현 10', p: '문장 앞에 붙여 보세요.', tone: 'amber', cols: 5, items: [
        w('어제', 'eoje', 'yesterday', '🕔'),
        w('오늘', 'oneul', 'today', '📆'),
        w('내일', 'naeil', 'tomorrow', '🌅'),
        w('지금', 'jigeum', 'now', '⏰'),
        w('아침', 'achim', 'morning', '🌄'),
        w('점심', 'jeomsim', 'lunch', '🍱'),
        w('저녁', 'jeonyeok', 'evening', '🌆'),
        w('매일', 'maeil', 'every day', '🔁'),
        w('자주', 'jaju', 'often', '📈'),
        w('가끔', 'gakkeum', 'sometimes', '🌗'),
      ] },
      { type: 'dialogue', h: '오늘 하루 말해 보기', where: '친구와 대화', turns: [
        d('A', '어제 뭐 했어요?', 'eoje mwo haesseoyo?', 'What did you do yesterday?'),
        d('B', '친구를 만났어요.', 'chingureul mannasseoyo', 'I met a friend.'),
        d('A', '오늘은 뭐 해요?', 'oneureun mwo haeyo?', 'What are you doing today?'),
        d('B', '한국어를 공부해요.', 'hangugeoreul gongbuhaeyo', 'I study Korean.'),
        d('A', '내일은요?', 'naeireunyo?', 'And tomorrow?'),
        d('B', '학교에 갈 거예요.', 'hakgyoe gal geoyeyo', 'I will go to school.'),
      ] },
      { type: 'tip', text: '같은 문장에서 시제를 두 번 쓰지 마세요. "어제 갈 거예요"는 틀립니다 — 어제는 갔어요, 내일은 갈 거예요.' },
    ],
    cards: ['vb-01', 'vb-02', 'vb-03', 'vb-04', 'vb-05', 'vb-06', 'vb-07', 'vb-08', 'vb-09', 'dt-08', 'dt-09', 'dt-10'],
    check: [
      { q: '‘내일 학교에 ___’ 에 알맞은 말은?', q_en: 'Which ending fits “tomorrow at school”?', options: ['갈 거예요', '갔어요', '가요', '가다'], answer: 0, why: '내일 = 미래이므로 -(으)ㄹ 거예요 → 갈 거예요.' },
      { q: '‘보다’ 의 과거형은?', q_en: 'What is the past form of 보다?', options: ['봤어요', '뵈요', '볼 거예요', '보았어요요'], answer: 0, why: 'ㅗ 모음 뒤에는 -았어요 → 보 + 았 = 봤어요.' },
      { q: '받침이 있는 동사의 미래형은?', q_en: 'Which future form is correct for a verb with a final consonant?', options: ['먹을 거예요', '먹ㄹ 거예요', '먹을 거어요', '먹 거예요'], answer: 0, why: '받침이 있으면 -을 거예요 → 먹을 거예요. 없으면 -ㄹ 거예요 → 갈 거예요.' },
    ],
  },

  {
    id: 'b5',
    level: 'beginner',
    no: 5,
    step: '초보 5',
    step_en: 'Starter 5',
    emoji: '안',
    title: '부정문 & 실전 문장 완성',
    title_en: 'Negatives & real-life sentences',
    summary: '안 ~, ~지 않아요, 못 ~ 세 가지 부정문으로 "안 해요 / 못 해요"를 구별하고, 실전 대화를 완성합니다.',
    summary_en: 'Three negatives — 안, -ji anayo, mot — then finish real conversations.',
    minutes: 15,
    goals: ['안 ~ 로 짧게 부정한다', '~지 않아요 로 정중하게 부정한다', '못 ~ 로 "할 수 없다"를 말한다', '실전 대화 3가지를 완성한다'],
    blocks: [
      {
        type: 'lead',
        text: '부정문은 "아니다"를 말하는 기술입니다. 안 먹어요(안 한다), 먹지 않아요(정중한 부정), 못 먹어요(할 수 없다) — 이 세 가지를 구별하면 오해가 사라집니다.',
        text_en: 'Negation has three shapes: 안 (do not), -ji anayo (polite not), 못 (cannot).',
      },
      {
        type: 'section',
        h: '① 안 + 동사 (가장 쉬운 부정)',
        p: '동사 바로 앞에 "안"을 붙입니다 — 안 가요, 안 먹어요, 안 해요. 말할 때 가장 많이 쓰는 형태입니다.',
        p_en: 'Put 안 right before the verb: 안 가요, 안 먹어요.',
      },
      {
        type: 'section',
        h: '② ~지 않아요 (정중한 부정)',
        p: '동사에서 다를 떼고 -지 않아요를 붙입니다 — 가지 않아요, 먹지 않아요, 하지 않아요. 안 + 동사와 뜻은 같지만 더 정중하고 글이나 안내문에 잘 씁니다.',
        p_en: 'Drop 다 and add -ji anayo: 가지 않아요, 먹지 않아요. More formal than 안.',
      },
      { type: 'table', h: '긍정 ↔ 부정 한눈에', head: ['긍정', '안 ~ (짧은 부정)', '~지 않아요 (정중한 부정)', '못 ~ (할 수 없다)'], rows: [
        ['가요', '안 가요', '가지 않아요', '못 가요'],
        ['먹어요', '안 먹어요', '먹지 않아요', '못 먹어요'],
        ['해요', '안 해요', '하지 않아요', '못 해요'],
        ['읽어요', '안 읽어요', '읽지 않아요', '못 읽어요'],
        ['마셔요', '안 마셔요', '마시지 않아요', '못 마셔요'],
        ['와요', '안 와요', '오지 않아요', '못 와요'],
      ] },
      { type: 'sentences', h: '부정문 10', p: '소리 내어 읽고, 반대 뜻으로 한 번 더 말해 보세요.', items: [
        s('저는 고기를 안 먹어요', 'jeoneun gogireul an meogeoyo', 'I do not eat meat'),
        s('오늘은 학교에 안 가요', 'oneureun hakgyoe an gayo', 'I do not go to school today'),
        s('커피를 마시지 않아요', 'keopireul masiji anayo', 'I do not drink coffee'),
        s('그 영화를 보지 않았어요', 'geu yeonghwareul boji anasseoyo', 'I did not watch that movie'),
        s('한국어를 잘 못해요', 'hangugeoreul jal motaeyo', 'I cannot speak Korean well'),
        s('오늘은 못 가요', 'oneureun mot gayo', 'I cannot go today'),
        s('매운 음식을 못 먹어요', 'maeun eumsigeul mot meogeoyo', 'I cannot eat spicy food'),
        s('돈이 없어요', 'doni eopseoyo', 'I have no money'),
        s('시간이 없어요', 'sigani eopseoyo', 'I have no time'),
        s('괜찮아요, 천천히 해요', 'gwaenchanayo, cheoncheonhi haeyo', 'It is okay, take your time'),
      ] },
      { type: 'tip', text: '안 = 내가 하지 않는다(의지), 못 = 하고 싶지만 할 수 없다(능력·상황). "안 갔어요"는 안 가기로 한 것, "못 갔어요"는 갈 수 없었던 것입니다.' },
      { type: 'dialogue', h: '실전 대화 ① 가게에서', where: '카페', turns: [
        d('A', '어서 오세요, 뭐 드릴까요?', 'eoseo oseyo, mwo deurilkkayo?', 'Welcome, what can I get you?'),
        d('B', '아이스 커피 한 잔 주세요.', 'aiseu keopi han jan juseyo', 'One iced coffee, please.'),
        d('A', '디저트도 드릴까요?', 'dijeoteudo deurilkkayo?', 'Would you like a dessert too?'),
        d('B', '아니요, 괜찮아요. 저는 단것을 안 먹어요.', 'aniyo, gwaenchanayo. jeoneun dangeoseul an meogeoyo', 'No, thank you. I do not eat sweets.'),
        d('A', '네, 잠시만 기다려 주세요.', 'ne, jamsiman gidaryeo juseyo', 'Sure, please wait a moment.'),
      ] },
      { type: 'dialogue', h: '실전 대화 ② 길 묻기', where: '길에서', turns: [
        d('A', '실례합니다, 화장실이 어디예요?', 'sillyehamnida, hwajangsiri eodiyeyo?', 'Excuse me, where is the bathroom?'),
        d('B', '저기 왼쪽에 있어요.', 'jeogi oenjjoge isseoyo', 'It is over there on the left.'),
        d('A', '여기서 가까워요?', 'yeogiseo gakkawoyo?', 'Is it close from here?'),
        d('B', '네, 걸어서 2분이에요.', 'ne, georeoseo i bunieyo', 'Yes, two minutes on foot.'),
        d('A', '감사합니다!', 'gamsahamnida!', 'Thank you!'),
      ] },
      { type: 'dialogue', h: '실전 대화 ③ 약속 잡기', where: '전화', turns: [
        d('A', '주말에 시간이 있어요?', 'jumare sigani isseoyo?', 'Do you have time this weekend?'),
        d('B', '토요일 오후는 괜찮아요.', 'toyoil ohuneun gwaenchanayo', 'Saturday afternoon works for me.'),
        d('A', '그럼 같이 영화를 볼까요?', 'geureom gachi yeonghwareul bolkkayo?', 'Then shall we watch a movie together?'),
        d('B', '좋아요. 몇 시에 만날까요?', 'joayo. myeot sie mannalkkayo?', 'Sure. What time shall we meet?'),
        d('A', '두 시에 극장 앞에서 만나요.', 'du sie geukjang apeseo mannayo', 'Let us meet in front of the theater at two.'),
        d('B', '좋아요, 그때 봐요!', 'joayo, geuttae bwayo!', 'Great, see you then!'),
      ] },
    ],
    cards: ['wd-01', 'wd-02', 'wd-05', 'vb-04', 'vb-08', 'vb-01', 'dt-09', 'wd-14', 'wd-16', 'wd-17', 'hg-17', 'hg-18'],
    check: [
      { q: '‘가지 않아요’ 와 같은 뜻은?', q_en: 'Which one has the same meaning as 가지 않아요?', options: ['안 가요', '못 가요', '갈 거예요', '갔어요'], answer: 0, why: '안 가요 = 가지 않아요. 둘 다 "do not go"이고, 못 가요는 "cannot go"입니다.' },
      { q: '“I cannot eat spicy food” 는?', q_en: 'Which sentence means “I cannot eat spicy food”?', options: ['매운 음식을 못 먹어요', '매운 음식을 안 먹어요', '매운 음식을 먹지 않아요', '매운 음식을 먹어요'], answer: 0, why: '할 수 없다(능력)는 "못" → 못 먹어요.' },
      { q: '‘먹지 않아요’ 는 어떤 느낌인가요?', q_en: 'How does 먹지 않아요 sound?', options: ['더 정중한 부정', '과거형', '미래형', '의문문'], answer: 0, why: '-지 않아요는 안 + 동사보다 정중하고 글·안내문에 잘 씁니다.' },
    ],
  },

  /* ═════════════════════════ 중급반 · 중급 1~5 ═════════════════════════ */
  {
    id: 'i1',
    level: 'intermediate',
    no: 1,
    step: '중급 1',
    step_en: 'Intermediate 1',
    emoji: '어',
    title: 'TOPIK 핵심 어휘 & 연결어미',
    title_en: 'TOPIK vocabulary & connectors',
    summary: 'TOPIK 중급에 반복해서 나오는 어휘 20개와, 두 문장을 한 문장으로 잇는 연결어미 10개를 익힙니다.',
    summary_en: 'Twenty TOPIK words and ten connectors that join two sentences into one.',
    minutes: 18,
    goals: ['TOPIK 중급 어휘 20개를 뜻과 함께 안다', '연결어미 10개를 문장에 넣는다', '-아서/어서 와 -니까 를 구별한다', '두 문장을 한 문장으로 잇는다'],
    blocks: [
      {
        type: 'lead',
        text: '중급으로 올라가면 문장이 길어집니다. 긴 문장은 "연결어미"로 이어 붙인 것입니다. 어휘 20개 + 연결어미 10개면 TOPIK 중급 읽기의 절반이 열립니다.',
        text_en: 'Intermediate sentences are longer because connectors join them. Twenty words plus ten connectors open half of TOPIK reading.',
      },
      { type: 'cards', h: 'TOPIK 중급 어휘 20', p: '시험에 반복해서 나오는 단어입니다. 뜻을 먼저 말하고 예문을 떠올려 보세요.', tone: 'sky', cols: 5, items: [
        w('경험', 'gyeongheom', 'experience', '🧭'),
        w('계획', 'gyehoek', 'plan', '🗒️'),
        w('관심', 'gwansim', 'interest', '💡'),
        w('문화', 'munhwa', 'culture', '🎭'),
        w('환경', 'hwangyeong', 'environment', '🌍'),
        w('건강', 'geongang', 'health', '💪'),
        w('성격', 'seonggyeok', 'personality', '🙂'),
        w('습관', 'seupgwan', 'habit', '🔁'),
        w('목표', 'mokpyo', 'goal', '🎯'),
        w('대화', 'daehwa', 'conversation', '💬'),
        w('의견', 'uigyeon', 'opinion', '🗣️'),
        w('문제', 'munje', 'problem', '❓'),
        w('해결', 'haegyeol', 'solution', '🔑'),
        w('준비', 'junbi', 'preparation', '🎒'),
        w('결정', 'gyeoljeong', 'decision', '✅'),
        w('실수', 'silsu', 'mistake', '⚠️'),
        w('성공', 'seonggong', 'success', '🏆'),
        w('실패', 'silpae', 'failure', '💧'),
        w('기회', 'gihoe', 'chance', '🚪'),
        w('책임', 'chaegim', 'responsibility', '🤝'),
      ] },
      {
        type: 'section',
        h: '① 연결어미는 "이유·반대·조건"을 만든다',
        p: '그래서(so), 그러나·하지만(but), -아서/어서(because), -니까(because, 그래서), -는데(background), -려고(in order to), -더라도(even if), -기 때문에(because, formal). 연결어미는 앞 문장에 붙여 씁니다.',
        p_en: 'Connectors carry reason, contrast, condition. They attach to the first clause.',
      },
      { type: 'table', h: '연결어미 10', head: ['연결어미', '뜻', '예문'], rows: [
        ['그래서', 'so', '비가 왔어요. 그래서 집에 있었어요.'],
        ['그러나 / 하지만', 'but', '값이 비싸요. 하지만 품질이 좋아요.'],
        ['-아서 / -어서', 'because (그래서)', '비가 와서 집에 있었어요.'],
        ['-니까', 'because · so', '비가 오니까 집에 있으세요.'],
        ['-는데', 'background · however', '지금 회의 중인데 조금 이따 전화할게요.'],
        ['-려고', 'in order to', '한국어를 배우려고 학원에 다녀요.'],
        ['-더라도', 'even if', '힘들더라도 끝까지 해 볼게요.'],
        ['-기 때문에', 'because (formal)', '시험이 있기 때문에 못 가요.'],
        ['-고', 'and (list)', '밥을 먹고 커피를 마셔요.'],
        ['-면', 'if', '시간이 있으면 같이 가요.'],
      ] },
      {
        type: 'section',
        h: '② -아서/어서 와 -니까 의 차이',
        p: '둘 다 이유이지만, -아서/어서 뒤에는 "명령·권유"가 오지 않습니다. 비가 와서 집에 있으세요 (✗) / 비가 오니까 집에 있으세요 (○). 시험이 있어서 못 가요 (○) / 시험이 있으니까 못 가요 (○) 처럼 뒤가 "내 사정"이면 둘 다 됩니다.',
        p_en: 'Both mean because, but only -니까 can be followed by a command or suggestion.',
      },
      { type: 'sentences', h: '연결어미로 이은 문장 10', p: '두 문장을 한 문장으로 말해 보세요.', items: [
        s('비가 와서 집에 있었어요', 'biga waseo jibe isseosseoyo', 'It rained, so I stayed home'),
        s('한국어를 배우려고 학원에 다녀요', 'hangugeoreul baeuryeogo hagwone danyeoyo', 'I go to an academy to learn Korean'),
        s('값이 비싸지만 품질이 좋아요', 'gapsi bissajiman pumjiri joayo', 'It is expensive, but the quality is good'),
        s('시간이 있으면 같이 가요', 'sigani isseumyeon gachi gayo', 'If you have time, let us go together'),
        s('지금 회의 중인데 조금 이따 전화할게요', 'jigeum hoeui jungindejogeum itta jeonhwahalgeyo', 'I am in a meeting now, so I will call you a bit later'),
        s('시험이 있기 때문에 못 가요', 'siheomi itgi ttaemune mot gayo', 'I cannot go because I have an exam'),
        s('힘들더라도 끝까지 해 볼게요', 'himdeureodeorado kkeutkkaji hae bolgeyo', 'Even if it is hard, I will finish it'),
        s('밥을 먹고 커피를 마셔요', 'babeul meokgo keopireul masyeoyo', 'I eat a meal and then drink coffee'),
        s('비가 오니까 우산을 챙기세요', 'biga onikka usaneul chaenggiseyo', 'It is raining, so take an umbrella'),
        s('실수해도 괜찮아요, 다시 하면 돼요', 'silsuhaedo gwaenchanayo, dasi hamyeon dwaeyo', 'It is fine to make a mistake — just do it again'),
      ] },
      { type: 'tip', text: 'TOPIK 읽기에서 "-는데"가 나오면 "앞은 배경, 뒤가 핵심"입니다. 뒤 문장만 읽어도 답을 찾을 수 있는 경우가 많습니다.' },
    ],
    cards: ['wd-06', 'wd-11', 'wd-12', 'wd-15', 'dt-01', 'dt-08', 'vb-07', 'vb-09', 'cl-15', 'wd-14', 'nm-01', 'nm-05'],
    check: [
      { q: '“비가 와서 집에 있었어요” 의 뜻은?', q_en: 'What does the sentence mean?', options: ['It rained, so I stayed home', 'It rained but I went out', 'It will rain tomorrow', 'I stayed home and it did not rain'], answer: 0, why: '-아서/어서는 이유 → 그래서. 비가 와서 = because it rained.' },
      { q: '“한국어를 배우___ 학원에 다녀요” 에 알맞은 연결어미는?', q_en: 'Which connector fits “I go to an academy ___ learn Korean”?', options: ['-려고', '-지만', '-더라도', '-면'], answer: 0, why: '목적(in order to)은 -려고 → 배우려고.' },
      { q: '명령·권유가 뒤에 올 수 있는 연결어미는?', q_en: 'After which connector can a command come?', options: ['-니까', '-아서', '-어서', '-기 때문에'], answer: 0, why: '-니까 뒤에는 "집에 있으세요" 같은 권유가 올 수 있습니다. -아서/어서 뒤에는 오지 않습니다.' },
    ],
  },

  {
    id: 'i2',
    level: 'intermediate',
    no: 2,
    step: '중급 2',
    step_en: 'Intermediate 2',
    emoji: '감',
    title: '감정·의견 말하기',
    title_en: 'Feelings & opinions',
    summary: '기쁘다·속상하다 같은 감정 16개와, 제 생각에는요·~것 같아요 같은 의견 표현 10개로 내 마음을 말합니다.',
    summary_en: 'Sixteen feelings and ten opinion phrases so you can say what you think.',
    minutes: 18,
    goals: ['감정 형용사 16개를 말한다', 'ㅡ 탈락·ㅂ 불규칙 활용을 익힌다', '의견을 부드럽게 말한다', '친구와 의견을 나눈다'],
    blocks: [
      {
        type: 'lead',
        text: '중급 회화의 절반은 "내가 어떻게 느끼는지" 말하는 것입니다. 감정 형용사는 두 갈래로 변합니다 — 기쁘다→기뻐요·슬프다→슬퍼요·예쁘다→예뻐요는 어간의 ㅡ가 떨어지는 ㅡ 탈락, 무섭다→무서워요·부럽다→부러워요·고맙다→고마워요는 ㅂ이 우로 바뀌는 ㅂ 불규칙입니다.',
        text_en: 'Half of intermediate talk is saying how you feel. Two patterns cover most feeling adjectives: ㅡ drops before -어요 (기쁘다 → 기뻐요), and ㅂ changes to 우 (무섭다 → 무서워요).',
      },
      { type: 'cards', h: '감정 16', p: '카드를 눌러 소리를 듣고, 지금 내 기분과 가까운 것을 골라 보세요.', tone: 'rose', cols: 5, items: [
        w('기쁘다', 'gippeuda', 'happy', '😊'),
        w('슬프다', 'seulpeuda', 'sad', '😢'),
        w('화나다', 'hwanada', 'angry', '😠'),
        w('무섭다', 'museopda', 'scared', '😨'),
        w('놀라다', 'nollada', 'surprised', '😲'),
        w('부럽다', 'bureopda', 'envious', '😍'),
        w('심심하다', 'simsimhada', 'bored', '😐'),
        w('설레다', 'seolleda', 'fluttered', '💓'),
        w('속상하다', 'soksanghada', 'upset', '😞'),
        w('편하다', 'pyeonhada', 'comfortable', '😌'),
        w('불편하다', 'bulpyeonhada', 'uncomfortable', '😖'),
        w('고맙다', 'gomapda', 'thankful', '🙏'),
        w('미안하다', 'mianhada', 'sorry', '😔'),
        w('부끄럽다', 'bukkeureopda', 'shy', '😳'),
        w('긴장되다', 'ginjangdoeda', 'nervous', '😬'),
        w('만족하다', 'manjokhada', 'satisfied', '😎'),
      ] },
      { type: 'table', h: 'ㅡ 탈락 — ㅡ가 어미 앞에서 떨어진다', head: ['기본형', '존댓말', '뜻'], rows: [
        ['기쁘다', '기뻐요', 'happy'],
        ['슬프다', '슬퍼요', 'sad'],
        ['예쁘다', '예뻐요', 'pretty'],
      ] },
      { type: 'table', h: 'ㅂ 불규칙 — ㅂ이 우/오로 바뀐다', head: ['기본형', '존댓말', '뜻'], rows: [
        ['무섭다', '무서워요', 'scared'],
        ['부럽다', '부러워요', 'envious'],
        ['고맙다', '고마워요', 'thankful'],
        ['부끄럽다', '부끄러워요', 'shy'],
        ['어렵다', '어려워요', 'difficult'],
        ['덥다', '더워요', 'hot'],
        ['춥다', '추워요', 'cold'],
        ['미안하다', '미안해요', 'sorry (규칙 활용)'],
      ] },
      { type: 'sentences', h: '의견 표현 10', p: '"제 생각에는요"로 시작하면 어떤 의견도 부드러워집니다.', items: [
        s('제 생각에는요, 그게 좋을 것 같아요', 'je saenggageneunyo, geuge joeul geot gatayo', 'In my opinion, that sounds good'),
        s('저는 그렇게 생각해요', 'jeoneun geureoke saenggakaeyo', 'That is what I think'),
        s('솔직히 말하면 잘 모르겠어요', 'soljikhi malhamyeon jal moreugesseoyo', 'Honestly, I am not sure'),
        s('~면 좋겠어요', '~myeon joesseoyo', 'I wish / it would be nice if ~'),
        s('~는 게 어때요?', '~neun ge eottaeyo?', 'How about ~?'),
        s('그건 좀 아닌 것 같아요', 'geugeon jom anin geot gatayo', 'I do not think that is quite right'),
        s('저는 ~편이에요', 'jeoneun ~pyeonieyo', 'I tend to ~'),
        s('동의해요', 'donguihaeyo', 'I agree'),
        s('반대예요', 'bandaeyeyo', 'I disagree'),
        s('다시 한번 생각해 볼게요', 'dasi hanbeon saenggakhae bolgeyo', 'Let me think about it once more'),
      ] },
      { type: 'dialogue', h: '친구와 의견 나누기', where: '주말 계획', turns: [
        d('A', '주말에 어디 갈까요?', 'jumare eodi galkkayo?', 'Where shall we go this weekend?'),
        d('B', '제 생각에는 한강이 좋을 것 같아요.', 'je saenggageneun hangangi joeul geot gatayo', 'In my opinion, the Han River would be nice.'),
        d('A', '사람이 너무 많지 않을까요?', 'sarami neomu manchi ankeullkkayo?', 'Would it not be too crowded?'),
        d('B', '그럼 아침 일찍 가는 게 어때요?', 'geureom achim iljjik ganeun ge eottaeyo?', 'Then how about going early in the morning?'),
        d('A', '좋아요, 동의해요!', 'joayo, donguihaeyo!', 'Good, I agree!'),
        d('B', '그런데 저는 걸어 다니는 게 조금 불편해요.', 'geureonde jeoneun georeo danineun ge jogeum bulpyeonhaeyo', 'But walking around is a bit uncomfortable for me.'),
        d('A', '그럼 자전거를 빌려요. 저도 편해요.', 'geureom jajeongeoreul billyeoyo. jeodo pyeonhaeyo', 'Then let us rent bikes. That works for me too.'),
      ] },
      { type: 'tip', text: '의견을 말할 때 "아니에요"보다 "그건 좀 아닌 것 같아요"가 훨씬 부드럽습니다. ~것 같아요는 단정하지 않는 표현입니다.' },
    ],
    cards: ['cl-01', 'cl-02', 'cl-03', 'wd-10', 'vb-12', 'vb-15', 'wd-06', 'wd-05', 'dt-13', 'dt-14', 'wd-03', 'wd-07'],
    check: [
      { q: '‘기쁘다’ 의 존댓말은?', q_en: 'What is the polite form of 기쁘다?', options: ['기뻐요', '기쁘어요', '기쁘요', '기쁘다요'], answer: 0, why: 'ㅡ 탈락 — 어간 기쁘의 ㅡ가 어미 -어요 앞에서 떨어집니다: 기쁘 + 어요 → 기뻐요.' },
      { q: '의견을 부드럽게 말하는 표현은?', q_en: 'Which phrase states an opinion softly?', options: ['~것 같아요', '~해요', '~했어요', '~할 거예요'], answer: 0, why: '~것 같아요 = "it seems / I think", 단정하지 않아 부드럽습니다.' },
      { q: '‘부럽다’ 의 존댓말은?', q_en: 'What is the polite form of 부럽다?', options: ['부러워요', '부럽어요', '부럽요', '부러버요'], answer: 0, why: 'ㅂ이 우로: 부럽다 → 부러워요.' },
    ],
  },

  {
    id: 'i3',
    level: 'intermediate',
    no: 3,
    step: '중급 3',
    step_en: 'Intermediate 3',
    emoji: '☕',
    title: '카페·직장·병원 실전 대화',
    title_en: 'Cafe · work · hospital conversations',
    summary: '실제로 가장 자주 겪는 세 상황의 대화를 통째로 익혀, 그대로 따라 말할 수 있게 만듭니다.',
    summary_en: 'Three real situations you meet every week — learn the dialogues whole.',
    minutes: 20,
    goals: ['카페에서 주문하고 요청한다', '직장에서 보고·양해를 구한다', '병원에서 증상을 설명한다', '상황별 핵심 표현을 말한다'],
    blocks: [
      {
        type: 'lead',
        text: '회화는 문법보다 "상황 세트"로 외우는 편이 빠릅니다. 카페·직장·병원 — 이 세 곳의 대화를 통째로 익히면 한국 생활의 대부분이 해결됩니다.',
        text_en: 'Conversation is learned in situation sets. Cafe, work, hospital cover most of daily life.',
      },
      { type: 'dialogue', h: '① 카페에서 주문', where: '카페', turns: [
        d('직원', '어서 오세요, 주문하시겠어요?', 'eoseo oseyo, jumunhasigesseoyo?', 'Welcome, may I take your order?'),
        d('손님', '아이스 아메리카노 한 잔 주세요.', 'aiseu americano han jan juseyo', 'One iced Americano, please.'),
        d('직원', '사이즈는 어떻게 해 드릴까요?', 'saijeuneun eotteoke hae deurilkkayo?', 'What size would you like?'),
        d('손님', '큰 걸로 주세요. 얼음은 조금만 넣어 주세요.', 'keun geollo juseyo. eoreumeun jogeumman neoeo juseyo', 'Large, please. Just a little ice.'),
        d('직원', '네, 포장이에요, 드시고 가세요?', 'ne, pojangieyo, deusigo gaseyo?', 'Sure — takeaway or here?'),
        d('손님', '포장이요. 텀블러 쓸 수 있어요?', 'pojangiyo. teombeulleo sseul su isseoyo?', 'Takeaway. Can I use my own cup?'),
        d('직원', '네, 500원 할인해 드려요.', 'ne, obaekwon harin hae deuryeoyo', 'Yes, we give you a 500-won discount.'),
        d('손님', '감사합니다. 카드로 결제할게요.', 'gamsahamnida. kadeuro gyeoljehalgeyo', 'Thank you. I will pay by card.'),
      ] },
      { type: 'dialogue', h: '② 직장에서 보고·양해', where: '사무실', turns: [
        d('과장', '이번 주 보고서는 언제쯤 가능해요?', 'ibeon ju bogoseoneun eonjejjeum ganeunghaeyo?', 'When can you finish this week’s report?'),
        d('사원', '목요일 오전까지 드릴 수 있습니다.', 'mogyoil ojeonkkaji deuril su itseumnida', 'I can give it to you by Thursday morning.'),
        d('과장', '자료는 어디에서 받을 수 있어요?', 'jaryoneun eodieseo badeul su isseoyo?', 'Where can I get the data?'),
        d('사원', '공유 폴더에 올려 두었습니다.', 'gongyu poldeoe ollyeo dueotseumnida', 'I have uploaded it to the shared folder.'),
        d('사원', '죄송한데, 오늘 오후에는 외근이 있어서요.', 'joesonghande, oneul ohueeneun oegeuni isseoseoyo', 'Sorry, I have an outside appointment this afternoon.'),
        d('과장', '괜찮아요. 내일 오전에 같이 볼까요?', 'gwaenchanayo. naeil ojeone gachi bolkkayo?', 'That is fine. Shall we review it together tomorrow morning?'),
        d('사원', '네, 10시에 회의실에서 뵙겠습니다.', 'ne, yeol sie hoeuisireseo boepgetseumnida', 'Yes, I will see you in the meeting room at 10.'),
      ] },
      { type: 'dialogue', h: '③ 병원에서 증상 설명', where: '병원', turns: [
        d('의사', '어디가 불편하세요?', 'eodiga bulpyeonhaseyo?', 'What seems to be the problem?'),
        d('환자', '어제부터 목이 아프고 기침이 나요.', 'eojebuteo mogi apeugo gichimi nayo', 'My throat has hurt since yesterday and I am coughing.'),
        d('의사', '열은 있으세요?', 'yeoreun isseuseyo?', 'Do you have a fever?'),
        d('환자', '아침에 38도였어요.', 'achime samsip paldoyeosseoyo', 'It was 38 degrees this morning.'),
        d('의사', '약을 처방해 드릴게요. 하루 세 번 드세요.', 'yageul cheobanghae deurilgeyo. haru se beon deuseyo', 'I will prescribe medicine. Take it three times a day.'),
        d('환자', '음식은 먹어도 되나요?', 'eumsigeun meogeodo doenayo?', 'Is it okay to eat?'),
        d('의사', '매운 음식은 피하시고 물을 많이 드세요.', 'maeun eumsigeun pihasigo mureul mani deuseyo', 'Avoid spicy food and drink plenty of water.'),
        d('환자', '네, 감사합니다. 진료비는 어디에서 내요?', 'ne, gamsahamnida. jinryobineun eodieseo naeyo?', 'Thank you. Where do I pay?'),
      ] },
      { type: 'sentences', h: '상황별 핵심 표현 12', p: '그대로 외워 두면 바로 쓸 수 있습니다.', items: [
        s('~ 주세요', '~ juseyo', 'Please give me ~'),
        s('~로 주세요', '~ro juseyo', 'I will have ~ (choose an option)'),
        s('얼음은 조금만 넣어 주세요', 'eoreumeun jogeumman neoeo juseyo', 'Just a little ice, please'),
        s('포장이요', 'pojangiyo', 'Takeaway, please'),
        s('카드로 결제할게요', 'kadeuro gyeoljehalgeyo', 'I will pay by card'),
        s('죄송한데, ~', 'joesonghande, ~', 'Sorry, but ~'),
        s('~까지 드릴 수 있습니다', '~kkaji deuril su itseumnida', 'I can give it to you by ~'),
        s('~해도 되나요?', '~haedo doenayo?', 'May I ~?'),
        s('~하면 안 되나요?', '~hamyeon an doenayo?', 'Is it not allowed to ~?'),
        s('어제부터 아파요', 'eojebuteo apayo', 'It has hurt since yesterday'),
        s('약을 처방해 주세요', 'yageul cheobanghae juseyo', 'Please prescribe medicine'),
        s('다시 한번 말씀해 주시겠어요?', 'dasi hanbeon malsseumhae jusigesseoyo?', 'Could you say that again?'),
      ] },
      { type: 'tip', text: '직장에서는 "죄송한데"로 시작하면 거절도 부드러워집니다. 병원에서는 "언제부터"와 "어디가"를 먼저 말하면 진료가 빨라집니다.' },
    ],
    cards: ['wd-01', 'wd-15', 'dt-11', 'dt-12', 'dt-13', 'vb-04', 'vb-01', 'vb-13', 'cl-15', 'wd-13', 'wd-06', 'nm-11'],
    check: [
      { q: '카페에서 포장을 말할 때 쓰는 표현은?', q_en: 'How do you ask for takeaway at a cafe?', options: ['포장이요', '드시고 가세요', '얼음이요', '사이즈요'], answer: 0, why: '포장이요 = takeaway, please. "드시고 가세요"는 직원이 묻는 말입니다.' },
      { q: '병원에서 증상을 말할 때 알맞은 문장은?', q_en: 'Which sentence explains a symptom?', options: ['어제부터 목이 아프고 기침이 나요', '카드로 결제할게요', '공유 폴더에 올렸습니다', '포장이요'], answer: 0, why: '언제부터 + 어디가 + 어떻게 = 증상 설명의 기본 순서입니다.' },
      { q: '직장에서 양해를 구할 때 자연스러운 말은?', q_en: 'Which is natural when asking for understanding at work?', options: ['죄송한데, 오늘 오후에는 외근이 있어서요', '오늘 오후에 외근이 있어요, 안 돼요', '외근이요, 끝', '내일도 외근이에요'], answer: 0, why: '"죄송한데, ~서요"로 끝내면 단정하지 않고 양해를 구하는 부드러운 말이 됩니다.' },
    ],
  },
  {
    id: 'i4',
    level: 'intermediate',
    no: 4,
    step: '중급 4',
    step_en: 'Intermediate 4',
    emoji: '문',
    title: '뉴스·한국 문화 짧은 글 읽기',
    title_en: 'Short news & culture reading',
    summary: '짧은 기사와 문화 글을 읽고, 모르는 단어를 문맥에서 짐작하는 힘을 기릅니다.',
    summary_en: 'Read short news and culture pieces and learn to guess unknown words from context.',
    minutes: 20,
    goals: ['짧은 글 3편을 읽고 핵심을 말한다', '모르는 단어를 문맥으로 짐작한다', '뉴스 어휘 16개를 안다', '읽은 내용을 한 문장으로 요약한다'],
    blocks: [
      {
        type: 'lead',
        text: '중급 읽기는 "모든 단어를 아는 것"이 아니라 "핵심을 잡는 것"입니다. 제목 → 첫 문장 → 숫자·날짜 순서로 읽으면 모르는 단어가 있어도 내용이 보입니다.',
        text_en: 'Intermediate reading is about the main idea, not every word. Title, first sentence, numbers and dates.',
      },
      { type: 'reading', h: '① 문화 · 추석', title: '추석 — 한국의 큰 명절', lines: [
        '추석은 음력 8월 15일로, 한국에서 설날과 함께 가장 큰 명절입니다.',
        '가족이 한자리에 모여 송편을 빚고, 조상에게 감사하는 차례를 지냅니다.',
        '요즘은 고향에 가지 못하는 사람도 많아서, 영상 통화로 인사하는 가족도 늘었습니다.',
      ], en: 'Chuseok, the 15th day of the 8th lunar month, is one of Korea’s two biggest holidays. Families gather, make songpyeon rice cakes and hold a thanks ritual. These days many greet each other by video call.', gloss: [
        { ko: '음력', en: 'lunar calendar' },
        { ko: '명절', en: 'holiday' },
        { ko: '송편', en: 'songpyeon rice cake' },
        { ko: '차례', en: 'ancestral rite' },
        { ko: '고향', en: 'hometown' },
      ] },
      { type: 'reading', h: '② 문화 · 카페', title: '한국의 카페 문화', lines: [
        '한국에는 카페가 매우 많고, 사람들은 카페에서 공부하거나 일합니다.',
        '와이파이와 콘센트가 준비되어 있어서 "카공족"(카페에서 공부하는 사람)이라는 말도 생겼습니다.',
        '주문할 때는 보통 카운터에서 먼저 결제하고, 진동벨이 울리면 음료를 받아 옵니다.',
      ], en: 'Korea has cafes everywhere and people study or work in them. With Wi-Fi and power outlets, the word “cagongjok” (cafe studiers) appeared. You usually pay at the counter first, then pick up your drink when the buzzer rings.', gloss: [
        { ko: '매우', en: 'very' },
        { ko: '준비되어 있다', en: 'be prepared' },
        { ko: '진동벨', en: 'pager / buzzer' },
        { ko: '결제하다', en: 'to pay' },
      ] },
      { type: 'reading', h: '③ 뉴스 · 교통', title: '지하철 2호선, 이번 주말 연장 운행', lines: [
        '서울교통공사는 이번 주말 지하철 2호선 막차를 1시간 연장한다고 밝혔습니다.',
        '공사 관계자는 "야간 이용객이 늘어난 점을 반영했다"고 설명했습니다.',
        '연장 운행은 일요일까지 이어지며, 다음 주부터는 평소 시간대로 돌아갑니다.',
      ], en: 'Seoul Metro said Line 2 will run its last train one hour later this weekend. An official explained that the change reflects growing late-night use. The extension lasts through Sunday and normal hours return next week.', gloss: [
        { ko: '연장', en: 'extension' },
        { ko: '막차', en: 'last train' },
        { ko: '밝혔다', en: 'announced' },
        { ko: '반영했다', en: 'reflected' },
      ] },
      { type: 'cards', h: '뉴스·문화 어휘 16', p: '글에서 만난 단어를 카드로 다시 확인하세요.', tone: 'violet', cols: 5, items: [
        w('발표하다', 'balpyohada', 'announce', '📢'),
        w('밝히다', 'balkida', 'make known', '🔔'),
        w('설명하다', 'seolmyeonghada', 'explain', '🗣️'),
        w('관계자', 'gwangyeja', 'official', '👔'),
        w('증가하다', 'jeunggahada', 'increase', '📈'),
        w('감소하다', 'gamsohada', 'decrease', '📉'),
        w('반영하다', 'banyeonghada', 'reflect', '🪞'),
        w('연장', 'yeonjang', 'extension', '⏱️'),
        w('예정', 'yejeong', 'schedule', '🗓️'),
        w('문화', 'munhwa', 'culture', '🎭'),
        w('전통', 'jeontong', 'tradition', '🏮'),
        w('명절', 'myeongjeol', 'holiday', '🎊'),
        w('세대', 'sedae', 'generation', '👨‍👩‍👧'),
        w('변화', 'byeonhwa', 'change', '🔄'),
        w('재미있다', 'jaemiitda', 'interesting', '😄'),
        w('중요하다', 'jungyohada', 'important', '⭐'),
      ] },
      { type: 'tip', text: '뉴스는 첫 문장에 결론이 있습니다. "누가 + 무엇을 + 했다"를 먼저 찾고, 두 번째 문장에서 이유를 확인하세요.' },
    ],
    cards: ['wd-05', 'wd-12', 'wd-06', 'dt-01', 'dt-08', 'cl-15', 'vb-07', 'vb-10', 'nm-11', 'nm-10', 'wd-13', 'wd-14'],
    check: [
      { q: '추석은 음력으로 언제인가요?', q_en: 'When is Chuseok by the lunar calendar?', options: ['8월 15일', '1월 1일', '5월 5일', '12월 25일'], answer: 0, why: '글의 첫 문장에 "추석은 음력 8월 15일"이라고 나옵니다.' },
      { q: '“카공족” 은 무슨 뜻인가요?', q_en: 'What does “카공족” mean?', options: ['카페에서 공부하는 사람', '카페에서 일하는 사람', '커피를 만드는 사람', '카페를 운영하는 사람'], answer: 0, why: '카페 + 공부 + 족(사람들) = 카페에서 공부하는 사람들.' },
      { q: '2호선 연장 운행은 언제까지인가요?', q_en: 'How long does the Line 2 extension last?', options: ['일요일까지', '월요일까지', '한 달', '일주일 내내'], answer: 0, why: '"연장 운행은 일요일까지 이어지며" — 일요일까지입니다.' },
    ],
  },

  {
    id: 'i5',
    level: 'intermediate',
    no: 5,
    step: '중급 5',
    step_en: 'Intermediate 5',
    emoji: '높',
    title: '뉘앙스 · 존댓말과 반말',
    title_en: 'Nuance: polite vs casual speech',
    summary: '같은 뜻도 상황에 따라 다르게 말합니다. 존댓말·반말·높임말을 구별해 한국인처럼 자연스럽게 말합니다.',
    summary_en: 'The same meaning changes with the situation. Learn polite, casual and honorific speech.',
    minutes: 20,
    goals: ['존댓말·반말·합쇼체를 구별한다', '높임 특별 동사를 쓴다', '같은 뜻의 다른 뉘앙스를 안다', '상대에 맞게 말을 고른다'],
    blocks: [
      {
        type: 'lead',
        text: '한국어에서 "틀린 말"보다 무서운 것은 "어색한 말"입니다. 뜻은 같아도 상대에 따라 말이 달라집니다. 오늘은 세 가지 말투와 높임말만 정리하면 됩니다.',
        text_en: 'In Korean, awkward can be worse than wrong. The same meaning changes with the listener.',
      },
      { type: 'table', h: '세 가지 말투', head: ['기본형', '반말 (친구)', '해요체 (보통 존댓말)', '합쇼체 (격식)'], rows: [
        ['가다', '가', '가요', '갑니다'],
        ['먹다', '먹어', '먹어요', '먹습니다'],
        ['하다', '해', '해요', '합니다'],
        ['보다', '봐', '봐요', '봅니다'],
        ['있다', '있어', '있어요', '있습니다'],
        ['없다', '없어', '없어요', '없습니다'],
      ] },
      { type: 'table', h: '높임 특별 동사 (어른께)', head: ['보통 말', '높임말', '뜻'], rows: [
        ['먹다', '드시다 / 잡수시다', 'eat'],
        ['자다', '주무시다', 'sleep'],
        ['있다', '계시다', 'be / stay'],
        ['말하다', '말씀하시다', 'speak'],
        ['아프다', '편찮으시다', 'be sick'],
        ['나이', '연세', 'age'],
        ['집', '댁', 'house'],
        ['이름', '성함', 'name'],
      ] },
      { type: 'compare', h: '같은 뜻, 다른 느낌', items: [
        { ko: '미안해요', alt: '죄송합니다', rom: 'mianhaeyo / joesonghamnida', en: 'Sorry', why: '죄송합니다가 훨씬 정중합니다. 처음 보는 사람·직장에서는 죄송합니다.' },
        { ko: '밥 먹었어요?', alt: '식사하셨어요?', rom: 'bap meogeosseoyo? / sigsahasyeosseoyo?', en: 'Have you eaten?', why: '어른께는 식사하셨어요? — 밥 먹었어요?는 친한 사이에 씁니다.' },
        { ko: '네', alt: '예', rom: 'ne / ye', en: 'Yes', why: '예는 격식, 네는 보통. 응은 반말입니다.' },
        { ko: '고마워요', alt: '감사합니다', rom: 'gomawoyo / gamsahamnida', en: 'Thank you', why: '감사합니다가 격식. 고마워요는 가까운 사이에서 자연스럽습니다.' },
        { ko: '이름이 뭐예요?', alt: '성함이 어떻게 되세요?', rom: 'ireumi mwoyeyo? / seonghami eotteoke doeseyo?', en: 'What is your name?', why: '어른께는 성함이 어떻게 되세요? — 이름 대신 성함을 씁니다.' },
        { ko: '몇 살이에요?', alt: '연세가 어떻게 되세요?', rom: 'myeot sarieyo? / yeonsega eotteoke doeseyo?', en: 'How old are you?', why: '어른께 나이를 직접 묻는 것은 실례입니다. 연세를 씁니다.' },
      ] },
      { type: 'dialogue', h: '선생님께 (높임)', where: '학원', turns: [
        d('선생님', '오늘 숙제는 다 했어요?', 'oneul sukjeneun da haesseoyo?', 'Did you finish today’s homework?'),
        d('학생', '네, 선생님. 어제 했습니다.', 'ne, seonsaengnim. eoje haetseumnida', 'Yes, teacher. I did it yesterday.'),
        d('선생님', '여기 앉으세요. 차 드실래요?', 'yeogi anjeuseyo. cha deusillaeyo?', 'Have a seat. Would you like some tea?'),
        d('학생', '감사합니다. 그런데 곧 수업이 있어서요.', 'gamsahamnida. geureonde got sueobi isseoseoyo', 'Thank you. But I have a class soon.'),
        d('선생님', '그러면 다음에 뵙겠습니다.', 'geureomyeon daeume boepgetseumnida', 'Then I will see you next time.'),
        d('학생', '네, 안녕히 계세요!', 'ne, annyeonghi gyeseyo!', 'Yes, goodbye! (to someone staying)'),
      ] },
      { type: 'dialogue', h: '친구에게 (반말)', where: '친구', turns: [
        d('A', '야, 이거 봐!', 'ya, igeo bwa!', 'Hey, look at this!'),
        d('B', '뭐야? 재밌겠다.', 'mwoya? jaemitgetda', 'What is it? Looks fun.'),
        d('A', '같이 갈래?', 'gachi gallae?', 'Want to go together?'),
        d('B', '좋아. 몇 시에 만날까?', 'joa. myeot sie mannalkka?', 'Sure. What time shall we meet?'),
        d('A', '두 시에 학교 앞에서 보자.', 'du sie hakgyo apeseo boja', 'Let us meet in front of school at two.'),
        d('B', '그래, 이따 봐!', 'geurae, itta bwa!', 'Okay, see you later!'),
      ] },
      { type: 'tip', text: '처음 만난 사람에게는 해요체(가요·먹어요)를 쓰면 안전합니다. 직장·발표에서는 합쇼체(갑니다·먹습니다)가 자연스럽고, 반말은 상대가 먼저 반말을 할 때 시작하세요.' },
    ],
    cards: ['wd-01', 'wd-13', 'wd-11', 'dt-01', 'dt-13', 'vb-01', 'vb-04', 'vb-07', 'vb-14', 'cl-15', 'wd-16', 'wd-17'],
    check: [
      { q: '어른께 "식사하세요" 를 높임말로 바르게 쓴 것은?', q_en: 'Which is the correct honorific for eating?', options: ['드세요', '먹어요', '먹으세요', '먹습니다'], answer: 0, why: '먹다의 높임말은 드시다 → 드세요. 잡수시다도 씁니다.' },
      { q: '처음 만난 사람에게 가장 안전한 말투는?', q_en: 'Which speech level is safest with a stranger?', options: ['해요체', '반말', '합쇼체만', '응'], answer: 0, why: '해요체(가요·먹어요)가 실례가 되지 않는 안전한 말투입니다.' },
      { q: '어른의 나이를 물을 때 쓰는 말은?', q_en: 'How do you ask an older person’s age?', options: ['연세가 어떻게 되세요?', '몇 살이에요?', '나이가 뭐예요?', '몇 년생이에요?'], answer: 0, why: '어른의 나이는 연세로 높여 묻습니다. 몇 살이에요?는 친구·아랫사람에게 씁니다.' },
    ],
  },
];

/* ───────────────────────── 조회 · 집계 함수 ───────────────────────── */

/** 단원 하나 */
export function getKoreanUnit(unitId) {
  return KOREAN_UNITS.find((u) => u.id === unitId) || null;
}

/** 반(초급·중급)에 배정된 단원 — 초보 1~5 / 중급 1~5 */
export function unitsForLevel(level) {
  const id = KOREAN_LEVELS[level] ? level : 'beginner';
  return KOREAN_UNITS.filter((u) => u.level === id);
}

/** 단원의 단계 이름 — '초보 3' · '중급 4' (저장된 값이 없으면 번호로 만든다) */
export function koreanStepLabel(unit) {
  if (!unit) return '';
  if (unit.step) return unit.step;
  const info = KOREAN_LEVELS[unit.level];
  const word = info?.step_word || (unit.level === 'intermediate' ? '중급' : '초보');
  return `${word} ${unit.no}`;
}

/**
 * 10단계 로드맵 — 학생 화면·원장 화면·대결방 선택이 같은 목록을 쓴다.
 *   [{ id, no, level, level_label, step, step_en, title, title_en, emoji, minutes }]
 */
export function koreanCurriculum() {
  return KOREAN_UNITS.map((u) => {
    const info = KOREAN_LEVELS[u.level] || KOREAN_LEVELS.beginner;
    return {
      id: u.id,
      no: u.no,
      level: u.level,
      level_label: info.label,
      level_label_en: info.label_en,
      step: koreanStepLabel(u),
      step_en: u.step_en || `${info.step_word_en} ${u.no}`,
      title: u.title,
      title_en: u.title_en,
      emoji: u.emoji,
      minutes: u.minutes,
    };
  });
}

/** 반별 통계 — 검사(qa-gate)와 모집공고가 함께 쓴다 */
export function koreanWebzineStats() {
  const perLevel = {
    beginner: { units: 0, cards: 0, checks: 0, items: 0 },
    intermediate: { units: 0, cards: 0, checks: 0, items: 0 },
  };
  for (const unit of KOREAN_UNITS) {
    const bucket = perLevel[unit.level];
    if (!bucket) continue;
    bucket.units += 1;
    bucket.cards += unit.cards.length;
    bucket.checks += unit.check.length;
    bucket.items += (unit.blocks || []).reduce((sum, b) => sum + ((b.items || []).length || 0), 0);
  }
  const boardTypes = ['jamo', 'cards', 'sentences', 'verbs', 'tense', 'tenses', 'table', 'dialogue', 'compare', 'reading'];
  return {
    total: KOREAN_UNITS.length,
    perLevel,
    steps: { beginner: KOREAN_LEVELS.beginner.steps, intermediate: KOREAN_LEVELS.intermediate.steps },
    boards: KOREAN_UNITS.reduce((sum, u) => sum + (u.blocks || []).filter((b) => boardTypes.includes(b.type)).length, 0),
  };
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
