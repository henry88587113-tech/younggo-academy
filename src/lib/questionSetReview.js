/**
 * questionSetReview.js — 새 문항 **2중 검수** (구조 검수 → 언어·의심 검수)
 *
 * 성헌님 확정(2026-12-17) 안전망 ②·④:
 *  ② 새 문항을 추가·이식할 때는 자동 검수 2단계를 반드시 통과해야 한다.
 *  ④ 교사가 문제를 업로드할 때 빈 보기·정답 누락·트랙(언어) 혼용을 **저장 전에** 막는다.
 *
 * 1단계 (구조): 문제·정답 누락, 보기 부족/중복, 정답이 보기에 정확히 1개, 같은 문제 중복, 제어문자·깨짐
 * 2단계 (언어·의심): 트랙 혼용(영어 세트에 한국어 정답 등), 흔한 오타, 복수 정답 의심(보기가 서로를 포함),
 *                   공백·문장부호 이상, 자모만 있는 문자열
 *
 * 화면(교사 업로드)·스크립트(scripts/question-review.mjs)·qa-gate 가 같은 함수를 쓴다 — 규칙이 한 곳에만 있다.
 */
import { hasHangul, hasLatin, TRACK } from './trackGuard.js';

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/;
const JAMO_ONLY = /^[\u3131-\u318E\u1100-\u11FF]+$/;

/** 흔한 한국어 오타 — 학습자가 틀린 철자를 배우면 안 된다 */
export const KOREAN_TYPOS = [
  ['어려워여', '어려워요'], ['안되요', '안 돼요'], ['되요', '돼요'], ['몇일', '며칠'],
  ['역활', '역할'], ['금새', '금세'], ['왠일', '웬일'], ['오랫만', '오랜만'],
  ['설겆이', '설거지'], ['뵈요', '봬요'], ['할께', '할게'], ['갯수', '개수'],
  ['데이타', '데이터'], ['컨텐츠', '콘텐츠'], ['희안', '희한'], ['않해', '안 해'],
  ['웬지', '왠지'], ['어떻해', '어떻게'],
];

/** 흔한 영어 철자 오타 */
export const ENGLISH_TYPOS = [
  ['teh', 'the'], ['recieve', 'receive'], ['seperate', 'separate'], ['occured', 'occurred'],
  ['definately', 'definitely'], ['adress', 'address'], ['enviroment', 'environment'],
  ['tomorow', 'tomorrow'], ['becuase', 'because'], ['wich', 'which'],
];

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const normKey = (s) => norm(s).normalize('NFKC').replace(/[.,?!'"()~·]/g, '').toLowerCase();

function push(list, index, where, message, level = 'error') {
  list.push({ index, where, message, level });
}

/** 1단계 — 구조 검수
 *  opts.duplicateLevel : 'error'(교사 업로드 세트 — 같은 문제를 두 번 낼 이유가 없다) | 'warn'(문제은행 전수 — 코스별 재사용이 있다)
 */
export function reviewStructure(items, opts = {}) {
  const dupLevel = opts.duplicateLevel === 'warn' ? 'warn' : 'error';
  const problems = [];
  const list = Array.isArray(items) ? items : [];
  if (!list.length) push(problems, -1, '세트', '문항이 하나도 없음');
  const seen = new Map();
  const promptSeen = new Map();
  list.forEach((item, index) => {
    const where = `문항 ${index + 1}`;
    const prompt = norm(item?.prompt);
    const answer = norm(item?.answer);
    const options = Array.isArray(item?.options) ? item.options.map(norm).filter(Boolean) : [];
    if (!prompt) push(problems, index, where, '문제 문장이 비어 있음');
    if (!answer && item?.kind !== 'vocab') push(problems, index, where, '정답이 비어 있음');
    // 보기: 하나라도 빈 칸이면 화면에 '보기3'처럼 빈 버튼이 생긴다
    const rawOptions = Array.isArray(item?.options) ? item.options : [];
    rawOptions.forEach((opt, oi) => {
      if (!norm(opt)) push(problems, index, where, `보기 ${oi + 1}가 비어 있음`);
    });
    if (rawOptions.length && rawOptions.length < 2) push(problems, index, where, '보기가 1개뿐');
    if (options.length >= 2) {
      const keys = options.map(normKey);
      if (new Set(keys).size !== keys.length) push(problems, index, where, `같은 보기가 두 번: ${options.join(' / ').slice(0, 60)}`);
      if (answer && keys.filter((k) => k === normKey(answer)).length !== 1) {
        push(problems, index, where, `정답이 보기에 정확히 1개가 아님: "${answer.slice(0, 30)}"`);
      }
    }
    if (prompt) {
      const key = `${normKey(prompt)}|${normKey(answer)}`;
      if (seen.has(key)) push(problems, index, where, `같은 문제·정답이 중복됨 (앞: ${seen.get(key) + 1}번)`, dupLevel);
      else seen.set(key, index);
      const promptKey = normKey(prompt);
      if (!promptSeen.has(promptKey)) promptSeen.set(promptKey, index);
      else if (promptSeen.get(promptKey) !== index) push(problems, index, where, '같은 문제 문장이 여러 번 나옴(정답은 다름)', 'warn');
    }
    const blob = [prompt, answer, ...options, item?.explanation, item?.ko, item?.en].filter(Boolean).join(' ');
    if (CONTROL.test(blob)) push(problems, index, where, '제어문자가 들어 있음');
    if (ZERO_WIDTH.test(blob)) push(problems, index, where, '제로폭 문자가 들어 있음');
    if (blob !== blob.normalize('NFC')) push(problems, index, where, '한글 NFD 깨짐(조합 안 된 글자)');
    if (JAMO_ONLY.test(prompt)) push(problems, index, where, '자모만 있는 문제 문장');
    if (prompt !== String(item?.prompt ?? '').trim() && prompt) push(problems, index, where, '문제 앞뒤 공백', 'warn');
  });
  return { stage: 'structure', problems, ok: !problems.some((p) => p.level === 'error') };
}

/** 2단계 — 언어·의심 검수 (트랙 혼용 · 오타 · 복수 정답 의심) */
export function reviewLanguage(items, { track = TRACK.EN } = {}) {
  const problems = [];
  const list = Array.isArray(items) ? items : [];
  list.forEach((item, index) => {
    const where = `문항 ${index + 1}`;
    const prompt = norm(item?.prompt);
    const answer = norm(item?.answer);
    const options = Array.isArray(item?.options) ? item.options.map(norm).filter(Boolean) : [];
    const blob = [prompt, answer, ...options, item?.ko, item?.en, item?.explanation, item?.passage].filter(Boolean).join(' ');

    // ① 트랙 혼용 — 영어 학원 세트에 한국어만 있는 정답, 한국어 학원 세트에 영어 정답
    if (track === TRACK.KO) {
      if (answer && !hasHangul(answer)) push(problems, index, where, `한국어 학원 세트인데 정답이 한국어가 아님: "${answer.slice(0, 20)}"`);
    } else if (answer && hasHangul(answer) && !hasLatin(blob)) {
      push(problems, index, where, `영어 학원 세트인데 영어가 없음: "${answer.slice(0, 20)}"`);
    }

    // ② 흔한 오타
    for (const [bad, good] of KOREAN_TYPOS) {
      if (blob.includes(bad)) push(problems, index, where, `오타 의심 "${bad}" → "${good}"`, 'warn');
    }
    for (const [bad, good] of ENGLISH_TYPOS) {
      if (new RegExp(`\\b${bad}\\b`, 'i').test(blob)) push(problems, index, where, `영어 오타 의심 "${bad}" → "${good}"`, 'warn');
    }
    if (/(.)\1{2,}/.test(prompt)) push(problems, index, where, `같은 글자가 3번 이상 반복됨: "${prompt.slice(0, 30)}"`, 'warn');
    if (/ {2,}/.test(String(item?.prompt ?? ''))) push(problems, index, where, '연속 공백', 'warn');

    // ③ 복수 정답 의심 — 보기가 서로를 포함하면 둘 다 맞아 보인다
    if (options.length >= 2) {
      for (let i = 0; i < options.length; i += 1) {
        for (let j = i + 1; j < options.length; j += 1) {
          const a = normKey(options[i]);
          const b = normKey(options[j]);
          if (!a || !b || a === b) continue;
          if (answer && (a === normKey(answer) || b === normKey(answer))) {
            const shorter = a.length < b.length ? a : b;
            const longer = a.length < b.length ? b : a;
            if (shorter.length >= 2 && longer.includes(shorter)) {
              push(problems, index, where, `복수 정답 의심 — 보기가 서로 포함됨: "${options[i]}" / "${options[j]}"`, 'warn');
            }
          }
        }
      }
    }
  });
  return { stage: 'language', problems, ok: !problems.some((p) => p.level === 'error') };
}

/**
 * 2중 검수 — 1단계를 통과해야 2단계를 본다(순서 고정).
 * @returns {{ ok: boolean, stages: Array, errors: Array, warnings: Array }}
 */
export function reviewQuestionSet(items, opts = {}) {
  const stage1 = reviewStructure(items, opts);
  const stage2 = stage1.ok ? reviewLanguage(items, opts) : { stage: 'language', skipped: true, problems: [], ok: false };
  const all = [...stage1.problems, ...stage2.problems];
  const errors = all.filter((p) => p.level === 'error');
  const warnings = all.filter((p) => p.level === 'warn');
  return { ok: errors.length === 0, stages: [stage1, stage2], errors, warnings, total: (items || []).length };
}

/** 화면에 보여 줄 한 줄 요약 */
export function reviewSummary(result) {
  if (!result) return '';
  if (!result.ok) return `고쳐야 할 곳 ${result.errors.length}군데 · 알림 ${result.warnings.length}건`;
  return result.warnings.length ? `저장 가능 · 알림 ${result.warnings.length}건` : '2중 검수 통과';
}
