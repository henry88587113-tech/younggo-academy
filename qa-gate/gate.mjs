/**
 * gate.mjs — 플레이온(younggo-academy) 배포 전 자동 차단기
 *
 *   node qa-gate/gate.mjs
 *   SEEDS=300 node qa-gate/gate.mjs
 *   SKIP_MAZE=1 node qa-gate/gate.mjs
 *
 * 하나라도 ERROR 면 exit 1 → GitHub Actions 가 푸시/배포를 막는다.
 */
import {
  makeReporter, scanText, checkChoice, makeUniqueGuard, gateMazeCells, reportAndExit,
} from './lib-gate.mjs';
import { buildLevelQuestionsAll, levelCounts, courseGameMatrix } from '../src/data/questionBank.js';
import { buildEscapeQuizPool, escapeQuizBreakdown } from '../src/lib/escapeQuiz.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import { isMissionCorrect, normalizeAnswer } from '../src/lib/escapeMissions.js';
import { ESCAPE_COURSES, buildEscapeLevel, verifyEscapeReachability, escapeCourse } from '../src/lib/escapeMaze.js';
import { HONEYCOMB_WORDS } from '../src/data/honeycomb.js';

const SEEDS = Number(process.env.SEEDS || 120);
const r = makeReporter('플레이온');
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

console.log('== 1) 문제은행 전수(코스별 생성 문항)');
const all = buildLevelQuestionsAll();
const gq = makeUniqueGuard(r, '문제은행', { promptWarn: true });
for (const row of all) {
  const where = `문항 ${row.id}`;
  gq.id(row.id, where);
  gq.prompt(row.question_text, where);
  if (!row.question_text) r.fail(where, '문제 문장 없음');
  else scanText(r, `${where} 문제`, row.question_text);
  const opts = [row.option_1, row.option_2, row.option_3, row.option_4].filter((o) => o != null && o !== '');
  if (opts.length) {
    checkChoice(r, { where, prompt: null, options: opts, answer: row.answer, requireChoices: 4 });
  } else if (!row.answer) {
    r.fail(where, '정답 누락');
  } else {
    scanText(r, `${where} 정답`, String(row.answer));
  }
  if (row.explanation) scanText(r, `${where} 해설`, String(row.explanation));
}
console.log(`   ${all.length}문항 · ${JSON.stringify(levelCounts())}`);

console.log('== 2) 방탈출 4지선다 풀(코스별)');
for (const course of ESCAPE_COURSES) {
  const pool = buildEscapeQuizPool(course.id);
  let bad = 0;
  pool.forEach((q, i) => {
    const where = `풀 ${course.id}[${i}] ${q.id || ''}`;
    const opts = q.choices || q.options || [];
    if (!q.answer) { r.fail(where, '정답 누락'); bad += 1; }
    if (!opts.length) return;
    const normed = opts.map(norm);
    if (new Set(normed).size !== normed.length) { r.fail(where, '보기 중복'); bad += 1; }
    if (normed.filter((o) => o === norm(q.answer)).length !== 1) { r.fail(where, '정답이 보기에 정확히 1개가 아님'); bad += 1; }
  });
  console.log(`   ${course.id}: ${pool.length}문항${bad ? ` (오류 ${bad})` : ''}`);
}
console.log(`   코스×게임 매트릭스 ${Object.keys(courseGameMatrix() || {}).length}개 코스 · 분포 ${JSON.stringify(escapeQuizBreakdown(ESCAPE_COURSES[0].id))}`);

console.log('== 3) 방탈출 미션(타이핑·문장 나열)');
const gm = makeUniqueGuard(r, '미션', { promptWarn: true });
for (const q of ESCAPE_TYPING_BANK) {
  const where = `타이핑 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  scanText(r, `${where} 문제`, q.prompt);
  if (!q.answer || !norm(q.answer)) r.fail(where, '정답 누락');
  else {
    scanText(r, `${where} 정답`, q.answer);
    if (/[가-힣]/.test(q.answer)) r.fail(where, `영어 사이트 타이핑 정답에 한글: ${q.answer}`);
    if (!isMissionCorrect(q, q.answer)) r.fail(where, '채점기가 정답을 틀렸다고 판정');
    if (isMissionCorrect(q, `${q.answer}x`)) r.fail(where, '오답이 통과됨');
  }
  if (!q.why) r.fail(where, '해설(why) 없음');
}
for (const q of ESCAPE_ORDER_BANK) {
  const where = `나열 ${q.id}`;
  gm.id(q.id, where);
  gm.prompt(q.prompt, where);
  scanText(r, `${where} 문제`, q.prompt);
  const tokens = Array.isArray(q.tokens) ? q.tokens : [];
  if (tokens.length < 3) r.fail(where, `칩 3개 미만(${tokens.length})`);
  if (tokens.some((t) => !norm(t))) r.fail(where, '빈 칩');
  if (normalizeAnswer(tokens.join(' ')) !== normalizeAnswer(q.answer)) {
    r.fail(where, `칩을 이어 붙인 문장이 정답과 다름: "${tokens.join(' ')}" ≠ "${q.answer}"`);
  }
  if (!isMissionCorrect(q, tokens)) r.fail(where, '채점기가 정답 순서를 틀렸다고 판정');
  if (tokens.length > 2 && isMissionCorrect(q, [...tokens].reverse())) r.fail(where, '뒤집어도 정답 처리됨');
  if (!q.why) r.fail(where, '해설(why) 없음');
}
console.log(`   타이핑 ${ESCAPE_TYPING_BANK.length} · 나열 ${ESCAPE_ORDER_BANK.length}`);

console.log('== 4) 벌집(허니콤) 단어');
const hw = makeUniqueGuard(r, '허니콤');
(HONEYCOMB_WORDS || []).forEach((w, i) => {
  const word = typeof w === 'string' ? w : (w.word || w.en || '');
  const where = `허니콤[${i}]`;
  hw.id(word, where);
  scanText(r, where, String(word));
  if (typeof w === 'object' && w.hint) scanText(r, `${where} 힌트`, String(w.hint));
});
console.log(`   ${(HONEYCOMB_WORDS || []).length}단어`);

if (!process.env.SKIP_MAZE) {
  console.log(`== 5) 미로 도달성 (코스 ${ESCAPE_COURSES.length} × 시드 ${SEEDS})`);
  const maze = gateMazeCells(r, {
    courses: ESCAPE_COURSES, buildLevel: buildEscapeLevel, verifyReachability: verifyEscapeReachability,
    courseOf: escapeCourse, seeds: SEEDS,
  });
  console.log(`   ${maze.checked}판 검사 · 길을 뚫어 고친 판 ${maze.repaired}`);
}

reportAndExit(r, { title: '플레이온(younggo-academy) 배포 전 차단기' });
