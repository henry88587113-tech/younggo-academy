// DEMO 전용 데이터. 운영 Question Entity와 완전히 분리된 독립 데모 데이터.
// 향후 공통 GAME ENGINE 구축 시 이 구조가 운영 엔진을 강제하지 않도록 독립 유지.

export const DEMO_GAMES = [
  {
    id: 'DEMO-GAME-001',
    title: '영단어 객관식',
    description: '영어 단어의 올바른 뜻을 고르는 간단 게임입니다.',
    accent: 'from-indigo-500 to-violet-500',
    questions: [
      { question: 'Apple의 뜻은?', options: ['사과', '바나나', '포도', '수박'], answer: 0 },
      { question: 'Book의 뜻은?', options: ['연필', '책', '지우개', '자'], answer: 1 },
      { question: 'School의 뜻은?', options: ['병원', '학교', '도서관', '공원'], answer: 1 },
      { question: 'Water의 뜻은?', options: ['불', '흙', '물', '공기'], answer: 2 },
      { question: 'Friend의 뜻은?', options: ['가족', '친구', '선생님', '이웃'], answer: 1 },
      { question: 'Happy의 뜻은?', options: ['슬픈', '화난', '행복한', '피곤한'], answer: 2 },
    ],
  },
  {
    id: 'DEMO-GAME-002',
    title: '간단 영어 퀴즈',
    description: '기초 영어 문법과 표현을 확인하는 객관식 퀴즈입니다.',
    accent: 'from-emerald-500 to-teal-500',
    questions: [
      {
        question: '"I ___ a student." 빈칸에 알맞은 단어는?',
        options: ['am', 'is', 'are', 'be'],
        answer: 0,
      },
      {
        question: '"She ___ apples." 올바른 동사는?',
        options: ['like', 'likes', 'liking', 'liked'],
        answer: 1,
      },
      {
        question: '"They ___ playing soccer." 빈칸에 알맞은 단어는?',
        options: ['is', 'am', 'are', 'be'],
        answer: 2,
      },
      {
        question: '"Thank you."의 응답으로 가장 자연스러운 것은?',
        options: ['You are welcome', 'See you', 'Good night', 'Sorry'],
        answer: 0,
      },
      {
        question: '"book"의 복수형은?',
        options: ['books', 'bookes', 'bookies', 'book'],
        answer: 0,
      },
    ],
  },
];