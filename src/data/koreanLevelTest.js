/**
 * koreanLevelTest.js — 코리언클릭 국제교육원 '통합 입학진단 테스트'
 *
 * 성헌님 확정(2026-12-17, 추가)
 *  · 초급/중급을 나눠 고르게 하지 않는다. **1개 통합 진단**으로 시작한다.
 *  · 초급 6문항을 기준(4문항) 이상 맞히면 자동으로 중급 6문항이 이어서 출제된다.
 *  · 최종 점수로 **초급반(목요일 1교시) / 중급반(목요일 2교시)** 자동 배정.
 *  · "한국인처럼 말하기" 5영역 점수를 함께 낸다.
 *      ① 동사 시제(과거·현재·미래) ② 의문문·부정문 ③ 문장 나열(어순)
 *      ④ 핵심 표현 ⑤ 즉문즉답/아바타 반응
 *    → 이 점수표가 약점 맞춤 숙제(§3)의 기준이 된다.
 *
 * 규칙
 *  · 문항은 한국어 학습자 기준 — 문제는 한국어, 영어 안내를 함께 둔다.
 *  · 보기 순서는 문항 id 로 고정해 섞는다(정답이 늘 첫 번째가 되지 않게).
 */

export const KOREAN_DOMAINS = [
  { id: 'tense', label: '동사 시제', label_en: 'Verb tense', emoji: '⏳', desc: '과거 · 현재 · 미래' },
  { id: 'question', label: '의문문 · 부정문', label_en: 'Questions & negatives', emoji: '❓', desc: '묻기 · 아니라고 말하기' },
  { id: 'order', label: '문장 나열(어순)', label_en: 'Word order', emoji: '🧩', desc: '단어를 문장 순서로' },
  { id: 'phrase', label: '핵심 표현', label_en: 'Key expressions', emoji: '💬', desc: '수업·생활 표현' },
  { id: 'reaction', label: '즉문즉답 · 아바타 반응', label_en: 'Quick response', emoji: '⚡', desc: '듣고 바로 대답' },
];

export const KOREAN_LEVEL_TEST = {
  id: 'korean-admission',
  title: '통합 입학진단',
  title_en: 'Admission diagnostic',
  minutes: 3,
  partA_count: 6,
  partB_count: 6,
  /** 초급 6문항 중 이만큼 맞히면 중급 문항이 이어서 나온다 */
  partA_pass: 4,
  /** 중급 6문항 중 이만큼 맞히면 중급반 */
  partB_pass: 4,
  intro: '초급 6문항 → (기준 통과 시) 중급 6문항. 3분이면 끝나고, 점수로 초급반(목 1교시) 또는 중급반(목 2교시)이 정해집니다.',
  intro_en: '6 beginner items, then 6 intermediate items if you pass. About 3 minutes.',
  domains: KOREAN_DOMAINS,
  sections: KOREAN_DOMAINS,
  questions: [
    /* ───────── 초급 6문항 ───────── */
    {
      id: 'ad-a1', part: 'A', domain: 'phrase',
      q: '"안녕하세요" 는 무슨 뜻일까요?', q_en: 'What does 안녕하세요 mean?',
      options: ['Hello', 'Thank you', 'Goodbye', 'Sorry'], answer: 0,
      why: '안녕하세요 = Hello. 만날 때 하는 첫 인사입니다.',
    },
    {
      id: 'ad-a2', part: 'A', domain: 'phrase',
      q: '"감사합니다" 는 언제 말해요?', q_en: 'When do you say 감사합니다?',
      options: ['고마울 때', '헤어질 때', '물을 살 때', '이름을 물을 때'], answer: 0,
      why: '감사합니다 = Thank you. 고마울 때 씁니다.',
    },
    {
      id: 'ad-a3', part: 'A', domain: 'order',
      q: '가장 자연스러운 문장은?', q_en: 'Which sentence is in the right order?',
      options: ['저는 학생이에요.', '학생은 저 이에요.', '저는 이에요 학생.', '학생이에요 저는요.'], answer: 0,
      why: '한국어는 "주어 + 서술어" 순서입니다 — 저는 + 학생이에요.',
    },
    {
      id: 'ad-a4', part: 'A', domain: 'tense',
      q: '"먹어요" 는 언제 일일까요?', q_en: 'When does 먹어요 happen?',
      options: ['지금 (현재)', '어제 (과거)', '내일 (미래)', '작년 (과거)'], answer: 0,
      why: '먹어요 = eat (present). 과거는 먹었어요, 미래는 먹을 거예요.',
    },
    {
      id: 'ad-a5', part: 'A', domain: 'question',
      q: '"이거 뭐예요?" 의 뜻은?', q_en: 'What does 이거 뭐예요? mean?',
      options: ['What is this?', 'Where is this?', 'How much is this?', 'Who is this?'], answer: 0,
      why: '뭐 = what. 이거 = this. 무언가를 물을 때 씁니다.',
    },
    {
      id: 'ad-a6', part: 'A', domain: 'reaction',
      q: '처음 만난 사람에게 알맞은 말은?', q_en: 'What do you say when you meet someone for the first time?',
      options: ['만나서 반가워요.', '안녕히 가세요.', '얼마예요?', '배고파요.'], answer: 0,
      why: '만나서 반가워요 = Nice to meet you.',
    },

    /* ───────── 중급 6문항 (초급 기준 통과 시) ───────── */
    {
      id: 'ad-b1', part: 'B', domain: 'tense',
      q: '"먹다" 의 과거형은?', q_en: 'What is the past form of 먹다?',
      options: ['먹었어요', '먹어요', '먹을 거예요', '먹다'], answer: 0,
      why: 'ㅓ 뒤에는 -었어요 → 먹었어요 (ate).',
    },
    {
      id: 'ad-b2', part: 'B', domain: 'tense',
      q: '"가다" 의 미래형은?', q_en: 'What is the future form of 가다?',
      options: ['갈 거예요', '갔어요', '가요', '가다'], answer: 0,
      why: '받침이 없으므로 -ㄹ 거예요 → 갈 거예요 (will go).',
    },
    {
      id: 'ad-b3', part: 'B', domain: 'question',
      q: '"가요" 를 부정문으로 바꾸면?', q_en: 'Which is the negative of 가요?',
      options: ['안 가요', '못 가요?', '가요 안', '가요요'], answer: 0,
      why: '짧은 부정은 동사 앞에 "안" — 안 가요 (I don\'t go).',
    },
    {
      id: 'ad-b4', part: 'B', domain: 'order',
      q: '단어를 바르게 나열한 문장은? (저는 / 매일 / 한국어를 / 공부해요)',
      q_en: 'Which ordering makes a natural sentence?',
      options: ['저는 매일 한국어를 공부해요.', '매일 저는 공부해요 한국어를.', '한국어를 저는 매일 공부해요요.', '공부해요 저는 매일 한국어를.'],
      answer: 0,
      why: '주어 + 시간 + 목적어 + 서술어 순서가 가장 자연스럽습니다.',
    },
    {
      id: 'ad-b5', part: 'B', domain: 'phrase',
      q: '"얼마예요?" 는 언제 써요?', q_en: 'When do you say 얼마예요?',
      options: ['값을 물을 때', '시간을 물을 때', '이름을 물을 때', '장소를 물을 때'], answer: 0,
      why: '얼마 = how much. 가게에서 값을 물을 때 씁니다.',
    },
    {
      id: 'ad-b6', part: 'B', domain: 'reaction',
      q: '친구: "주말에 뭐 했어요?" — 알맞은 대답은?', q_en: 'Friend: "What did you do on the weekend?" Pick the right answer.',
      options: ['친구를 만났어요.', '친구를 만나요.', '친구를 만날 거예요.', '친구를 만나고 있어요.'], answer: 0,
      why: '물음이 과거(했어요)이므로 대답도 과거형 — 만났어요.',
    },
  ],
};

/** 보기 순서를 문항 id 로 고정해 섞는다 */
function shuffledQuestion(q) {
  const options = [...q.options];
  const seed = q.id.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100000, 11);
  for (let k = options.length - 1; k > 0; k -= 1) {
    const j = (seed + k * 53) % (k + 1);
    [options[k], options[j]] = [options[j], options[k]];
  }
  const answer = q.options[q.answer];
  return { ...q, options, answer, answerIndex: options.indexOf(answer) };
}

/** 전체 문항(초급 A → 중급 B 순서) */
export function levelTestQuestions() {
  return KOREAN_LEVEL_TEST.questions.map(shuffledQuestion);
}

/** 초급 6문항만 */
export function partAQuestions() {
  return levelTestQuestions().filter((q) => q.part === 'A');
}

/** 중급 6문항만 */
export function partBQuestions() {
  return levelTestQuestions().filter((q) => q.part === 'B');
}

/**
 * 채점 — 초급 결과로 중급 출제 여부와 최종 반을 정한다.
 * @param {Record<string,string>} answers  { [문항id]: 고른 보기 }
 */
export function scoreDiagnostic(answers = {}) {
  const questions = levelTestQuestions();
  const aQuestions = questions.filter((q) => q.part === 'A');
  const bQuestions = questions.filter((q) => q.part === 'B');

  const domainHit = {};
  for (const d of KOREAN_DOMAINS) domainHit[d.id] = { correct: 0, total: 0 };
  const hit = (q) => answers?.[q.id] === q.answer;

  let partACorrect = 0;
  for (const q of aQuestions) {
    domainHit[q.domain].total += 1;
    if (hit(q)) { partACorrect += 1; domainHit[q.domain].correct += 1; }
  }
  const partA = { correct: partACorrect, total: aQuestions.length, score: Math.round((partACorrect / aQuestions.length) * 100) };
  const advanced = partACorrect >= KOREAN_LEVEL_TEST.partA_pass;

  let partBCorrect = 0;
  if (advanced) {
    for (const q of bQuestions) {
      domainHit[q.domain].total += 1;
      if (hit(q)) { partBCorrect += 1; domainHit[q.domain].correct += 1; }
    }
  }
  const partB = { correct: partBCorrect, total: bQuestions.length, taken: advanced, score: advanced ? Math.round((partBCorrect / bQuestions.length) * 100) : 0 };

  const level = advanced && partBCorrect >= KOREAN_LEVEL_TEST.partB_pass ? 'intermediate' : 'beginner';
  const attempted = partA.total + (advanced ? partB.total : 0);
  const correct = partACorrect + partBCorrect;
  const score = attempted ? Math.round((correct / attempted) * 100) : 0;

  const domains = {};
  for (const d of KOREAN_DOMAINS) {
    const row = domainHit[d.id];
    domains[d.id] = { correct: row.correct, total: row.total, score: row.total ? Math.round((row.correct / row.total) * 100) : 0 };
  }
  // 약점 = 70점 미만 (시도한 영역만)
  const weak = KOREAN_DOMAINS
    .filter((d) => domains[d.id].total > 0 && domains[d.id].score < 70)
    .map((d) => d.id);

  return {
    level, score, correct, total: attempted,
    partA, partB, advanced,
    domains,
    weak,
    bySection: domains, // 기존 화면 호환
  };
}

/** 예전 이름 호환 — 전체 문항을 모두 푼 경우의 채점 */
export function scoreLevelTest(answers = {}) {
  return scoreDiagnostic(answers);
}
