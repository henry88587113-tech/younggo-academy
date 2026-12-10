/**
 * questionBank.js — 초등 · 중등 · 고등 · 수능 레벨별 문제 은행.
 *
 * 8종 게임(GAME-001~009) 전부에 레벨 태그를 붙인 문제를 생성한다.
 *  - 초등: 파닉스·기초 단어, be동사/현재형
 *  - 중등: 내신 필수 어휘, 시제·수동태·관계대명사
 *  - 고등: 동의어/반의어, 어법 오류
 *  - 수능: 빈칸추론·문맥독해, 고난도 어휘
 *
 * 시드(seedData.js)에서 buildLevelQuestions() 를 호출해 Question 행으로 변환한다.
 */

export const LEVEL_TAGS = ['초등', '중등', '고등', '수능'];

export const LEVEL_META = {
  초등: { label: '초등', desc: '파닉스 · 기초 단어 · 짧은 문장', color: 'emerald' },
  중등: { label: '중등', desc: '내신 필수 어휘 · 문법', color: 'sky' },
  고등: { label: '고등', desc: '동의어/반의어 · 어법 오류', color: 'violet' },
  수능: { label: '수능', desc: '빈칸추론 · 문맥독해', color: 'rose' },
};

const LEGACY_LEVEL = { 초등: '초급', 중등: '중급', 고등: '고급', 수능: '고급' };

/* ============================================================
 * 초등 — 파닉스 / 기초 단어
 * ========================================================== */
const ELEM = {
  words: [
    { en: 'apple', ko: '사과', emoji: '🍎' },
    { en: 'banana', ko: '바나나', emoji: '🍌' },
    { en: 'school', ko: '학교', emoji: '🏫' },
    { en: 'pencil', ko: '연필', emoji: '✏️' },
    { en: 'happy', ko: '행복한', emoji: '😊' },
    { en: 'winter', ko: '겨울', emoji: '⛄' },
    { en: 'doctor', ko: '의사', emoji: '🧑‍⚕️' },
    { en: 'river', ko: '강', emoji: '🏞️' },
    { en: 'quiet', ko: '조용한', emoji: '🤫' },
    { en: 'friend', ko: '친구', emoji: '👫' },
    { en: 'family', ko: '가족', emoji: '👨‍👩‍👧' },
    { en: 'teacher', ko: '선생님', emoji: '👩‍🏫' },
    { en: 'library', ko: '도서관', emoji: '📚' },
    { en: 'water', ko: '물', emoji: '💧' },
    { en: 'orange', ko: '오렌지', emoji: '🍊' },
    { en: 'cat', ko: '고양이', emoji: '🐱' },
    { en: 'dog', ko: '강아지', emoji: '🐶' },
    { en: 'bus', ko: '버스', emoji: '🚌' },
    { en: 'sunny', ko: '화창한', emoji: '☀️' },
    { en: 'chair', ko: '의자', emoji: '🪑' },
    { en: 'book', ko: '책', emoji: '📖' },
    { en: 'bread', ko: '빵', emoji: '🍞' },
    { en: 'music', ko: '음악', emoji: '🎵' },
    { en: 'mother', ko: '어머니', emoji: '👩' },
  ],
  sentences: [
    { ko: '나는 학교에 간다', en: 'I go to school' },
    { ko: '그는 책을 읽는다', en: 'He reads a book' },
    { ko: '그녀는 피아노를 친다', en: 'She plays the piano' },
    { ko: '우리는 축구를 좋아한다', en: 'We like soccer' },
    { ko: '나는 아침을 먹는다', en: 'I eat breakfast' },
    { ko: '그들은 공원에 있다', en: 'They are in the park' },
    { ko: '그는 매우 친절하다', en: 'He is very kind' },
    { ko: '나는 영어를 공부한다', en: 'I study English' },
    { ko: '그녀는 커피를 마신다', en: 'She drinks coffee' },
    { ko: '우리는 영화를 본다', en: 'We watch a movie' },
    { ko: '내 여동생은 귀엽다', en: 'My sister is cute' },
    { ko: '그는 매일 달린다', en: 'He runs every day' },
  ],
  grammar: [
    { text: 'I ___ a student.', answer: 'am', options: ['am', 'is', 'are', 'be'], note: 'be동사는 주어 I와 함께 am을 씁니다.' },
    { text: 'She ___ apples.', answer: 'likes', options: ['like', 'likes', 'liking', 'liked'], note: '3인칭 단수 주어 뒤 동사에는 -s를 붙입니다.' },
    { text: 'They ___ playing soccer.', answer: 'are', options: ['am', 'is', 'are', 'be'], note: '복수 주어 They 뒤에는 are를 씁니다.' },
    { text: 'He ___ to school yesterday.', answer: 'went', options: ['go', 'goes', 'went', 'going'], note: 'yesterday가 있으므로 go의 과거형 went를 씁니다.' },
    { text: 'We ___ English every day.', answer: 'study', options: ['study', 'studies', 'studying', 'studied'], note: '주어 We 뒤에는 동사원형 study를 씁니다.' },
    { text: '___ you like coffee?', answer: 'Do', options: ['Do', 'Does', 'Is', 'Are'], note: '일반동사 의문문은 Do로 시작합니다.' },
    { text: 'There ___ two cats.', answer: 'are', options: ['is', 'are', 'am', 'be'], note: '복수 명사 two cats 뒤에는 are를 씁니다.' },
    { text: 'My sister ___ a doll.', answer: 'has', options: ['have', 'has', 'having', 'had'], note: '3인칭 단수 주어에는 have 대신 has를 씁니다.' },
  ],
  visual: [
    { card: '🍎', answer: 'apple', options: ['apple', 'banana', 'orange', 'grape'], note: '🍎는 apple(사과)입니다.' },
    { card: '🐱', answer: 'cat', options: ['cat', 'dog', 'bus', 'cup'], note: '🐱는 cat(고양이)입니다.' },
    { card: '🚌', answer: 'bus', options: ['bus', 'car', 'bike', 'train'], note: '🚌는 bus(버스)입니다.' },
    { card: '☀️', answer: 'sunny', options: ['sunny', 'rainy', 'snowy', 'windy'], note: '☀️는 sunny(화창한)입니다.' },
    { card: '🪑', answer: 'chair', options: ['chair', 'table', 'door', 'bed'], note: '🪑는 chair(의자)입니다.' },
    { card: '📖', answer: 'book', options: ['book', 'pencil', 'eraser', 'ruler'], note: '📖는 book(책)입니다.' },
  ],
  reading: [
    {
      passage: 'Tom has a dog. The dog is white and small.',
      prompt: '글을 읽고 답하세요. Tom의 강아지는 무슨 색인가요?',
      answer: 'white',
      options: ['white', 'black', 'brown', 'yellow'],
      note: 'The dog is white → 흰색입니다.',
    },
    {
      passage: 'Jisu goes to the library every Saturday. She reads story books there.',
      prompt: '글을 읽고 답하세요. Jisu는 토요일마다 어디에 가나요?',
      answer: 'library',
      options: ['library', 'school', 'park', 'hospital'],
      note: 'goes to the library → 도서관에 갑니다.',
    },
  ],
};

/* ============================================================
 * 중등 — 내신 필수 어휘 / 문법
 * ========================================================== */
const MID = {
  words: [
    { en: 'achieve', ko: '성취하다', emoji: '🏆' },
    { en: 'avoid', ko: '피하다', emoji: '🚫' },
    { en: 'attend', ko: '참석하다', emoji: '🪑' },
    { en: 'decide', ko: '결정하다', emoji: '✅' },
    { en: 'explain', ko: '설명하다', emoji: '💬' },
    { en: 'improve', ko: '향상시키다', emoji: '📈' },
    { en: 'prefer', ko: '선호하다', emoji: '❤️' },
    { en: 'provide', ko: '제공하다', emoji: '🎁' },
    { en: 'protect', ko: '보호하다', emoji: '🛡️' },
    { en: 'require', ko: '요구하다', emoji: '📋' },
    { en: 'suggest', ko: '제안하다', emoji: '💡' },
    { en: 'survive', ko: '살아남다', emoji: '🌱' },
    { en: 'admire', ko: '존경하다', emoji: '🙌' },
    { en: 'borrow', ko: '빌리다', emoji: '🤲' },
    { en: 'compare', ko: '비교하다', emoji: '⚖️' },
    { en: 'discover', ko: '발견하다', emoji: '🔍' },
    { en: 'encourage', ko: '격려하다', emoji: '📣' },
    { en: 'increase', ko: '증가하다', emoji: '⬆️' },
    { en: 'offer', ko: '제의하다', emoji: '🤝' },
    { en: 'reduce', ko: '줄이다', emoji: '⬇️' },
    { en: 'deliver', ko: '배달하다', emoji: '📦' },
    { en: 'repair', ko: '수리하다', emoji: '🔧' },
  ],
  sentences: [
    { ko: '그는 어제 영화를 봤다', en: 'He watched a movie yesterday' },
    { ko: '우리는 다음 주에 여행을 간다', en: 'We will travel next week' },
    { ko: '그는 영어 선생님이 되고 싶어 한다', en: 'He wants to be an English teacher' },
    { ko: '그들은 점심을 먹고 있다', en: 'They are having lunch' },
    { ko: '나는 아침마다 조깅을 한다', en: 'I jog every morning' },
    { ko: '그녀는 그 책을 읽어 본 적이 있다', en: 'She has read the book' },
    { ko: '비가 와서 우리는 집에 머물렀다', en: 'We stayed at home because it rained' },
    { ko: '이 다리는 1990년에 지어졌다', en: 'This bridge was built in 1990' },
    { ko: '그녀는 나에게 무엇을 해야 할지 물었다', en: 'She asked me what to do' },
    { ko: '내가 가장 좋아하는 계절은 봄이다', en: 'My favorite season is spring' },
    { ko: '그 소식은 나를 놀라게 했다', en: 'The news surprised me' },
    { ko: '나는 그에게 그 책을 빌려 주었다', en: 'I lent him the book' },
  ],
  grammar: [
    { text: 'She ___ to school every morning.', answer: 'goes', options: ['go', 'goes', 'going', 'gone'], note: '3인칭 단수 주어 + 습관 → goes' },
    { text: 'I have ___ my homework already.', answer: 'finished', options: ['finish', 'finishing', 'finished', 'finishes'], note: '현재완료 have + p.p.' },
    { text: 'The book ___ by many students.', answer: 'is read', options: ['reads', 'is read', 'is reading', 'read'], note: '수동태 be + p.p.' },
    { text: 'He is taller ___ his brother.', answer: 'than', options: ['then', 'than', 'as', 'that'], note: '비교급 + than' },
    { text: 'I want ___ a doctor.', answer: 'to be', options: ['be', 'being', 'to be', 'been'], note: 'want + to부정사' },
    { text: 'This is the boy ___ won the prize.', answer: 'who', options: ['which', 'who', 'whose', 'whom'], note: '사람 선행사 + 주격 관계대명사 who' },
    { text: 'If it ___ tomorrow, we will cancel the trip.', answer: 'rains', options: ['rain', 'rains', 'rained', 'raining'], note: '조건 부사절에서는 현재형으로 미래를 표현' },
    { text: 'She enjoys ___ music.', answer: 'listening to', options: ['listen', 'to listen', 'listening to', 'listened'], note: 'enjoy + 동명사' },
  ],
  visual: [
    { card: '📈', answer: 'increase', options: ['increase', 'reduce', 'borrow', 'admire'], note: '📈 increase = 증가하다' },
    { card: '🛡️', answer: 'protect', options: ['protect', 'provide', 'compare', 'discover'], note: '🛡️ protect = 보호하다' },
    { card: '🔍', answer: 'discover', options: ['discover', 'decide', 'explain', 'suggest'], note: '🔍 discover = 발견하다' },
    { card: '⚖️', answer: 'compare', options: ['compare', 'achieve', 'attend', 'survive'], note: '⚖️ compare = 비교하다' },
    { card: '💡', answer: 'suggest', options: ['suggest', 'require', 'avoid', 'prefer'], note: '💡 suggest = 제안하다' },
    { card: '🌱', answer: 'survive', options: ['survive', 'improve', 'encourage', 'offer'], note: '🌱 survive = 살아남다' },
  ],
  reading: [
    {
      passage: 'Many students feel nervous before a test. Taking a short walk and breathing slowly can help them calm down.',
      prompt: '글의 주제로 가장 알맞은 것은?',
      answer: '시험 전에 마음을 진정시키는 방법',
      options: ['시험 전에 마음을 진정시키는 방법', '좋은 성적을 받는 비결', '시험이 중요한 이유', '친구를 사귀는 방법'],
      note: '짧게 걷고 천천히 숨 쉬는 것이 긴장을 낮춘다는 내용입니다.',
    },
    {
      passage: 'Jinho wanted to buy a bicycle, so he saved money for six months. He stopped buying snacks and walked to school.',
      prompt: 'Jinho가 학교까지 걸어 다닌 이유는?',
      answer: '돈을 모으기 위해',
      options: ['돈을 모으기 위해', '운동을 하기 위해', '친구를 만나기 위해', '차가 막혀서'],
      note: '자전거를 사기 위해 6개월 동안 돈을 모았다는 내용입니다.',
    },
    {
      passage: 'Coffee contains caffeine, which keeps people awake. Therefore, drinking coffee late at night can make it hard to sleep.',
      prompt: '밤에 커피를 마시면 어떻게 될 수 있는가?',
      answer: '잠들기 어려울 수 있다',
      options: ['잠들기 어려울 수 있다', '더 졸릴 수 있다', '배가 고플 수 있다', '일찍 잠들 수 있다'],
      note: '카페인이 각성 효과를 내어 수면을 방해합니다.',
    },
  ],
};

/* ============================================================
 * 고등 — 동의어/반의어 · 어법 오류
 * ========================================================== */
const HIGH = {
  words: [
    { en: 'abandon', ko: '버리다', emoji: '🗑️' },
    { en: 'abundant', ko: '풍부한', emoji: '🌾' },
    { en: 'ambiguous', ko: '모호한', emoji: '❓' },
    { en: 'compel', ko: '강요하다', emoji: '⛓️' },
    { en: 'consequence', ko: '결과', emoji: '🔗' },
    { en: 'deteriorate', ko: '악화되다', emoji: '📉' },
    { en: 'elaborate', ko: '정교한', emoji: '🧩' },
    { en: 'feasible', ko: '실행 가능한', emoji: '✔️' },
    { en: 'inevitable', ko: '불가피한', emoji: '⏳' },
    { en: 'maintain', ko: '유지하다', emoji: '🔧' },
    { en: 'notion', ko: '개념', emoji: '💭' },
    { en: 'obtain', ko: '얻다', emoji: '🔑' },
    { en: 'perceive', ko: '인식하다', emoji: '👁️' },
    { en: 'reluctant', ko: '꺼리는', emoji: '🙅' },
    { en: 'significant', ko: '중요한', emoji: '⭐' },
    { en: 'substantial', ko: '상당한', emoji: '📊' },
    { en: 'tolerate', ko: '참다', emoji: '🧘' },
    { en: 'verify', ko: '입증하다', emoji: '🔎' },
    { en: 'diminish', ko: '줄어들다', emoji: '📏' },
    { en: 'advocate', ko: '옹호하다', emoji: '📢' },
    { en: 'indicate', ko: '나타내다', emoji: '👉' },
    { en: 'reinforce', ko: '강화하다', emoji: '🧱' },
  ],
  sentences: [
    { ko: '그 정책은 결국 예상치 못한 결과를 낳았다', en: 'The policy eventually brought unexpected consequences' },
    { ko: '그녀는 자신의 결정이 옳았다고 확신했다', en: 'She was convinced that her decision was right' },
    { ko: '환경을 보호하는 일은 우리 모두의 책임이다', en: 'Protecting the environment is everyone\'s responsibility' },
    { ko: '그 연구는 그 이론을 뒷받침하는 증거를 제시했다', en: 'The study provided evidence to support the theory' },
    { ko: '그는 어려운 상황에서도 침착함을 유지했다', en: 'He remained calm even in difficult situations' },
    { ko: '기술의 발전은 우리의 일하는 방식을 바꾸어 놓았다', en: 'Advances in technology have changed the way we work' },
    { ko: '그 문제를 해결하려면 더 많은 시간이 필요하다', en: 'It takes more time to solve the problem' },
    { ko: '그 책은 인간의 본성에 대해 깊이 탐구한다', en: 'The book explores human nature in depth' },
    { ko: '우리는 그의 제안을 신중하게 검토할 필요가 있다', en: 'We need to examine his proposal carefully' },
    { ko: '그 도시는 관광객들에게 점점 더 인기가 많아지고 있다', en: 'The city is becoming increasingly popular with tourists' },
    { ko: '그는 실패에도 불구하고 다시 도전하기로 했다', en: 'Despite the failure, he decided to try again' },
    { ko: '그 자료는 우리가 예상했던 것과 다른 결과를 보여 주었다', en: 'The data showed results different from what we had expected' },
  ],
  grammar: [
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'The number of students are increasing.',
      options: ['He suggested that she should take a rest.', 'The number of students are increasing.', 'I look forward to hearing from you.', 'Hardly had I arrived when it began to rain.'],
      note: 'The number of + 복수명사는 단수 취급하므로 is increasing이 맞습니다.',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'The news were surprising.',
      options: ['Each of the students has a locker.', 'Neither of the answers is correct.', 'The news were surprising.', 'Ten years is a long time.'],
      note: 'news는 단수 취급하므로 was가 맞습니다.',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'She has lived here since ten years.',
      options: ['If I were you, I would apologize.', 'It is important that he be on time.', 'She has lived here since ten years.', 'No sooner had he left than the phone rang.'],
      note: '기간에는 for, 시작 시점에는 since를 씁니다. → for ten years',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'He is more taller than his brother.',
      options: ['The book which I bought yesterday is interesting.', 'This is the house where he was born.', 'I have fewer books than she does.', 'He is more taller than his brother.'],
      note: '비교급 taller에 more를 중복 사용할 수 없습니다.',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Even though the heavy rain, we played soccer.',
      options: ['Despite the rain, they went out.', 'Although he was tired, he finished the work.', 'Because of the traffic, I was late.', 'Even though the heavy rain, we played soccer.'],
      note: 'even though 뒤에는 절이 와야 합니다. → Even though it rained heavily / Despite the heavy rain',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Not only she sings well but also dances well.',
      options: ['She not only sings well but also dances well.', 'Not only does she sing well, but she also dances well.', 'He is capable of solving the problem.', 'Not only she sings well but also dances well.'],
      note: 'not only가 문두에 오면 주어-동사 도치가 필요합니다. → Not only does she sing well',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Mathematics are my favorite subject.',
      options: ['The committee has made its decision.', 'The police are investigating the case.', 'Mathematics are my favorite subject.', 'The furniture in the room is new.'],
      note: '학문 이름 Mathematics는 단수 취급합니다.',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'I am used to get up early.',
      options: ['I would rather stay home than go out.', 'She made him clean the room.', 'He had his car repaired.', 'I am used to get up early.'],
      note: 'be used to + 동명사 → I am used to getting up early',
    },
  ],
  visual: [
    { card: 'abundant', answer: 'plentiful', options: ['plentiful', 'scarce', 'tiny', 'vague'], note: 'abundant = plentiful (풍부한)' },
    { card: 'deteriorate', answer: 'worsen', options: ['worsen', 'improve', 'maintain', 'obtain'], note: 'deteriorate = worsen (악화되다)' },
    { card: 'reluctant', answer: 'unwilling', options: ['unwilling', 'eager', 'certain', 'feasible'], note: 'reluctant = unwilling (꺼리는)' },
    { card: 'significant', answer: 'important', options: ['important', 'trivial', 'ambiguous', 'elaborate'], note: 'significant = important (중요한)' },
    { card: 'tolerate', answer: 'endure', options: ['endure', 'reject', 'compel', 'abandon'], note: 'tolerate = endure (참다)' },
    { card: 'obtain', answer: 'acquire', options: ['acquire', 'lose', 'verify', 'perceive'], note: 'obtain = acquire (얻다)' },
  ],
  reading: [
    {
      passage: 'The scientist\'s theory was initially dismissed, but it later gained wide acceptance as new evidence emerged.',
      prompt: '밑줄 친 부분의 의미로 가장 알맞은 것은? (이론은 결국 어떻게 되었는가)',
      answer: '널리 받아들여졌다',
      options: ['널리 받아들여졌다', '틀렸다고 증명되었다', '잊혀졌다', '출판되지 못했다'],
      note: 'gained wide acceptance = 널리 받아들여지다',
    },
    {
      passage: 'Many companies now allow employees to work from home. This flexibility has improved job satisfaction, although some managers worry about teamwork.',
      prompt: '재택근무에 대한 우려로 언급된 것은?',
      answer: '팀워크가 약해질 수 있다',
      options: ['팀워크가 약해질 수 있다', '직원들이 더 열심히 일한다', '사무실이 커진다', '급여가 줄어든다'],
      note: 'some managers worry about teamwork → 팀워크 우려',
    },
    {
      passage: 'Unlike her brother, who spends hours playing games, Mina prefers reading books.',
      prompt: 'Mina에 대해 맞는 것은?',
      answer: '독서를 좋아한다',
      options: ['독서를 좋아한다', '게임을 많이 한다', '남동생을 싫어한다', '취미가 없다'],
      note: 'Mina prefers reading books → 독서를 좋아합니다.',
    },
  ],
};

/* ============================================================
 * 수능 — 빈칸추론 · 문맥독해
 * ========================================================== */
const SUNEUNG = {
  words: [
    { en: 'acquire', ko: '습득하다', emoji: '📚' },
    { en: 'adequate', ko: '적절한', emoji: '⚖️' },
    { en: 'assess', ko: '평가하다', emoji: '📋' },
    { en: 'coherent', ko: '일관성 있는', emoji: '🧵' },
    { en: 'constrain', ko: '제한하다', emoji: '🚧' },
    { en: 'cultivate', ko: '기르다', emoji: '🌱' },
    { en: 'diminish', ko: '감소하다', emoji: '📉' },
    { en: 'empirical', ko: '경험적인', emoji: '🔬' },
    { en: 'exploit', ko: '활용하다', emoji: '🛠️' },
    { en: 'facilitate', ko: '촉진하다', emoji: '🚀' },
    { en: 'implicit', ko: '암시적인', emoji: '🌫️' },
    { en: 'indifferent', ko: '무관심한', emoji: '😐' },
    { en: 'inherent', ko: '내재된', emoji: '🧬' },
    { en: 'plausible', ko: '그럴듯한', emoji: '🤔' },
    { en: 'persistent', ko: '끈질긴', emoji: '🔁' },
    { en: 'profound', ko: '심오한', emoji: '🕳️' },
    { en: 'subtle', ko: '미묘한', emoji: '🪶' },
    { en: 'sustain', ko: '유지하다', emoji: '🏗️' },
    { en: 'undermine', ko: '약화시키다', emoji: '🧨' },
    { en: 'versatile', ko: '다재다능한', emoji: '🎭' },
    { en: 'overlook', ko: '간과하다', emoji: '🙈' },
    { en: 'ambiguous', ko: '애매한', emoji: '❓' },
  ],
  sentences: [
    { ko: '그의 주장은 논리적이었지만 충분한 근거가 부족했다', en: 'His argument was logical but lacked sufficient evidence' },
    { ko: '사람들은 자신의 신념에 반하는 정보를 무시하는 경향이 있다', en: 'People tend to ignore information that contradicts their beliefs' },
    { ko: '그 정책의 장기적인 영향은 아직 명확하지 않다', en: 'The long-term effects of the policy are not yet clear' },
    { ko: '언어는 단순한 의사소통 수단 이상의 의미를 지닌다', en: 'Language means more than a simple tool of communication' },
    { ko: '그 작가는 인간의 고통을 섬세하게 묘사한다', en: 'The writer delicately portrays human suffering' },
    { ko: '기술이 발전할수록 우리는 더 많은 선택에 직면한다', en: 'As technology advances, we face more choices' },
    { ko: '교육의 목적은 정답을 외우는 것이 아니라 생각하는 힘을 기르는 것이다', en: 'The purpose of education is not to memorize answers but to develop thinking skills' },
    { ko: '그 연구 결과는 기존의 통념을 뒤집었다', en: 'The findings overturned conventional wisdom' },
    { ko: '환경 문제는 한 국가만의 노력으로 해결될 수 없다', en: 'Environmental problems cannot be solved by one country\'s efforts alone' },
    { ko: '우리는 익숙한 것에 대해 무비판적으로 수용하는 경향이 있다', en: 'We tend to accept familiar things uncritically' },
    { ko: '그는 자신의 실수를 인정하고 책임을 지겠다고 말했다', en: 'He admitted his mistake and said he would take responsibility' },
    { ko: '좋은 질문은 답보다 더 많은 것을 가르쳐 준다', en: 'A good question teaches more than an answer does' },
  ],
  grammar: [
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Having finished the report, the meeting began.',
      options: ['The more we communicate online, the less we talk face to face.', 'What matters is not how much you know but how you use it.', 'No matter how hard he tried, he could not solve it.', 'Having finished the report, the meeting began.'],
      note: '분사구문의 주어가 주절 주어와 일치해야 합니다. (After we finished the report, the meeting began.)',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'The number of people who enjoys hiking is increasing.',
      options: ['It is said that the company will move its headquarters.', 'The novel, which was published in 1920, is still popular.', 'Compared to her sister, she is more outgoing.', 'The number of people who enjoys hiking is increasing.'],
      note: '선행사 people에 맞춰 enjoys → enjoy',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'I am looking forward to meet you.',
      options: ['He is known for his honesty.', 'She insisted on paying for the meal.', 'The problem remains unsolved.', 'I am looking forward to meet you.'],
      note: 'look forward to + 동명사 → meeting',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'He suggested me to take a break.',
      options: ['Whether he will come is uncertain.', 'It was not until midnight that he returned.', 'Hardly had she sat down when the phone rang.', 'He suggested me to take a break.'],
      note: 'suggest는 suggest that + 주어 + (should) 동사원형 형태로 씁니다.',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Every one of the books were returned.',
      options: ['The data suggest that the trend will continue.', 'Neither the students nor the teacher was aware of it.', 'A variety of factors contribute to the phenomenon.', 'Every one of the books were returned.'],
      note: 'every one of + 복수명사는 단수 취급 → was returned',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Because of he was ill, he stayed home.',
      options: ['Despite being tired, she kept studying.', 'In spite of the heavy rain, the game continued.', 'Owing to the delay, we missed the train.', 'Because of he was ill, he stayed home.'],
      note: 'because of 뒤에는 명사구가 옵니다. → Because he was ill',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'I would have gone if I had knew the truth.',
      options: ['The more carefully you plan, the fewer mistakes you make.', 'It is essential that every student submit the form.', 'There is no denying that he is talented.', 'I would have gone if I had knew the truth.'],
      note: '가정법 과거완료: had known',
    },
    {
      text: '다음 중 어법상 틀린 문장은?',
      answer: 'Those who wants to join should sign up.',
      options: ['This is the very book that I was looking for.', 'All that glitters is not gold.', 'He is the only person who can solve it.', 'Those who wants to join should sign up.'],
      note: 'Those who + 복수 동사 → want',
    },
  ],
  visual: [
    { card: 'undermine', answer: 'weaken', options: ['weaken', 'support', 'ignore', 'measure'], note: 'undermine = weaken (약화시키다)' },
    { card: 'facilitate', answer: 'make easier', options: ['make easier', 'make harder', 'delay', 'forbid'], note: 'facilitate = make easier (촉진하다)' },
    { card: 'implicit', answer: 'suggested indirectly', options: ['suggested indirectly', 'stated clearly', 'completely false', 'fully detailed'], note: 'implicit = 암시적인' },
    { card: 'persistent', answer: 'continuing', options: ['continuing', 'brief', 'careless', 'rare'], note: 'persistent = continuing (끈질긴)' },
    { card: 'coherent', answer: 'logically consistent', options: ['logically consistent', 'confusing', 'humorous', 'lengthy'], note: 'coherent = 일관성 있는' },
    { card: 'indifferent', answer: 'unconcerned', options: ['unconcerned', 'interested', 'angry', 'careful'], note: 'indifferent = unconcerned (무관심한)' },
  ],
  reading: [
    {
      passage: 'Many people believe that creativity is a gift given only to a few. However, research suggests that creativity can be ______ through practice and exposure to diverse experiences.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'cultivated',
      options: ['cultivated', 'eliminated', 'purchased', 'hidden'],
      note: '연습과 다양한 경험을 통해 창의성은 "길러질" 수 있습니다.',
    },
    {
      passage: 'When we encounter information that contradicts our beliefs, we often reject it outright. This tendency, known as confirmation bias, can ______ our ability to make objective judgments.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'undermine',
      options: ['undermine', 'improve', 'clarify', 'accelerate'],
      note: '확증 편향은 객관적 판단 능력을 약화시킵니다.',
    },
    {
      passage: 'The value of a map lies not in its accuracy alone but in its ______: a map that shows every detail would be as useless as one that shows nothing.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'selectivity',
      options: ['selectivity', 'color', 'price', 'age'],
      note: '모든 세부를 다 보여 주는 지도는 쓸모없다는 문맥 → 선택성',
    },
    {
      passage: 'Children learn language not by memorizing rules but by ______ patterns from the speech around them.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'extracting',
      options: ['extracting', 'ignoring', 'inventing', 'denying'],
      note: '주변의 말에서 패턴을 "추출"하며 언어를 배웁니다.',
    },
    {
      passage: 'Although technology has made communication faster, it has not necessarily made it more ______; misunderstanding can spread as quickly as clarity.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'meaningful',
      options: ['meaningful', 'expensive', 'complicated', 'frequent'],
      note: '빠른 소통이 곧 의미 있는 소통은 아니라는 문맥입니다.',
    },
    {
      passage: 'The scientist\'s conclusion was ______: it relied on a small sample and ignored several important variables.',
      prompt: '빈칸에 들어갈 말로 가장 알맞은 것은?',
      answer: 'questionable',
      options: ['questionable', 'convincing', 'inevitable', 'precise'],
      note: '표본이 작고 변수를 무시했으므로 결론은 의심스럽습니다.',
    },
  ],
};

const POOLS = { 초등: ELEM, 중등: MID, 고등: HIGH, 수능: SUNEUNG };

/* ============================================================
 * 생성기
 * ========================================================== */

function take(list, start, count) {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(list[(start + i) % list.length]);
  return out;
}

function otherMeanings(words, index, count) {
  const out = [];
  for (let i = 1; out.length < count && i <= words.length; i += 1) {
    const w = words[(index + i) % words.length];
    if (w.ko !== words[index].ko && !out.includes(w.ko)) out.push(w.ko);
  }
  return out;
}

function otherSentences(sentences, index, count) {
  const out = [];
  for (let i = 1; out.length < count && i <= sentences.length; i += 1) {
    const s = sentences[(index + i) % sentences.length];
    if (s.ko !== sentences[index].ko && !out.includes(s.ko)) out.push(s.ko);
  }
  return out;
}

function spellingHint(word) {
  const letters = word.split('');
  return letters.map((ch, i) => (i === 0 || i === letters.length - 1 ? ch : '_')).join(' ');
}

const GAME_META = {
  'GAME-001': { type: 'WORD_TYPING', category: 'VOCABULARY' },
  'GAME-002': { type: 'SPELLING', category: 'VOCABULARY' },
  'GAME-003': { type: 'GRAMMAR_FILL', category: 'GRAMMAR' },
  'GAME-004': { type: 'SENTENCE_ORDER', category: 'SENTENCE' },
  'GAME-005': { type: 'SENTENCE_BUILD', category: 'SENTENCE' },
  'GAME-006': { type: 'MULTIPLE_CHOICE', category: 'VOCABULARY' },
  'GAME-007': { type: 'VISUAL_CHOICE', category: 'VISUAL' },
  'GAME-009': { type: 'LISTENING_CHOICE', category: 'LISTENING' },
};

function q(gameCode, levelTag, payload) {
  return {
    game_code: gameCode,
    question_type: GAME_META[gameCode].type,
    category: GAME_META[gameCode].category,
    level: LEGACY_LEVEL[levelTag],
    level_tag: levelTag,
    ...payload,
  };
}

/**
 * 한 레벨의 8종 게임 문제를 만든다.
 * @param {string} levelTag 초등 | 중등 | 고등 | 수능
 * @returns {Array} Question 행 배열
 */
export function buildLevelQuestions(levelTag) {
  const pool = POOLS[levelTag];
  if (!pool) return [];
  const rows = [];
  const words = pool.words;

  // GAME-001 단어 타이핑 (8문항)
  take(words, 0, 8).forEach((w) => {
    rows.push(q('GAME-001', levelTag, {
      question_text: w.ko,
      answer: w.en,
      explanation: `${w.en} = '${w.ko}'`,
      extra_data: { word_length: w.en.length },
    }));
  });

  // GAME-002 스펠링 챌린지 (6문항)
  take(words, 8, 6).forEach((w) => {
    rows.push(q('GAME-002', levelTag, {
      question_text: w.ko,
      answer: w.en,
      explanation: `${w.en} = '${w.ko}' · 첫 글자 ${w.en[0]}, ${w.en.length}글자`,
      extra_data: { hint: spellingHint(w.en), word_length: w.en.length },
    }));
  });

  // GAME-003 문법 빈칸 (8문항)
  pool.grammar.forEach((g) => {
    rows.push(q('GAME-003', levelTag, {
      question_text: g.text,
      answer: g.answer,
      option_1: g.options[0],
      option_2: g.options[1],
      option_3: g.options[2],
      option_4: g.options[3],
      explanation: g.note,
    }));
  });

  // GAME-004 문장 어순 배열 (6문항)
  take(pool.sentences, 0, 6).forEach((s) => {
    rows.push(q('GAME-004', levelTag, {
      question_text: s.ko,
      answer: s.en,
      explanation: `정답: ${s.en}`,
      extra_data: { tokens: s.en.split(' ') },
    }));
  });

  // GAME-005 영작 문장 완성 (5문항)
  take(pool.sentences, 6, 5).forEach((s) => {
    rows.push(q('GAME-005', levelTag, {
      question_text: s.ko,
      answer: s.en,
      explanation: `정답: ${s.en}`,
      extra_data: { word_count: s.en.split(' ').length },
    }));
  });

  // GAME-006 단어 뜻 객관식 + 독해 (4 + 독해 전체)
  take(words, 2, 4).forEach((w, i) => {
    const idx = (2 + i) % words.length;
    const options = [w.ko, ...otherMeanings(words, idx, 3)];
    rows.push(q('GAME-006', levelTag, {
      question_text: `${w.en}의 뜻은?`,
      answer: w.ko,
      option_1: options[0],
      option_2: options[1],
      option_3: options[2],
      option_4: options[3],
      explanation: `${w.en} = ${w.ko}`,
    }));
  });
  pool.reading.forEach((r) => {
    rows.push(q('GAME-006', levelTag, {
      question_text: r.prompt,
      answer: r.answer,
      option_1: r.options[0],
      option_2: r.options[1],
      option_3: r.options[2],
      option_4: r.options[3],
      explanation: `${r.note}${r.passage ? `\n\n[지문] ${r.passage}` : ''}`,
      extra_data: { passage: r.passage || '' },
    }));
  });

  // GAME-007 그림/단어 카드 보고 고르기 (6문항)
  pool.visual.forEach((v) => {
    const isEmoji = !/[a-z]/i.test(v.card);
    rows.push(q('GAME-007', levelTag, {
      question_text: isEmoji ? '그림에 알맞은 영어 단어는?' : '단어 카드와 의미가 가장 가까운 것은?',
      answer: v.answer,
      option_1: v.options[0],
      option_2: v.options[1],
      option_3: v.options[2],
      option_4: v.options[3],
      explanation: v.note,
      extra_data: { card: v.card, is_emoji: isEmoji },
    }));
  });

  // GAME-009 듣고 정답 선택 (8문항) — Web Speech API 로 읽어 준다.
  if (levelTag === '고등' || levelTag === '수능') {
    take(pool.sentences, 2, 8).forEach((s, i) => {
      const idx = (2 + i) % pool.sentences.length;
      const options = [s.ko, ...otherSentences(pool.sentences, idx, 3)];
      rows.push(q('GAME-009', levelTag, {
        question_text: '음성을 듣고 문장의 의미로 가장 알맞은 것을 고르세요.',
        answer: s.ko,
        option_1: options[0],
        option_2: options[1],
        option_3: options[2],
        option_4: options[3],
        explanation: `재생된 문장: ${s.en}`,
        extra_data: { speak_text: s.en, speak_lang: 'en-US' },
      }));
    });
  } else {
    take(words, 10, 8).forEach((w, i) => {
      const idx = (10 + i) % words.length;
      const options = [w.ko, ...otherMeanings(words, idx, 3)];
      rows.push(q('GAME-009', levelTag, {
        question_text: '음성을 듣고 알맞은 뜻을 고르세요.',
        answer: w.ko,
        option_1: options[0],
        option_2: options[1],
        option_3: options[2],
        option_4: options[3],
        explanation: `재생된 단어: ${w.en} (${w.ko})`,
        extra_data: { speak_text: w.en, speak_lang: 'en-US' },
      }));
    });
  }

  return rows;
}

/** 4개 레벨 전체 문제 */
export function buildLevelQuestionsAll() {
  return LEVEL_TAGS.flatMap((tag) => buildLevelQuestions(tag));
}

let countCache = null;

/** 레벨 × 게임별 문항 수 (학생 레벨 선택 화면 표시용) */
export function levelGameCounts() {
  if (countCache) return countCache;
  const out = {};
  LEVEL_TAGS.forEach((tag) => {
    out[tag] = {};
    buildLevelQuestions(tag).forEach((row) => {
      out[tag][row.game_code] = (out[tag][row.game_code] || 0) + 1;
    });
  });
  countCache = out;
  return out;
}

/** 레벨별 문항 수 (화면 표시용) */
export function levelCounts() {
  const out = {};
  LEVEL_TAGS.forEach((tag) => {
    out[tag] = buildLevelQuestions(tag).length;
  });
  return out;
}
