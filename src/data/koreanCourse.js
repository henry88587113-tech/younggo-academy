/**
 * koreanCourse.js — '코리언클릭 국제교육원' 직영 가맹점 전용 한국어 왕초보 6단계 교재
 *
 * 성헌님이 정한 학습 순서 그대로, 외국인 왕초보가 첫날부터 막히지 않게 만든 카드 교재다.
 *   ① 한글 알파벳(자음·모음·가나다 조합) → ② 숫자(고유어·한자어) → ③ 요일·시간
 *   → ④ 색상 → ⑤ 기초 단어 → ⑥ 동사(현재·과거·미래)
 *
 * 카드 한 장의 값
 *   ko   : 화면에 크게 보이는 한국어 (글자·단어·문장)
 *   rom  : 로마자 발음 (Revised Romanization)
 *   en   : 영어 뜻 (외국인 학습자 기준 — 앱 공용어는 영어)
 *   tts  : 소리로 읽을 말 (없으면 ko). 자음 'ㄱ' 은 글자 이름 '기역' 으로 읽어 준다.
 *   note : 한 줄 힌트 (선택)
 *   tense: 동사 단계에서 현재·과거·미래 구분 (선택)
 *   base : 같은 동사의 기본형 (선택 — 퀴즈에서 시제를 섞지 않기 위해)
 *
 * 이 파일은 브라우저(화면)와 서버 함수(korean_*), 배포 전 검사(qa-gate)가 함께 읽는다.
 * 값을 고칠 때는 세 곳이 같은 내용을 보게 한 파일만 고치면 된다.
 */

export const KOREAN_COURSE_ID = 'korean-beginner-6';
export const KOREAN_ACADEMY_CODE = 'koreanclick';
export const KOREAN_ACADEMY_NAME = '코리언클릭 국제교육원';

/** 화면·저장에 함께 쓰는 6단계 정의 (아이템 포함) */
export const KOREAN_STAGES = [
  {
    id: 'hangul',
    no: 1,
    emoji: '가',
    title: '한글 알파벳',
    subtitle: '자음 · 모음 · 가나다 조합',
    title_en: 'Hangul alphabet',
    desc: 'Read and say the Korean letters first. Consonants, vowels, then your first syllables 가 · 나 · 다.',
    tip: '소리를 먼저 듣고 따라 말해 보세요. 글자 이름(기역·니은)과 소리(ㄱ·ㄴ)를 함께 익히면 읽기가 빨라집니다.',
    items: [
      { id: 'hg-01', ko: 'ㄱ', tts: '기역', rom: 'giyeok (g/k)', en: "Consonant ㄱ — sound 'g/k' (가 = ga)", note: 'Shape of a gun — ㄱ' },
      { id: 'hg-02', ko: 'ㄴ', tts: '니은', rom: 'nieun (n)', en: "Consonant ㄴ — sound 'n' (나 = na)", note: 'Shape of a nose — ㄴ' },
      { id: 'hg-03', ko: 'ㄷ', tts: '디귿', rom: 'digeut (d/t)', en: "Consonant ㄷ — sound 'd/t' (다 = da)", note: '' },
      { id: 'hg-04', ko: 'ㄹ', tts: '리을', rom: 'rieul (r/l)', en: "Consonant ㄹ — sound 'r/l' (라 = ra)", note: 'Between R and L' },
      { id: 'hg-05', ko: 'ㅁ', tts: '미음', rom: 'mieum (m)', en: "Consonant ㅁ — sound 'm' (마 = ma)", note: 'Shape of a mouth — ㅁ' },
      { id: 'hg-06', ko: 'ㅂ', tts: '비읍', rom: 'bieup (b/p)', en: "Consonant ㅂ — sound 'b/p' (바 = ba)", note: '' },
      { id: 'hg-07', ko: 'ㅅ', tts: '시옷', rom: 'siot (s)', en: "Consonant ㅅ — sound 's' (사 = sa)", note: '' },
      { id: 'hg-08', ko: 'ㅇ', tts: '이응', rom: 'ieung (silent / ng)', en: 'Consonant ㅇ — silent at the start, ng at the end (아 = a)', note: 'Circle = no sound at the start' },
      { id: 'hg-09', ko: 'ㅈ', tts: '지읒', rom: 'jieut (j)', en: "Consonant ㅈ — sound 'j' (자 = ja)", note: '' },
      { id: 'hg-10', ko: 'ㅎ', tts: '히읗', rom: 'hieut (h)', en: "Consonant ㅎ — sound 'h' (하 = ha)", note: '' },
      { id: 'hg-11', ko: 'ㅏ', tts: '아', rom: 'a', en: "Vowel ㅏ — 'a' as in father (아 = a)", note: '' },
      { id: 'hg-12', ko: 'ㅓ', tts: '어', rom: 'eo', en: "Vowel ㅓ — 'eo', like 'uh' in sun (어 = eo)", note: 'Mouth relaxed, not round' },
      { id: 'hg-13', ko: 'ㅗ', tts: '오', rom: 'o', en: "Vowel ㅗ — 'o' as in go (오 = o)", note: 'Lips rounded' },
      { id: 'hg-14', ko: 'ㅜ', tts: '우', rom: 'u', en: "Vowel ㅜ — 'u' as in moon (우 = u)", note: 'Lips forward' },
      { id: 'hg-15', ko: 'ㅡ', tts: '으', rom: 'eu', en: "Vowel ㅡ — 'eu', like 'oo' with flat lips (으 = eu)", note: '' },
      { id: 'hg-16', ko: 'ㅣ', tts: '이', rom: 'i', en: "Vowel ㅣ — 'i' as in see (이 = i)", note: '' },
      { id: 'hg-17', ko: '가', tts: '가', rom: 'ga', en: 'Syllable 가 (g + a) — first block: 가다 = to go', note: 'ㄱ + ㅏ = 가' },
      { id: 'hg-18', ko: '나', tts: '나', rom: 'na', en: 'Syllable 나 (n + a) — 나 = I / me', note: 'ㄴ + ㅏ = 나' },
      { id: 'hg-19', ko: '다', tts: '다', rom: 'da', en: 'Syllable 다 (d + a) — 다 = all', note: 'ㄷ + ㅏ = 다' },
      { id: 'hg-20', ko: '한글', tts: '한글', rom: 'hangeul', en: 'Hangul — the name of the Korean alphabet', note: '' },
    ],
  },
  {
    id: 'numbers',
    no: 2,
    emoji: '숫',
    title: '숫자',
    subtitle: '고유어 숫자 · 한자어 숫자',
    title_en: 'Numbers',
    desc: 'Koreans use two number systems. Native numbers for counting things and age, Sino numbers for money, dates and minutes.',
    tip: '물건을 셀 때는 고유어(하나·둘·셋), 돈·날짜·전화번호는 한자어(일·이·삼)를 씁니다.',
    items: [
      { id: 'nm-01', ko: '하나', rom: 'hana', en: 'one (native)', note: 'Counting things' },
      { id: 'nm-02', ko: '둘', rom: 'dul', en: 'two (native)', note: '' },
      { id: 'nm-03', ko: '셋', rom: 'set', en: 'three (native)', note: '' },
      { id: 'nm-04', ko: '넷', rom: 'net', en: 'four (native)', note: '' },
      { id: 'nm-05', ko: '다섯', rom: 'daseot', en: 'five (native)', note: '' },
      { id: 'nm-06', ko: '여섯', rom: 'yeoseot', en: 'six (native)', note: '' },
      { id: 'nm-07', ko: '일곱', rom: 'ilgop', en: 'seven (native)', note: '' },
      { id: 'nm-08', ko: '여덟', rom: 'yeodeol', en: 'eight (native)', note: '' },
      { id: 'nm-09', ko: '아홉', rom: 'ahop', en: 'nine (native)', note: '' },
      { id: 'nm-10', ko: '열', rom: 'yeol', en: 'ten (native)', note: '' },
      { id: 'nm-11', ko: '일', rom: 'il', en: 'one (Sino)', note: 'Money, dates, minutes' },
      { id: 'nm-12', ko: '이', rom: 'i', en: 'two (Sino)', note: '' },
      { id: 'nm-13', ko: '삼', rom: 'sam', en: 'three (Sino)', note: '' },
      { id: 'nm-14', ko: '사', rom: 'sa', en: 'four (Sino)', note: '' },
      { id: 'nm-15', ko: '오', rom: 'o', en: 'five (Sino)', note: '' },
      { id: 'nm-16', ko: '육', rom: 'yuk', en: 'six (Sino)', note: '' },
      { id: 'nm-17', ko: '칠', rom: 'chil', en: 'seven (Sino)', note: '' },
      { id: 'nm-18', ko: '팔', rom: 'pal', en: 'eight (Sino)', note: '' },
      { id: 'nm-19', ko: '구', rom: 'gu', en: 'nine (Sino)', note: '' },
      { id: 'nm-20', ko: '십', rom: 'sip', en: 'ten (Sino)', note: '백 = hundred, 천 = thousand' },
    ],
  },
  {
    id: 'days-time',
    no: 3,
    emoji: '요',
    title: '요일 · 시간',
    subtitle: '월요일부터 일요일, 오늘·내일·어제',
    title_en: 'Days & time',
    desc: 'Say the days of the week and the time of day. This is what students need first for class schedules.',
    tip: '요일 이름은 대부분 한자어입니다 — 월(달)·화(불)·수(물)·목(나무)·금(쇠)·토(흙)·일(해).',
    items: [
      { id: 'dt-01', ko: '월요일', rom: 'woryoil', en: 'Monday', note: '' },
      { id: 'dt-02', ko: '화요일', rom: 'hwayoil', en: 'Tuesday', note: '' },
      { id: 'dt-03', ko: '수요일', rom: 'suyoil', en: 'Wednesday', note: '' },
      { id: 'dt-04', ko: '목요일', rom: 'mogyoil', en: 'Thursday', note: '' },
      { id: 'dt-05', ko: '금요일', rom: 'geumyoil', en: 'Friday', note: '' },
      { id: 'dt-06', ko: '토요일', rom: 'toyoil', en: 'Saturday', note: '' },
      { id: 'dt-07', ko: '일요일', rom: 'iryoil', en: 'Sunday', note: '' },
      { id: 'dt-08', ko: '오늘', rom: 'oneul', en: 'today', note: '' },
      { id: 'dt-09', ko: '내일', rom: 'naeil', en: 'tomorrow', note: '' },
      { id: 'dt-10', ko: '어제', rom: 'eoje', en: 'yesterday', note: '' },
      { id: 'dt-11', ko: '아침', rom: 'achim', en: 'morning', note: '' },
      { id: 'dt-12', ko: '점심', rom: 'jeomsim', en: 'noon / lunch time', note: '' },
      { id: 'dt-13', ko: '저녁', rom: 'jeonyeok', en: 'evening / dinner', note: '' },
      { id: 'dt-14', ko: '시', rom: 'si', en: 'o’clock (hour)', note: '세 시 = 3 o’clock' },
      { id: 'dt-15', ko: '분', rom: 'bun', en: 'minute', note: '십 분 = 10 minutes' },
      { id: 'dt-16', ko: '몇 시예요?', rom: 'myeot siyeyo?', en: 'What time is it?', note: '세 시예요 = It is 3 o’clock' },
    ],
  },
  {
    id: 'colors',
    no: 4,
    emoji: '색',
    title: '색상',
    subtitle: '빨간색부터 무지개까지',
    title_en: 'Colors',
    desc: 'Colors are the fastest way to make the first sentence: 이거 빨간색이에요 (This is red).',
    tip: '색 이름 뒤에 색(色)을 붙이면 그대로 색 이름이 됩니다 — 빨강 → 빨간색.',
    items: [
      { id: 'cl-01', ko: '빨간색', rom: 'ppalgansaek', en: 'red', note: '' },
      { id: 'cl-02', ko: '파란색', rom: 'paransaek', en: 'blue', note: '' },
      { id: 'cl-03', ko: '노란색', rom: 'noransaek', en: 'yellow', note: '' },
      { id: 'cl-04', ko: '초록색', rom: 'choroksaek', en: 'green', note: '' },
      { id: 'cl-05', ko: '검은색', rom: 'geomeunsaek', en: 'black', note: '' },
      { id: 'cl-06', ko: '흰색', rom: 'huinsaek', en: 'white', note: '' },
      { id: 'cl-07', ko: '주황색', rom: 'juhwangsaek', en: 'orange', note: '' },
      { id: 'cl-08', ko: '보라색', rom: 'borasaek', en: 'purple', note: '' },
      { id: 'cl-09', ko: '분홍색', rom: 'bunhongsaek', en: 'pink', note: '' },
      { id: 'cl-10', ko: '갈색', rom: 'galsaek', en: 'brown', note: '' },
      { id: 'cl-11', ko: '회색', rom: 'hoesaek', en: 'gray', note: '' },
      { id: 'cl-12', ko: '하늘색', rom: 'haneulsaek', en: 'sky blue', note: '하늘 = sky' },
      { id: 'cl-13', ko: '금색', rom: 'geumsaek', en: 'gold', note: '' },
      { id: 'cl-14', ko: '은색', rom: 'eunsaek', en: 'silver', note: '' },
      { id: 'cl-15', ko: '색깔', rom: 'saekkkal', en: 'color', note: '무슨 색깔이에요? = What color is it?' },
    ],
  },
  {
    id: 'words',
    no: 5,
    emoji: '말',
    title: '기초 단어',
    subtitle: '매일 쓰는 17마디',
    title_en: 'Basic words',
    desc: 'Water, rice, house, friend — the words that appear in every first conversation.',
    tip: '인사말은 통째로 외우면 바로 쓸 수 있습니다 — 안녕하세요 · 감사합니다.',
    items: [
      { id: 'wd-01', ko: '물', rom: 'mul', en: 'water', note: '' },
      { id: 'wd-02', ko: '밥', rom: 'bap', en: 'rice / meal', note: '' },
      { id: 'wd-03', ko: '집', rom: 'jip', en: 'house / home', note: '' },
      { id: 'wd-04', ko: '학교', rom: 'hakgyo', en: 'school', note: '' },
      { id: 'wd-05', ko: '친구', rom: 'chingu', en: 'friend', note: '' },
      { id: 'wd-06', ko: '사람', rom: 'saram', en: 'person', note: '' },
      { id: 'wd-07', ko: '책', rom: 'chaek', en: 'book', note: '' },
      { id: 'wd-08', ko: '고양이', rom: 'goyangi', en: 'cat', note: '' },
      { id: 'wd-09', ko: '강아지', rom: 'gangaji', en: 'puppy / dog', note: '' },
      { id: 'wd-10', ko: '사랑', rom: 'sarang', en: 'love', note: '' },
      { id: 'wd-11', ko: '이름', rom: 'ireum', en: 'name', note: '제 이름은 …이에요 = My name is …' },
      { id: 'wd-12', ko: '한국', rom: 'hanguk', en: 'Korea', note: '' },
      { id: 'wd-13', ko: '선생님', rom: 'seonsaengnim', en: 'teacher', note: '' },
      { id: 'wd-14', ko: '학생', rom: 'haksaeng', en: 'student', note: '' },
      { id: 'wd-15', ko: '돈', rom: 'don', en: 'money', note: '' },
      { id: 'wd-16', ko: '안녕하세요', rom: 'annyeonghaseyo', en: 'Hello', note: 'The first phrase to learn' },
      { id: 'wd-17', ko: '감사합니다', rom: 'gamsahamnida', en: 'Thank you', note: '' },
    ],
  },
  {
    id: 'verbs',
    no: 6,
    emoji: '동',
    title: '동사',
    subtitle: '현재 · 과거 · 미래',
    title_en: 'Verbs & tenses',
    desc: 'Five verbs in three tenses — the shortest way from words to real sentences.',
    tip: '과거는 -았/었어요, 미래는 -을/ㄹ 거예요 를 붙입니다 — 가다 → 갔어요 → 갈 거예요.',
    items: [
      { id: 'vb-01', ko: '가다', rom: 'gada', en: 'to go (present / dictionary form)', tense: '현재', base: '가다', note: '' },
      { id: 'vb-02', ko: '갔어요', rom: 'gasseoyo', en: 'went (past)', tense: '과거', base: '가다', note: '' },
      { id: 'vb-03', ko: '갈 거예요', rom: 'gal geoyeyo', en: 'will go (future)', tense: '미래', base: '가다', note: '' },
      { id: 'vb-04', ko: '먹다', rom: 'meokda', en: 'to eat (present / dictionary form)', tense: '현재', base: '먹다', note: '' },
      { id: 'vb-05', ko: '먹었어요', rom: 'meogeosseoyo', en: 'ate (past)', tense: '과거', base: '먹다', note: '' },
      { id: 'vb-06', ko: '먹을 거예요', rom: 'meogeul geoyeyo', en: 'will eat (future)', tense: '미래', base: '먹다', note: '' },
      { id: 'vb-07', ko: '하다', rom: 'hada', en: 'to do (present / dictionary form)', tense: '현재', base: '하다', note: '' },
      { id: 'vb-08', ko: '했어요', rom: 'haesseoyo', en: 'did (past)', tense: '과거', base: '하다', note: '' },
      { id: 'vb-09', ko: '할 거예요', rom: 'hal geoyeyo', en: 'will do (future)', tense: '미래', base: '하다', note: '' },
      { id: 'vb-10', ko: '보다', rom: 'boda', en: 'to see / to look (present / dictionary form)', tense: '현재', base: '보다', note: '' },
      { id: 'vb-11', ko: '봤어요', rom: 'bwasseoyo', en: 'saw (past)', tense: '과거', base: '보다', note: '' },
      { id: 'vb-12', ko: '볼 거예요', rom: 'bol geoyeyo', en: 'will see (future)', tense: '미래', base: '보다', note: '' },
      { id: 'vb-13', ko: '자다', rom: 'jada', en: 'to sleep (present / dictionary form)', tense: '현재', base: '자다', note: '' },
      { id: 'vb-14', ko: '잤어요', rom: 'jasseoyo', en: 'slept (past)', tense: '과거', base: '자다', note: '' },
      { id: 'vb-15', ko: '잘 거예요', rom: 'jal geoyeyo', en: 'will sleep (future)', tense: '미래', base: '자다', note: '' },
    ],
  },
];

/** 단계 하나 */
export function getKoreanStage(stageId) {
  return KOREAN_STAGES.find((s) => s.id === stageId) || null;
}

/** 단계 안 카드 한 장 */
export function getKoreanItem(stageId, itemId) {
  const stage = getKoreanStage(stageId);
  if (!stage) return null;
  return stage.items.find((i) => i.id === itemId) || null;
}

/** 전체 카드 수 · 단계별 카드 수 */
export function koreanCourseStats() {
  const perStage = {};
  let total = 0;
  for (const stage of KOREAN_STAGES) {
    perStage[stage.id] = stage.items.length;
    total += stage.items.length;
  }
  return { total, perStage, stages: KOREAN_STAGES.length };
}

/** 소리로 읽을 말 — 자음·모음처럼 낱자는 글자 이름으로 읽는다 */
export function koreanSpeechText(item) {
  if (!item) return '';
  return String(item.tts || item.ko || '').trim();
}

/** 카드의 영어 설명 한 줄 */
export function koreanAnswerLine(item) {
  if (!item) return '';
  return String(item.en || '').trim();
}
