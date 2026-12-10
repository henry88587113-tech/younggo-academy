/**
 * 학원 공개 사이트 "2분 무료 영어 레벨·성향 체험" 문제/결과 계산.
 * 가입 없이 3문제를 풀고 결과 카드 + 상담 신청으로 이어진다.
 */

export const TRIAL_SECONDS = 120;

export const TRIAL_QUESTIONS = [
  {
    id: 'q1',
    type: 'VOCABULARY',
    typeLabel: '어휘',
    prompt: '다음 중 "성취하다"에 가장 가까운 영어 단어는?',
    options: ['achieve', 'arrive', 'avoid', 'attend'],
    answer: 0,
    explain: 'achieve = 성취하다. arrive(도착하다), avoid(피하다), attend(참석하다)와 구분해요.',
  },
  {
    id: 'q2',
    type: 'GRAMMAR',
    typeLabel: '문법',
    prompt: '빈칸에 알맞은 말은? "She ___ to school every morning."',
    options: ['go', 'goes', 'going', 'gone'],
    answer: 1,
    explain: '주어가 3인칭 단수(She)이고 습관을 나타내므로 goes를 씁니다.',
  },
  {
    id: 'q3',
    type: 'READING',
    typeLabel: '독해',
    prompt: '"Tom practices English for ten minutes every day." Tom에 대해 맞는 것은?',
    options: [
      'He studies English every day.',
      'He never studies English.',
      'He studies English once a month.',
      'He studies math every day.',
    ],
    answer: 0,
    explain: 'every day = 매일. 매일 10분씩 영어를 연습한다는 뜻이에요.',
  },
];

const LEVEL_BY_SCORE = {
  3: { code: 'ADVANCED', label: '심화 도전', classHint: '심화·내신 대비반' },
  2: { code: 'INTERMEDIATE', label: '탄탄한 기본', classHint: '중급 문법·어휘반' },
  1: { code: 'BASIC', label: '기초 다지기', classHint: '기초 파닉스·단어반' },
  0: { code: 'START', label: '첫 걸음', classHint: '기초 파닉스반' },
};

const STYLE_BY_TYPE = {
  VOCABULARY: { code: 'WORD', label: '어휘 흡수형', desc: '단어를 빠르게 익히고 게임에서 강해요' },
  GRAMMAR: { code: 'RULE', label: '규칙 정리형', desc: '문법 규칙을 이해하면 오래 기억해요' },
  READING: { code: 'MEANING', label: '문장 이해형', desc: '문장 속 의미를 잡아내는 힘이 좋아요' },
};

/**
 * @param answers number[] (각 문제 선택 index, 미응답은 -1)
 * @param elapsedSeconds 실제 풀이 시간
 */
export function gradeTrial(answers, elapsedSeconds = 0) {
  let correct = 0;
  const correctTypes = [];
  TRIAL_QUESTIONS.forEach((q, i) => {
    if (answers[i] === q.answer) {
      correct += 1;
      correctTypes.push(q.type);
    }
  });

  const level = LEVEL_BY_SCORE[correct] || LEVEL_BY_SCORE[0];

  let style;
  if (correctTypes.length === 0 || correctTypes.length === 3) {
    style = { code: 'BALANCE', label: '균형 성장형', desc: '어휘·문법·독해를 고르게 키우면 가장 빨라요' };
  } else if (correctTypes.length === 1) {
    style = STYLE_BY_TYPE[correctTypes[0]];
  } else {
    style = { code: 'MULTI', label: '복합 강점형', desc: `${correctTypes.map((t) => STYLE_BY_TYPE[t].label).join(' · ')} 강점` };
  }

  const speed = elapsedSeconds > 0 && elapsedSeconds <= 60 ? '빠른 판단' : '차분한 풀이';

  return {
    correct,
    total: TRIAL_QUESTIONS.length,
    level,
    style,
    speed,
    summary: `${correct}문제 정답 · ${speed}`,
    recommend: `${level.classHint}에서 시작하는 것을 추천합니다.`,
  };
}

export function buildTrialResultText({ academyName, studentName, result }) {
  return [
    `[${academyName}] 2분 무료 영어 테스트 결과`,
    studentName ? `· 이름: ${studentName}` : null,
    `· 결과: ${result.correct}/${result.total} 정답 (${result.level.label})`,
    `· 학습 성향: ${result.style.label} — ${result.style.desc}`,
    `· 추천: ${result.recommend}`,
    '· PLAYON 게임 학습으로 10분만 해도 오늘의 복습이 끝납니다.',
  ]
    .filter(Boolean)
    .join('\n');
}
