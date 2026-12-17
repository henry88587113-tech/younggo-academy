#!/usr/bin/env node
/**
 * question-review.mjs — 새 문항 2중 검수 (안전망 ②)
 *
 *   node scripts/question-review.mjs                 # 영어 문제은행 + 한국어 문제은행 전수 검수
 *   node scripts/question-review.mjs --korean        # 한국어 은행만
 *   node scripts/question-review.mjs --file set.json  # 교사가 올릴 세트(JSON) 검수 — 저장 전과 같은 규칙
 *   node scripts/question-review.mjs --file set.json --track ko
 *   node scripts/question-review.mjs --json          # 결과를 JSON 한 덩어리로
 *
 * 1단계(구조)를 통과해야 2단계(언어·의심)를 본다. ERROR 가 하나라도 있으면 exit 1.
 * 규칙은 src/lib/questionSetReview.js 한 곳에만 있다(교사 업로드 화면·qa-gate 가 같은 함수를 쓴다).
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewQuestionSet, reviewSummary } from '../src/lib/questionSetReview.js';
import { TRACK, trackOfQuestion, hasHangul, hasLatin } from '../src/lib/trackGuard.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const jsonOut = args.includes('--json');
const onlyKorean = args.includes('--korean');
const onlyEnglish = args.includes('--english');
const fileArg = (() => {
  const i = args.indexOf('--file');
  return i >= 0 ? args[i + 1] : '';
})();
const trackArg = (() => {
  const i = args.indexOf('--track');
  const v = i >= 0 ? String(args[i + 1] || '') : '';
  return v === 'ko' ? TRACK.KO : TRACK.EN;
})();

/** 문제은행 row → 검수용 한 줄 */
const asItem = (row) => ({
  id: row.id,
  prompt: row.question_text,
  answer: row.answer,
  options: [row.option_1, row.option_2, row.option_3, row.option_4].filter(Boolean),
  explanation: row.explanation,
  ko: row.extra_data?.ko,
  en: row.extra_data?.word || row.extra_data?.en,
  passage: row.extra_data?.passage,
  tokens: row.extra_data?.tokens,
});

const report = { checks: [], errors: 0, warnings: 0 };

function run(name, items, { track = TRACK.EN, duplicateLevel = 'warn' } = {}) {
  const result = reviewQuestionSet(items, { track, duplicateLevel });
  // 어순 문항은 '토큰 = 정답' 불변식까지 본다(칩을 이어 붙이면 정답이 되어야 한다)
  const orderBroken = [];
  if (items.some((i) => i.tokens)) {
    for (const item of items) {
      if (!Array.isArray(item.tokens) || !item.tokens.length) continue;
      const joined = item.tokens.join(' ').replace(/[.?!]\s*$/, '');
      const answer = String(item.answer || '').replace(/[.?!]\s*$/, '');
      if (joined !== answer) orderBroken.push({ where: `문항 ${item.id}`, message: `토큰을 이은 문장이 정답과 다름: "${joined}" ≠ "${answer}"` });
    }
  }
  const errors = result.errors.length + orderBroken.length;
  report.checks.push({ name, total: items.length, ok: errors === 0, errors, warnings: result.warnings.length });
  report.errors += errors;
  report.warnings += result.warnings.length;
  if (!jsonOut) {
    console.log(`${errors ? '❌' : '✅'} ${name} — ${items.length}문항 · ${reviewSummary(result)}${orderBroken.length ? ` · 어순 불일치 ${orderBroken.length}` : ''}`);
    result.errors.slice(0, 10).forEach((e) => console.log(`   · ${e.where}: ${e.message}`));
    orderBroken.slice(0, 10).forEach((e) => console.log(`   · ${e.where}: ${e.message}`));
    if (result.warnings.length) {
      result.warnings.slice(0, 5).forEach((w) => console.log(`   ⚠️ ${w.where}: ${w.message}`));
      if (result.warnings.length > 5) console.log(`   ⚠️ … 외 ${result.warnings.length - 5}건`);
    }
  }
  return { result, orderBroken };
}

if (fileArg) {
  const path = resolve(process.cwd(), fileArg);
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const items = Array.isArray(raw) ? raw : (raw.items || []);
  if (!jsonOut) console.log(`== ${fileArg} (${trackArg === TRACK.KO ? '한국어' : '영어'} 트랙) 2중 검수 ==`);
  run(fileArg, items, { track: trackArg, duplicateLevel: 'error' });
} else {
  if (!onlyKorean) {
    const { buildLevelQuestionsAll } = await import('../src/data/questionBank.js');
    const rows = buildLevelQuestionsAll();
    // 트랙 불변식 — 영어 문제은행에 한국어 트랙(track:'ko') 문항이 있으면 안 된다
    const leaked = rows.filter((r) => trackOfQuestion(r) === TRACK.KO);
    if (!jsonOut) console.log('== 1) 영어 문제은행 전수 (2중 검수) ==');
    run('영어 문제은행', rows.map(asItem), { track: TRACK.EN });
    if (leaked.length) {
      report.errors += leaked.length;
      if (!jsonOut) console.log(`❌ 영어 문제은행에 한국어 트랙 문항 ${leaked.length}건이 섞였습니다.`);
    }
    // 영어 문항은 어딘가에 영어가 있어야 한다(한국어 전용 문항이 새는 것을 막는다)
    const noLatin = rows.filter((r) => {
      const blob = [
        r.question_text, r.answer, r.option_1, r.option_2, r.option_3, r.option_4, r.explanation,
        r.extra_data?.passage, r.extra_data?.word, r.extra_data?.speak_text, r.extra_data?.en,
      ].filter(Boolean).join(' ');
      return !hasLatin(blob);
    });
    if (noLatin.length) {
      report.errors += noLatin.length;
      if (!jsonOut) console.log(`❌ 영어 문항인데 영어가 없는 문항 ${noLatin.length}건: ${noLatin.slice(0, 3).map((r) => r.id).join(', ')}`);
    }
  }
  if (!onlyEnglish) {
    const bank = await import('../src/data/koreanBank/index.js');
    if (!jsonOut) console.log('== 2) 한국어 문제은행 전수 (2중 검수) ==');
    const rows = bank.KOREAN_QUESTIONS;
    run('한국어 문제은행', rows.map(asItem), { track: TRACK.KO });
    // 한국어 문항은 정답이 반드시 한국어여야 한다
    const bad = rows.filter((r) => !hasHangul(r.answer));
    const notKo = rows.filter((r) => trackOfQuestion(r) !== TRACK.KO);
    if (bad.length || notKo.length) {
      report.errors += bad.length + notKo.length;
      if (!jsonOut) {
        if (bad.length) console.log(`❌ 한국어 문항 정답에 한글이 없는 문항 ${bad.length}건: ${bad.slice(0, 3).map((r) => r.id).join(', ')}`);
        if (notKo.length) console.log(`❌ track:'ko' 가 아닌 한국어 문항 ${notKo.length}건`);
      }
    }
  }
}

if (jsonOut) {
  console.log(JSON.stringify({ ok: report.errors === 0, ...report }, null, 2));
} else {
  console.log('');
  console.log(`2중 검수 결과: ERROR ${report.errors}건 · WARN ${report.warnings}건`);
}
process.exit(report.errors === 0 ? 0 : 1);
