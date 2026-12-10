/**
 * AI 비서 "단어 N개 만들어줘" 명령용 내장 단어 은행.
 * 외부 LLM 호출 없이 과금 0원으로 즉시 단어 세트를 만든다.
 * [영단어, 뜻, 품사] 형태.
 */

const UNITS = {
  중1: {
    1: [
      ['introduce', '소개하다', '동사'],
      ['favorite', '가장 좋아하는', '형용사'],
      ['hobby', '취미', '명사'],
      ['usually', '보통', '부사'],
      ['borrow', '빌리다', '동사'],
      ['together', '함께', '부사'],
      ['weather', '날씨', '명사'],
      ['practice', '연습하다', '동사'],
      ['different', '다른', '형용사'],
      ['remember', '기억하다', '동사'],
    ],
    2: [
      ['healthy', '건강한', '형용사'],
      ['exercise', '운동하다', '동사'],
      ['breakfast', '아침 식사', '명사'],
      ['between', '~사이에', '전치사'],
      ['prepare', '준비하다', '동사'],
      ['important', '중요한', '형용사'],
      ['museum', '박물관', '명사'],
      ['decide', '결정하다', '동사'],
      ['famous', '유명한', '형용사'],
      ['weekend', '주말', '명사'],
    ],
  },
  중2: {
    1: [
      ['experience', '경험', '명사'],
      ['volunteer', '자원봉사자', '명사'],
      ['improve', '향상시키다', '동사'],
      ['environment', '환경', '명사'],
      ['responsible', '책임 있는', '형용사'],
      ['challenge', '도전', '명사'],
      ['communicate', '의사소통하다', '동사'],
      ['culture', '문화', '명사'],
      ['opportunity', '기회', '명사'],
      ['suggest', '제안하다', '동사'],
    ],
    2: [
      ['compare', '비교하다', '동사'],
      ['invention', '발명', '명사'],
      ['discover', '발견하다', '동사'],
      ['probably', '아마도', '부사'],
      ['scientist', '과학자', '명사'],
      ['although', '비록 ~일지라도', '접속사'],
      ['increase', '증가하다', '동사'],
      ['reason', '이유', '명사'],
      ['instead', '대신에', '부사'],
      ['develop', '발달시키다', '동사'],
    ],
    3: [
      ['achieve', '성취하다', '동사'],
      ['ability', '능력', '명사'],
      ['effort', '노력', '명사'],
      ['confident', '자신감 있는', '형용사'],
      ['goal', '목표', '명사'],
      ['encourage', '격려하다', '동사'],
      ['failure', '실패', '명사'],
      ['success', '성공', '명사'],
      ['challenge', '도전하다', '동사'],
      ['improve', '개선하다', '동사'],
    ],
  },
  중3: {
    1: [
      ['tradition', '전통', '명사'],
      ['celebrate', '기념하다', '동사'],
      ['ancestor', '조상', '명사'],
      ['custom', '관습', '명사'],
      ['respect', '존경하다', '동사'],
      ['generation', '세대', '명사'],
      ['preserve', '보존하다', '동사'],
      ['festival', '축제', '명사'],
      ['meaning', '의미', '명사'],
      ['various', '다양한', '형용사'],
    ],
    2: [
      ['pollution', '오염', '명사'],
      ['reduce', '줄이다', '동사'],
      ['recycle', '재활용하다', '동사'],
      ['energy', '에너지', '명사'],
      ['protect', '보호하다', '동사'],
      ['cause', '원인', '명사'],
      ['serious', '심각한', '형용사'],
      ['global', '세계적인', '형용사'],
      ['solution', '해결책', '명사'],
      ['citizen', '시민', '명사'],
    ],
  },
  고1: {
    1: [
      ['analyze', '분석하다', '동사'],
      ['evidence', '증거', '명사'],
      ['significant', '중요한', '형용사'],
      ['consist', '구성되다', '동사'],
      ['approach', '접근하다', '동사'],
      ['conclude', '결론짓다', '동사'],
      ['impact', '영향', '명사'],
      ['vary', '다양해지다', '동사'],
      ['establish', '확립하다', '동사'],
      ['concept', '개념', '명사'],
    ],
  },
};

const FALLBACK = [
  ['achieve', '성취하다', '동사'],
  ['ability', '능력', '명사'],
  ['effort', '노력', '명사'],
  ['confident', '자신감 있는', '형용사'],
  ['goal', '목표', '명사'],
  ['encourage', '격려하다', '동사'],
  ['improve', '향상시키다', '동사'],
  ['challenge', '도전', '명사'],
  ['success', '성공', '명사'],
  ['practice', '연습하다', '동사'],
  ['reason', '이유', '명사'],
  ['culture', '문화', '명사'],
];

export const KNOWN_UNITS = Object.keys(UNITS).map((grade) => ({
  grade,
  units: Object.keys(UNITS[grade]).map((u) => Number(u)),
}));

export function generateWordSet({ grade = '중2', unit = 1, count = 10 } = {}) {
  const gradeKey = Object.keys(UNITS).find((g) => String(grade).includes(g)) || null;
  const unitKey = String(unit);
  const pool =
    gradeKey && UNITS[gradeKey] && UNITS[gradeKey][unitKey]
      ? UNITS[gradeKey][unitKey]
      : null;

  const rotated = pool || FALLBACK;

  const n = Math.max(1, Math.min(20, Number(count) || 10));
  const words = [];
  for (let i = 0; i < n; i += 1) {
    words.push(rotated[i % rotated.length]);
  }
  return {
    grade: gradeKey || grade || '중2',
    unit: pool ? Number(unitKey) : null,
    matched: !!pool,
    words: words.map(([en, ko, pos], idx) => ({ no: idx + 1, en, ko, pos })),
  };
}

export function formatWordSetText(set) {
  const head = set.matched
    ? `${set.grade} ${set.unit}단원 단어 ${set.words.length}개`
    : `요청하신 단어 ${set.words.length}개 (내장 단어 은행 기준)`;
  const body = set.words.map((w) => `${w.no}. ${w.en} - ${w.ko} (${w.pos})`).join('\n');
  return `${head}\n\n${body}\n\n※ 수업 자료에 붙여 넣으면 바로 숙제·게임 문제로 쓸 수 있습니다.`;
}
