/**
 * textClean.js — AI 튜터가 만든 한국어 문장 정리
 *
 * 문제
 *  · 실시간 AI가 한국어 설명을 만들 때 한국 사람 이름을 로마자로 섞어 쓰는 경우가 있다.
 *    ("손 Heung-min 선수" 처럼 한글과 영어가 한 문장에 섞여 깨져 보인다)
 *
 * 해결
 *  · 한국어 문장에만 적용한다. (영어 답변 reply_en 에는 적용하지 않는다)
 *  · 잘 알려진 로마자 이름을 한글로 되돌리고, 한글 사이에 홀로 떨어진 로마자 조각을 정리한다.
 *  · 프롬프트에도 "한국어 문장에서는 이름을 한글로" 를 함께 지시해 재발을 줄인다.
 */

/** 로마자로 쓰인 한국 인물 이름 → 한글 (자주 나오는 이름만) */
const NAME_FIXES = [
  [/(?:손\s*)?Heung[-\s]?min\s*Son/gi, '손흥민'],
  [/Son\s*Heung[-\s]?min/gi, '손흥민'],
  [/손\s*Heung[-\s]?min/gi, '손흥민'],
  [/(?:김\s*)?Yuna\s*Kim/gi, '김연아'],
  [/Kim\s*Yuna/gi, '김연아'],
  [/김\s*Yuna/gi, '김연아'],
  [/Park\s*Ji[-\s]?sung/gi, '박지성'],
  [/박\s*Ji[-\s]?sung/gi, '박지성'],
  [/Ryu\s*Hyun[-\s]?jin/gi, '류현진'],
  [/류\s*Hyun[-\s]?jin/gi, '류현진'],
  [/Bong\s*Joon[-\s]?ho/gi, '봉준호'],
  [/봉\s*Joon[-\s]?ho/gi, '봉준호'],
  [/Lee\s*Kang[-\s]?in/gi, '이강인'],
  [/이\s*Kang[-\s]?in/gi, '이강인'],
  [/Kimchi/gi, '김치'],
];

/** 한글 사이에 홀로 남은 로마자 이름(하이픈 든 이름) — 이것만 지운다 */
const ORPHAN_LATIN = /([가-힣])\s+([A-Z][a-z]+-[A-Z][a-z]+)\s+([가-힣])/g;

export function cleanKoreanMixed(value) {
  let s = String(value || '');
  if (!s) return '';
  for (const [re, to] of NAME_FIXES) s = s.replace(re, to);
  // 남은 로마자 이름 조각("손 Heung-min 같은")만 지운다. 뜻 있는 영어 단어는 그대로 둔다.
  s = s.replace(ORPHAN_LATIN, (match, before, latin, after) => `${before} ${after}`);
  return s.replace(/\s{2,}/g, ' ').trim();
}

/** 교정 카드의 한국어 설명 묶음 정리 */
export function cleanCorrectionKo(correction) {
  if (!correction || typeof correction !== 'object') return correction;
  return {
    ...correction,
    tips: Array.isArray(correction.tips) ? correction.tips.map(cleanKoreanMixed).filter(Boolean) : correction.tips,
    issues: Array.isArray(correction.issues)
      ? correction.issues.map((issue) => ({ ...issue, why: cleanKoreanMixed(issue.why) }))
      : correction.issues,
  };
}
