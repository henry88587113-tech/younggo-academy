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
import { buildLevelQuestionsAll, levelCounts, courseGameMatrix, LEVEL_TAGS } from '../src/data/questionBank.js';
import { buildEscapeQuizPool, escapeQuizBreakdown } from '../src/lib/escapeQuiz.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import { isMissionCorrect, normalizeAnswer } from '../src/lib/escapeMissions.js';
import { ESCAPE_COURSES, buildEscapeLevel, verifyEscapeReachability, escapeCourse } from '../src/lib/escapeMaze.js';
import { HONEYCOMB_WORDS } from '../src/data/honeycomb.js';
import { pickWordMeaningQuestions } from '../src/lib/gameQuestionFilter.js';
import { readFileSync } from 'node:fs';
import {
  parsePastedText, parseCsvText, tableToItems, dedupeItems, buildSampleCsv, itemStats, withIds,
} from '../src/lib/questionSetParse.js';
import { buildGameQuestions, buildEscapeSetSource } from '../src/lib/questionSetBuild.js';
import {
  PICTURE_COPYRIGHT_NOTICE, PICTURE_TYPE_IDS, compactPictureImages, dataUrlBytes,
  fallbackPictureQuestions, hydratePictureImages, normalizePictureAiItems, normalizePictureTypes,
  pictureBytesOf, pictureItemProblem, pictureSetSummary, pictureTypeLabel, uniquePictureBytes,
} from '../src/lib/pictureQuestions.js';
import { readXlsxTable } from '../src/lib/xlsxLite.js';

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

console.log('== 6) 시험지·QR 생성기 (교재 → 시험지 + 복습게임)');
{
  const { parseWorksheetInput } = await import('../src/lib/worksheetParse.js');
  const { buildWorksheet, PASSAGE_TYPES, WORD_TYPES } = await import('../src/lib/worksheetGenerate.js');
  const { buildQuizLink, decodeQuizPayload } = await import('../src/lib/worksheetQuiz.js');
  const { buildWorksheetHtml } = await import('../src/lib/worksheetPrint.js');
  const { qrMatrix } = await import('../src/lib/qrEncode.js');
  const { PASSAGE_SAMPLE, WORD_SAMPLE } = await import('../src/lib/worksheetSamples.js');

  const passage = parseWorksheetInput(PASSAGE_SAMPLE);
  const wordlist = parseWorksheetInput(WORD_SAMPLE);
  if (passage.mode !== 'passage') r.fail('시험지', `수능 지문 샘플이 지문으로 인식되지 않음(${passage.mode})`);
  if (passage.sentences.length < 7) r.fail('시험지', `수능 지문 샘플 문장 수 부족(${passage.sentences.length})`);
  if (wordlist.mode !== 'words') r.fail('시험지', `단어 샘플이 단어장으로 인식되지 않음(${wordlist.mode})`);
  if (wordlist.words.length < 8) r.fail('시험지', `단어 샘플 단어 수 부족(${wordlist.words.length})`);
  const noMeaning = wordlist.words.filter((w) => !w.ko).length;
  if (noMeaning) r.fail('시험지', `단어 샘플 중 뜻을 모르는 단어 ${noMeaning}개`);

  const checkItem = (item, where) => {
    if (!item.prompt) r.fail(where, '문제 문장 없음');
    scanText(r, `${where} 문제`, String(item.prompt));
    if (item.kind === 'mc') {
      const opts = item.options || [];
      if (opts.length < 3) r.fail(where, `보기가 ${opts.length}개뿐`);
      const normed = opts.map((o) => String(o).trim().toLowerCase());
      if (new Set(normed).size !== normed.length) r.fail(where, '보기 중복');
      if (!Number.isInteger(item.answerIndex) || item.answerIndex < 0 || item.answerIndex >= opts.length) r.fail(where, '정답 번호가 보기 범위를 벗어남');
      opts.forEach((o, i) => scanText(r, `${where} 보기${i + 1}`, String(o)));
    } else if (item.kind === 'order') {
      if (!item.words || item.words.length < 3) r.fail(where, '문장 배열 단어 부족');
      if (!item.answer) r.fail(where, '문장 배열 정답 없음');
    } else if (item.kind === 'match') {
      const pairs = item.pairs || [];
      if (pairs.length < 3) r.fail(where, '매칭 단어 부족');
      if (pairs.some((p) => !p.en || !p.ko)) r.fail(where, '매칭 쌍에 빈 값');
      const kos = pairs.map((p) => p.ko);
      if (new Set(kos).size !== kos.length) r.fail(where, '매칭 뜻 중복');
    } else if (item.kind === 'spell') {
      if (!item.answer) r.fail(where, '철자 정답 없음');
      if (!item.hint) r.fail(where, '철자 힌트 없음');
    } else {
      r.fail(where, `알 수 없는 문항 종류: ${item.kind}`);
    }
    if (item.kind !== 'match' && !item.explanation) r.warn(where, '해설 없음');
  };

  let builtCount = 0;
  for (const SEED of [1, 7, 42, 1234, 98765]) {
    for (const type of PASSAGE_TYPES) {
      const out = buildWorksheet({ mode: 'passage', sentences: passage.sentences, types: [type.id], count: 2, seed: SEED });
      out.items.forEach((item, i) => checkItem(item, `지문 ${type.label} seed${SEED}#${i + 1}`));
      if (!out.items.length) r.fail(`지문 ${type.label}`, `seed ${SEED}에서 문항 0개`);
      builtCount += out.items.length;
    }
    for (const type of WORD_TYPES) {
      const out = buildWorksheet({ mode: 'words', words: wordlist.words, types: [type.id], count: 2, seed: SEED });
      out.items.forEach((item, i) => checkItem(item, `단어 ${type.label} seed${SEED}#${i + 1}`));
      if (!out.items.length) r.fail(`단어 ${type.label}`, `seed ${SEED}에서 문항 0개`);
      builtCount += out.items.length;
    }
  }

  // 같은 seed 면 같은 문제(QR 재생성 보장)
  const runA = buildWorksheet({ mode: 'passage', sentences: passage.sentences, types: ['topic', 'blank', 'order'], count: 3, seed: 555 });
  const runB = buildWorksheet({ mode: 'passage', sentences: passage.sentences, types: ['topic', 'blank', 'order'], count: 3, seed: 555 });
  if (JSON.stringify(runA.items.map((i) => i.prompt)) !== JSON.stringify(runB.items.map((i) => i.prompt))) {
    r.fail('시험지', '같은 seed 인데 문항이 달라짐(QR 재생성 불가)');
  }

  // QR 링크 · 인쇄 HTML
  const qrChecks = [
    { label: '수능 지문', mode: 'passage', types: ['topic', 'grammar', 'blank', 'order', 'insert'], source: passage, count: 8, text: PASSAGE_SAMPLE },
    { label: '단어장', mode: 'words', types: ['match', 'spell', 'meaning', 'arrange'], source: wordlist, count: 8, text: WORD_SAMPLE },
  ];
  for (const cfg of qrChecks) {
    const built = buildWorksheet({
      mode: cfg.mode, sentences: cfg.source.sentences, words: cfg.source.words, types: cfg.types, count: cfg.count, seed: 2026,
    });
    if (!built.items.length) { r.fail(`QR ${cfg.label}`, '문항 0개'); continue; }
    const link = buildQuizLink({
      mode: cfg.mode, title: `${cfg.label} 시험지`, text: cfg.text, words: cfg.source.words,
      types: cfg.types, count: built.items.length, seed: 2026, items: built.items,
    });
    if (!link.url.includes('#/quiz-qr?d=')) r.fail(`QR ${cfg.label}`, `링크 형식 오류: ${link.url.slice(0, 60)}`);
    if (link.bytes > 800) r.fail(`QR ${cfg.label}`, `QR 내용이 너무 김(${link.bytes}자) — 종이에서 안 읽힘`);
    const decoded = decodeQuizPayload(link.payload);
    if (!decoded) r.fail(`QR ${cfg.label}`, 'QR 내용을 다시 읽지 못함');
    else if (decoded.kind === 'items') {
      if (decoded.items.length !== link.itemCount) r.fail(`QR ${cfg.label}`, `문항 수 불일치(${decoded.items.length} ≠ ${link.itemCount})`);
      decoded.items.forEach((item, i) => checkItem(item, `QR ${cfg.label}#${i + 1}`));
    }
    let matrix = null;
    try {
      matrix = qrMatrix(link.url, { ec: 'M' });
    } catch (err) {
      r.fail(`QR ${cfg.label}`, `QR 생성 실패: ${err.message}`);
    }
    if (matrix) {
      if (matrix.size !== matrix.modules.length) r.fail(`QR ${cfg.label}`, 'QR 행렬 크기 불일치');
      if (matrix.version > 26) r.fail(`QR ${cfg.label}`, `QR 버전이 너무 높음(v${matrix.version}) — 인쇄 후 인식 어려움`);
    }
    console.log(`   ${cfg.label}: ${built.items.length}문항 · QR ${link.kind === 'items' ? `${link.itemCount}문항 담김` : '재생성 방식'} · ${link.bytes}자 · v${matrix ? matrix.version : '-'}`);

    const html = buildWorksheetHtml({
      academyName: '검사용 학원', title: '검사 시험지', dateLabel: '2026-01-01', items: built.items, qrUrl: link.url,
    });
    if (!html.includes('<!DOCTYPE html>')) r.fail(`시험지 ${cfg.label}`, 'HTML 머리말 없음');
    if (!html.includes('<svg')) r.fail(`시험지 ${cfg.label}`, '시험지에 QR(svg) 없음');
    if (!html.includes('정답 및 해설')) r.fail(`시험지 ${cfg.label}`, '정답·해설지 없음');
    built.items.forEach((item, i) => scanText(r, `시험지 ${cfg.label}#${i + 1}`, String(item.prompt)));
  }

  const allTypes = buildWorksheet({ mode: 'passage', sentences: passage.sentences, types: [...PASSAGE_TYPES.map((t) => t.id), 'match'], count: 10, seed: 77 });
  allTypes.items.forEach((item, i) => checkItem(item, `전체 유형#${i + 1}`));
  console.log(`   생성 문항 ${builtCount}개 검사 · 전체 유형 ${allTypes.items.length}문항 · 경고 ${allTypes.warnings.length}건`);
}

console.log('== 7) 게임 이름과 문제 유형 일치 · 보기 중복');
{
  // 뮤즈 자동검수 FAIL: '단어 뜻 객관식'(GAME-006) 중급 Q1 에 단어 뜻이 아닌 독해 문항이 나옴.
  // 게임 화면에 내는 문항은 모두 단어 뜻 문항(지문 없음)이어야 한다.
  for (const tag of LEVEL_TAGS) {
    const rows = all.filter((row) => row.level_tag === tag && row.game_code === 'GAME-006');
    const playable = pickWordMeaningQuestions(rows);
    if (playable.length < 4) r.fail(`단어 뜻 객관식 ${tag}`, `낼 수 있는 문항이 ${playable.length}개뿐`);
    playable.forEach((row) => {
      if (row.extra_data?.passage) r.fail(`단어 뜻 객관식 ${tag}`, `독해 지문 문항이 섞임: ${row.id}`);
      if (!/의\s*뜻은\s*\?/.test(String(row.question_text || ''))) {
        r.fail(`단어 뜻 객관식 ${tag}`, `단어 뜻 문항이 아님: ${row.id} "${row.question_text}"`);
      }
    });
    console.log(`   ${tag}: 낼 문항 ${playable.length}개(전체 GAME-006 ${rows.length}개)`);
  }

  // 보기에 같은 말이 두 번 들어가면 정답이 둘처럼 보인다 — 표기만 다른 중복도 잡는다.
  const normOpt = (v) => String(v ?? '').normalize('NFKC').replace(/[\s.,?!'"()~·]/g, '').toLowerCase();
  for (const row of all) {
    const opts = [row.option_1, row.option_2, row.option_3, row.option_4].filter((v) => v != null && v !== '');
    if (opts.length < 2) continue;
    const seen = new Set();
    for (const opt of opts) {
      const key = normOpt(opt);
      if (seen.has(key)) r.fail(`보기 ${row.id}`, `같은 보기가 두 번: "${opt}"`);
      seen.add(key);
    }
  }
}

console.log('== 8) 교사 문제 업로드 (파싱 · 게임/방탈출 변환 · 엑셀)');
{
  // ① 붙여넣기 4지선다
  const paste = '사과 | apple | banana | grape | melon\n학교 | school | house | park | bank\n행복한 | happy | angry | tired | hungry';
  const parsed = tableToItems(parsePastedText(paste));
  if (parsed.items.length !== 3) r.fail('업로드 붙여넣기', `문항 3개를 기대했는데 ${parsed.items.length}개`);
  for (const item of parsed.items) {
    if (!item.answer) r.fail('업로드 붙여넣기', `정답 누락: ${item.prompt}`);
    if (item.options.length < 2) r.fail('업로드 붙여넣기', `보기 부족: ${item.prompt}`);
    if (!item.options.includes(item.answer)) r.fail('업로드 붙여넣기', `정답이 보기에 없음: ${item.answer}`);
    scanText(r, `업로드 ${item.prompt}`, item.prompt);
  }
  console.log(`   4지선다 붙여넣기 ${parsed.items.length}문항 · 오류 ${parsed.errors.length}건`);

  // ② 단어장(영어|뜻) — 방향을 뒤집어 넣어도 영어/뜻을 알아서 가른다
  const words = tableToItems(parsePastedText('apple | 사과\n학교 | school\nbanana,바나나'));
  if (words.items.length !== 3) r.fail('업로드 단어장', `3문항 기대 · ${words.items.length}`);
  for (const item of words.items) {
    if (item.kind !== 'vocab') r.fail('업로드 단어장', `단어 문항이 아님: ${item.prompt}`);
    if (/[가-힣]/.test(item.answer)) r.fail('업로드 단어장', `영어 정답에 한글: ${item.answer}`);
    if (/[가-힣]/.test(item.en)) r.fail('업로드 단어장', `영어 칸에 한글: ${item.en}`);
  }

  // ③ CSV: 따옴표 안 쉼표·머리글 이름으로 열 찾기
  const csv = '문제,정답,오답1,오답2,오답3\r\n"사과, 빨간 과일",apple,banana,grape,melon\r\n학교,school,house,park,bank';
  const csvItems = tableToItems(parseCsvText(csv));
  if (csvItems.items.length !== 2) r.fail('업로드 CSV', `2문항 기대 · ${csvItems.items.length}`);
  if (csvItems.items[0]?.prompt !== '사과, 빨간 과일') r.fail('업로드 CSV', `따옴표 안 쉼표가 잘림: ${csvItems.items[0]?.prompt}`);
  if (!csvItems.headerFound) r.fail('업로드 CSV', '머리글을 찾지 못함');

  // ④ 샘플 양식 왕복 + 중복 제거
  const sampleItems = tableToItems(parseCsvText(buildSampleCsv('mc'))).items;
  if (sampleItems.length !== 3) r.fail('업로드 샘플양식', `3문항 기대 · ${sampleItems.length}`);
  const dup = dedupeItems([...sampleItems, ...sampleItems]);
  if (dup.length !== sampleItems.length) r.fail('업로드 중복제거', `겹치는 문항이 남음 (${dup.length})`);
  const wordSample = tableToItems(parseCsvText(buildSampleCsv('words'))).items;
  if (wordSample.length !== 4) r.fail('업로드 샘플양식(단어)', `4문항 기대 · ${wordSample.length}`);

  // ⑤ 엑셀(.xlsx) — 실제 파일(qa-gate/fixtures)을 읽는다
  const xlsxBuffer = readFileSync(new URL('./fixtures/question-sample.xlsx', import.meta.url));
  const { table } = await readXlsxTable(xlsxBuffer);
  const xlsxItems = tableToItems(table).items;
  if (xlsxItems.length !== 3) r.fail('업로드 엑셀', `3문항 기대 · ${xlsxItems.length}`);
  if (xlsxItems[0]?.answer !== 'apple') r.fail('업로드 엑셀', `첫 문항 정답이 다름: ${xlsxItems[0]?.answer}`);
  console.log(`   엑셀 ${table.length}행 → ${xlsxItems.length}문항`);

  // ⑥ 게임 문항 변환 — 정답 1개 · 보기 중복 없음
  const items = withIds(dedupeItems([...parsed.items, ...words.items]));
  // 문장(2단어 이상) 정답이 있어야 하는 게임 — 아래 setItems 로 검사한다
  const sentenceCodes = ['GAME-004', 'GAME-005', 'GAME-013', 'GAME-014', 'GAME-015', 'GAME-017'];
  const supports = ['GAME-001', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005', 'GAME-006', 'GAME-009', 'GAME-010', 'GAME-011', 'GAME-012', 'GAME-013', 'GAME-014', 'GAME-015', 'GAME-016', 'GAME-017', 'GAME-018'];
  const sentenceItems = [...items,
    { id: 's1', kind: 'mc', prompt: '나는 학교에 간다', answer: 'I go to school', options: ['I go to school'], en: '', ko: '', explanation: '' },
    { id: 's2', kind: 'mc', prompt: '그는 행복하다', answer: 'He is happy', options: ['He is happy'], en: '', ko: '', explanation: '' },
  ];
  for (const code of supports) {
    const built = buildGameQuestions(sentenceCodes.includes(code) ? sentenceItems : items, code);
    if (!built.questions.length) { r.fail(`업로드→${code}`, `문항이 하나도 안 나옴 (${built.reason})`); continue; }
    for (const q of built.questions) {
      if (!q.question_text || !q.answer) r.fail(`업로드→${code}`, '문제/정답 누락');
      const opts = [q.option_1, q.option_2, q.option_3, q.option_4].filter((v) => v != null && v !== '');
      if (!opts.length) continue;
      const normed = opts.map((v) => norm(String(v)).toLowerCase());
      if (new Set(normed).size !== normed.length) r.fail(`업로드→${code}`, `보기 중복: ${opts.join(' / ')}`);
      if (normed.filter((v) => v === norm(String(q.answer)).toLowerCase()).length !== 1) {
        r.fail(`업로드→${code}`, `정답이 보기에 정확히 1개가 아님: ${q.answer}`);
      }
    }
    console.log(`   ${code}: ${built.questions.length}문항`);
  }
  // 그림 카드 계열은 일부러 막아 둔다 (자료 없이 내면 화면이 빈다)
  for (const code of ['GAME-007', 'GAME-008']) {
    const built = buildGameQuestions(items, code);
    if (built.questions.length) r.fail(`업로드→${code}`, '그림·카드 게임에 업로드 문제가 나옴');
  }

  // ⑦ 방탈출 변환 — 4지선다 보기 정리 · 타이핑은 영어 · 나열은 토큰=정답
  const setItems = sentenceItems;
  const esc = buildEscapeSetSource(setItems);
  if (!esc.choice.length || !esc.typing.length || !esc.order.length) {
    r.fail('업로드→방탈출', `구성 부족 choice ${esc.choice.length} typing ${esc.typing.length} order ${esc.order.length}`);
  }
  for (const q of esc.choice) {
    const opts = q.options.map((v) => norm(v).toLowerCase());
    if (new Set(opts).size !== opts.length) r.fail('업로드→방탈출', `보기 중복: ${q.options.join(' / ')}`);
    if (opts.filter((v) => v === norm(q.answer).toLowerCase()).length !== 1) r.fail('업로드→방탈출', `정답 1개 아님: ${q.answer}`);
  }
  for (const q of esc.typing) {
    if (!/[A-Za-z]/.test(q.answer)) r.fail('업로드→방탈출', `타이핑 정답이 영어가 아님: ${q.answer}`);
    if (!isMissionCorrect({ ...q, type: 'typing', accept: [] }, q.answer)) r.fail('업로드→방탈출', `타이핑 채점 실패: ${q.answer}`);
  }
  for (const q of esc.order) {
    if (q.tokens.join(' ') !== q.answer) r.fail('업로드→방탈출', `나열 토큰과 정답이 다름: ${q.answer}`);
    if (!isMissionCorrect({ ...q, type: 'order' }, q.tokens)) r.fail('업로드→방탈출', `나열 채점 실패: ${q.answer}`);
  }
  const st = itemStats(setItems);
  console.log(`   방탈출 4지선다 ${esc.choice.length} · 타이핑 ${esc.typing.length} · 나열 ${esc.order.length} (총 ${st.total}문항)`);
}

console.log('== 9) 그림책·교재 업로드 → 그림+문제 (유형 선택 · AI 응답 다듬기 · 게임/방탈출 변환)');
{
  // ⓪ 5종 유형 고르기 — 순서·중복·오타 정리
  if (PICTURE_TYPE_IDS.length !== 5) r.fail('그림 유형', `5종을 기대했는데 ${PICTURE_TYPE_IDS.length}종`);
  const picked = normalizePictureTypes(['speak', 'choice', 'choice', '없는유형', 'picture_word']);
  if (picked.join(',') !== 'picture_word,choice,speak') r.fail('그림 유형', `선택 정리가 틀림: ${picked.join(',')}`);
  if (!PICTURE_COPYRIGHT_NOTICE.includes('저작권')) r.fail('그림 저작권', '업로드 영역 저작권 안내 문구가 없음');

  // ① AI 응답 → 저장 문항 (정답 1개·보기 중복 0·고른 유형만)
  const imageUrl = `data:image/webp;base64,${'A'.repeat(400)}`;
  const aiRaw = [
    { type: 'picture_word', prompt: '그림 속 아이가 든 것은?', answer: 'umbrella', options: ['umbrella', 'hat', 'bag', 'boots'], ko: '우산', explanation: '빗속에서 아이가 우산을 들고 있어요.' },
    { type: 'choice', prompt: '그림에 무슨 날씨인가요?', answer: 'rainy', options: ['rainy', 'rainy', 'sunny', 'snowy'], explanation: '빗방울이 보여요.' },
    { type: 'blank', prompt: 'The girl has an umbrella.', answer: 'umbrella', options: ['umbrella', 'apple', 'desk'], explanation: '우산을 들고 있어요.' },
    { type: 'order', prompt: '아이가 노란 우비를 입고 있다.', answer: 'The girl wears a yellow raincoat', tokens: ['The', 'girl', 'wears', 'a', 'yellow', 'raincoat'] },
    { type: 'speak', prompt: '비가 내리고 있어요.', answer: 'It is raining outside' },
    { type: 'order', prompt: '중복 유형은 버려야 함', answer: 'It is raining outside' },
    { type: 'nope', prompt: '고르지 않은 유형', answer: 'x' },
    { type: 'choice', prompt: '', answer: 'empty' },
    { type: 'choice', prompt: '보기가 하나뿐', answer: 'only', options: ['only'] },
  ];
  const normalized = normalizePictureAiItems(aiRaw, {
    types: PICTURE_TYPE_IDS, imageUrl, imageLabel: '그림책 12쪽', pool: ['raincoat'],
  });
  if (normalized.items.length !== 5) r.fail('그림 AI 다듬기', `5문항을 기대했는데 ${normalized.items.length}문항 (${normalized.notes.join(' / ')})`);
  const typeOrder = normalized.items.map((i) => i.type).join(',');
  if (typeOrder !== 'picture_word,choice,blank,order,speak') r.fail('그림 AI 다듬기', `유형·순서가 틀림: ${typeOrder}`);
  for (const item of normalized.items) {
    if (item.imageUrl !== imageUrl) r.fail('그림 AI 다듬기', `${pictureTypeLabel(item.type)}: 그림이 문항에 안 붙음`);
    if (item.imageLabel !== '그림책 12쪽') r.fail('그림 AI 다듬기', `${pictureTypeLabel(item.type)}: 그림 라벨 누락`);
    const problem = pictureItemProblem(item);
    if (problem) r.fail('그림 AI 다듬기', `${pictureTypeLabel(item.type)}: ${problem}`);
    scanText(r, `그림 ${item.type} 문제`, item.prompt);
    if (item.type === 'order') {
      if (item.tokens.join(' ') !== item.answer) r.fail('그림 AI 다듬기', `어순 토큰과 정답이 다름: ${item.answer}`);
      if (item.tokens.length < 2) r.fail('그림 AI 다듬기', '어순 토큰이 부족함');
    }
    if (item.type === 'speak' && item.answer.split(' ').length < 2) r.fail('그림 AI 다듬기', '따라 말하기 정답이 문장이 아님');
    if (['picture_word', 'choice', 'blank'].includes(item.type)) {
      const opts = item.options.map((v) => norm(v).toLowerCase());
      if (opts.length < 2) r.fail('그림 AI 다듬기', `${item.type}: 보기 부족`);
      if (new Set(opts).size !== opts.length) r.fail('그림 AI 다듬기', `${item.type}: 보기 중복 ${item.options.join('/')}`);
      if (opts.filter((v) => v === norm(item.answer).toLowerCase()).length !== 1) r.fail('그림 AI 다듬기', `${item.type}: 정답이 보기에 1개가 아님`);
      if (item.type === 'blank' && !item.prompt.includes('___')) r.fail('그림 AI 다듬기', `빈칸 표시가 없음: ${item.prompt}`);
    }
  }
  console.log(`   AI 응답 ${aiRaw.length}건 → 저장 문항 ${normalized.items.length}개 (버린 이유 ${normalized.notes.length}건)`);

  // ② AI 없이(키 없음·한도) 만드는 폴백 — 낱말을 적었을 때 / 안 적었을 때
  const fbWithWord = fallbackPictureQuestions({ types: PICTURE_TYPE_IDS, caption: 'umbrella', pool: ['hat', 'bag'], pageLabel: '그림책 12쪽', imageUrl });
  const wordItem = fbWithWord.items.find((i) => i.type === 'picture_word');
  if (!wordItem) r.fail('그림 폴백', '낱말을 적었는데 그림 단어 문항이 없음');
  else {
    if (wordItem.answer !== 'umbrella') r.fail('그림 폴백', `낱말이 정답이 아님: ${wordItem.answer}`);
    if (!wordItem.options.includes('umbrella')) r.fail('그림 폴백', '정답이 보기에 없음');
    if (pictureItemProblem(wordItem)) r.fail('그림 폴백', `낱말 문항이 저장 불가: ${pictureItemProblem(wordItem)}`);
  }
  const fbEmpty = fallbackPictureQuestions({ types: ['order', 'speak'], caption: '', pool: [], pageLabel: '', imageUrl });
  if (!fbEmpty.needsFill) r.fail('그림 폴백', '낱말이 없을 때 빈 틀 표시가 없음');
  if (fbEmpty.items.some((i) => i.answer)) r.fail('그림 폴백', '없는 정답을 지어냄 (내용을 만들면 안 됨)');
  if (!fbEmpty.items.every((i) => !!pictureItemProblem(i))) r.fail('그림 폴백', '빈 틀인데 저장 가능으로 판정됨');

  // ③ 그림 문항 → 게임 문항 (GAME-007 그림 카드 · 다른 게임에도 그림이 따라감)
  const pictureItems = withIds(normalized.items.map((item, i) => ({ ...item, id: `p${i + 1}` })));
  const built007 = buildGameQuestions(pictureItems, 'GAME-007');
  if (built007.questions.length !== 5) r.fail('그림→GAME-007', `5문항을 기대했는데 ${built007.questions.length} (${built007.reason})`);
  for (const q of built007.questions) {
    if (q.question_type !== 'VISUAL_CHOICE') r.fail('그림→GAME-007', `문제 유형이 VISUAL_CHOICE가 아님: ${q.question_type}`);
    if (q.extra_data?.image_url !== imageUrl) r.fail('그림→GAME-007', '그림(image_url)이 문항에 없음');
    const opts = [q.option_1, q.option_2, q.option_3, q.option_4].filter((v) => v != null && v !== '');
    if (opts.length !== 4) r.fail('그림→GAME-007', `보기 ${opts.length}개 (4개 필요)`);
    const normed = opts.map((v) => norm(v).toLowerCase());
    if (new Set(normed).size !== normed.length) r.fail('그림→GAME-007', `보기 중복: ${opts.join(' / ')}`);
    if (normed.filter((v) => v === norm(q.answer).toLowerCase()).length !== 1) r.fail('그림→GAME-007', '정답이 보기에 1개가 아님');
  }
  for (const code of ['GAME-006', 'GAME-003', 'GAME-010']) {
    const built = buildGameQuestions(pictureItems, code);
    if (!built.questions.length) { r.fail(`그림→${code}`, `문항이 없음 (${built.reason})`); continue; }
    for (const q of built.questions) {
      if (q.extra_data?.image_url !== imageUrl) r.fail(`그림→${code}`, '그림이 문항에 없음');
    }
  }
  const built004 = buildGameQuestions(pictureItems, 'GAME-004');
  if (!built004.questions.length) r.fail('그림→GAME-004', `어순 문항이 없음 (${built004.reason})`);
  else if (built004.questions.some((q) => !q.extra_data?.image_url)) r.fail('그림→GAME-004', '어순 문항에 그림이 없음');
  const built017 = buildGameQuestions(pictureItems, 'GAME-017');
  if (!built017.questions.length || built017.questions.some((q) => !q.extra_data?.image_url)) r.fail('그림→GAME-017', '따라 말하기 문항/그림 누락');
  const textItems = tableToItems(parsePastedText('사과 | apple | banana | grape | melon')).items;
  const textOnly007 = buildGameQuestions(withIds(textItems), 'GAME-007');
  if (textOnly007.questions.length) r.fail('그림→GAME-007', '그림 없는 세트가 그림 게임에 나옴');
  if (!textOnly007.reason) r.fail('그림→GAME-007', '그림 없는 세트 안내 문구가 없음');
  console.log(`   GAME-007 ${built007.questions.length}문항 · 004 ${built004.questions.length} · 017 ${built017.questions.length} (그림 없는 세트는 0문항 + 안내)`);

  // ④ 그림 문항 → 방탈출 (그림이 문 문제에 함께 나감)
  const escPicture = buildEscapeSetSource(pictureItems);
  if (!escPicture.choice.length) r.fail('그림→방탈출', '4지선다 문항이 없음');
  if (!escPicture.choice.every((q) => q.image === imageUrl)) r.fail('그림→방탈출', '4지선다에 그림이 없음');
  for (const q of escPicture.choice) {
    const opts = q.options.map((v) => norm(v).toLowerCase());
    if (new Set(opts).size !== opts.length) r.fail('그림→방탈출', `보기 중복: ${q.options.join(' / ')}`);
    if (opts.filter((v) => v === norm(q.answer).toLowerCase()).length !== 1) r.fail('그림→방탈출', '정답이 보기에 1개가 아님');
  }
  if (escPicture.typing.some((q) => !q.image)) r.fail('그림→방탈출', '타이핑 문항에 그림이 없음');
  if (escPicture.order.some((q) => !q.image)) r.fail('그림→방탈출', '나열 문항에 그림이 없음');
  for (const q of escPicture.order) {
    if (q.tokens.join(' ') !== q.answer) r.fail('그림→방탈출', `나열 토큰과 정답이 다름: ${q.answer}`);
  }
  console.log(`   방탈출 그림 4지선다 ${escPicture.choice.length} · 타이핑 ${escPicture.typing.length} · 나열 ${escPicture.order.length}`);

  // ⓑ 화면 요구사항 — 폰 카메라 촬영 버튼(capture=environment)과 저작권 안내가 화면 코드에 있어야 한다
  const wizardSrc = readFileSync(new URL('../src/components/academy/PictureBookWizard.jsx', import.meta.url), 'utf8');
  if (!/capture="environment"/.test(wizardSrc)) r.fail('그림 화면', '카메라로 바로 찍기(capture="environment") 입력이 없음');
  if (!/picture-camera-button/.test(wizardSrc)) r.fail('그림 화면', '카메라 버튼(testid=picture-camera-button)이 없음');
  if (!/PICTURE_COPYRIGHT_NOTICE/.test(wizardSrc)) r.fail('그림 화면', '업로드 영역 저작권 안내 문구가 화면에 없음');

  // ⑤ 저장·용량 계산 — 그림이 중복 저장되지 않고, 세트 한도를 넘으면 화면이 막는다
  const bytes = dataUrlBytes(imageUrl);
  if (bytes !== 300) r.fail('그림 용량', `dataURL 400글자 → 300바이트를 기대했는데 ${bytes}`);
  const summary = pictureSetSummary(pictureItems);
  if (summary.withImage !== 5) r.fail('그림 요약', `그림 붙은 문항 ${summary.withImage}개 (5개 기대)`);
  if (summary.total !== 5) r.fail('그림 요약', `문항 ${summary.total}개 (5개 기대)`);
  const keptImage = dedupeItems([...pictureItems, ...pictureItems]);
  if (keptImage.length !== 5) r.fail('그림 저장', `중복 제거 후 ${keptImage.length}문항 (5개 기대)`);
  if (keptImage.some((item) => !item.imageUrl)) r.fail('그림 저장', '중복 제거에서 그림이 빠짐');
  if (pictureBytesOf(pictureItems) !== 5 * bytes) r.fail('그림 용량', '세트 그림 용량 합계가 틀림');
  console.log(`   그림 ${summary.pages}장 · 문항 ${summary.total}개 · 용량 ${Math.round(pictureBytesOf(pictureItems) / 1024)}KB`);

  // ⑥ 저장 모양 — 그림은 세트에 한 번만(Firestore 1MB 한도) · 읽을 때 문항에 다시 붙는다
  const compact = compactPictureImages(pictureItems);
  if (compact.images.length !== 1) r.fail('그림 저장', `같은 그림 5문항인데 images ${compact.images.length}개 (1개 기대)`);
  if (compact.items.some((item) => item.imageUrl)) r.fail('그림 저장', '압축 후에도 문항에 그림 본문이 남음');
  if (!compact.items.every((item) => item.imageRef === 'img1')) r.fail('그림 저장', '문항이 그림을 가리키지(imageRef) 않음');
  const hydrated = hydratePictureImages(compact.items, compact.images);
  if (!hydrated.every((item) => item.imageUrl === imageUrl)) r.fail('그림 읽기', '되살린 그림이 원본과 다름');
  if (!hydrated.every((item) => !!item.imageLabel)) r.fail('그림 읽기', '되살릴 때 그림 라벨이 빠짐');
  if (uniquePictureBytes(pictureItems) !== bytes) r.fail('그림 용량', `서로 다른 그림 용량이 ${uniquePictureBytes(pictureItems)} (${bytes} 기대)`);
  // 3장 × 5유형 = 15문항이라도 문서에는 그림 3장만 들어간다
  const threePages = [];
  for (let p = 1; p <= 3; p += 1) {
    const url = `data:image/webp;base64,${String(p).repeat(400)}`;
    normalized.items.forEach((item, i) => threePages.push({ ...item, id: `p${p}-${i}`, imageUrl: url, imageLabel: `그림 ${p}` }));
  }
  const bigCompact = compactPictureImages(threePages);
  if (bigCompact.images.length !== 3) r.fail('그림 저장', `3장 15문항인데 images ${bigCompact.images.length}개 (3개 기대)`);
  if (bigCompact.items.length !== 15) r.fail('그림 저장', `문항 ${bigCompact.items.length}개 (15개 기대)`);
  const docImageBytes = bigCompact.images.reduce((sum, img) => sum + dataUrlBytes(img.url), 0);
  if (docImageBytes > 700 * 1024) r.fail('그림 저장', `그림 3장 ${Math.round(docImageBytes / 1024)}KB — 문서 한도(1MB)에 너무 가까움`);
  console.log(`   3장×5유형 15문항 → 문서에는 그림 ${bigCompact.images.length}장(${Math.round(docImageBytes / 1024)}KB) · 문항은 imageRef 로 연결`);
}


console.log('== 10) 왕초보 한국어 6단계 (코리언클릭 국제교육원 직영 과정)');
{
  const { KOREAN_STAGES, koreanCourseStats, koreanSpeechText, getKoreanStage } = await import('../src/data/koreanCourse.js');
  const { buildStageQuiz, progressMap, courseTotals, normalizeStageProgress } = await import('../src/lib/koreanProgressMath.js');
  const { buildProgressPatch, summarizeStudent } = await import('../src/lib/koreanProgressStore.js');

  if (KOREAN_STAGES.length !== 6) r.fail('한국어 6단계', `단계가 6개가 아님(${KOREAN_STAGES.length})`);
  const stats = koreanCourseStats();
  const seenIds = new Set();
  const seenKo = new Map();
  let cards = 0;
  let quizTotal = 0;
  for (const stage of KOREAN_STAGES) {
    const where = `한국어 ${stage.no}단계(${stage.id})`;
    if (!stage.title || !stage.subtitle) r.fail(where, '단계 이름/부제 없음');
    if (stage.items.length < 10) r.fail(where, `카드가 ${stage.items.length}장 (10장 이상 필요)`);
    const kos = new Set();
    const ens = new Set();
    for (const item of stage.items) {
      cards += 1;
      if (seenIds.has(item.id)) r.fail(where, `카드 id 중복: ${item.id}`);
      seenIds.add(item.id);
      if (!item.ko || !item.rom || !item.en) r.fail(`${where} ${item.id}`, '한국어/발음/뜻 중 빠진 값');
      // 낱자(ㄱ·ㅏ)는 일부러 한 글자다 — 자모만 있는지 검사하는 scanText 는 쓰지 않고 직접 본다.
      for (const [key, value] of [['ko', item.ko], ['rom', item.rom], ['en', item.en], ['note', item.note]]) {
        if (value == null || value === '') continue;
        if (String(value) !== String(value).normalize('NFC')) r.fail(`${where} ${item.id}`, `${key} 한글 NFD 깨짐`);
        if (/<\/?[a-zA-Z][^>]*>|&(?:[a-zA-Z]{2,8}|#\d{2,5});/.test(String(value))) r.fail(`${where} ${item.id}`, `${key} HTML 노출`);
      }
      const speech = koreanSpeechText(item);
      if (!speech) r.fail(`${where} ${item.id}`, '소리로 읽을 말(tts) 없음');
      if (seenKo.has(`${stage.id}|${item.ko}`)) r.fail(where, `같은 카드가 두 번: ${item.ko}`);
      seenKo.set(`${stage.id}|${item.ko}`, item.id);
      if (kos.has(item.ko)) r.fail(where, `한국어 중복: ${item.ko}`);
      kos.add(item.ko);
      if (item.en && ens.has(item.en)) r.warn(where, `영어 뜻 중복: ${item.en}`);
      if (item.en) ens.add(item.en);
    }
    // 게임(4지선다) — 같은 seed 면 같은 문제, 보기 4개·정답 1개
    const quiz = buildStageQuiz(stage, { count: 10, seed: 20261217 });
    if (quiz.length < 5) r.fail(where, `게임 문항이 ${quiz.length}개뿐`);
    quizTotal += quiz.length;
    for (const q of quiz) {
      if (q.options.length !== 4) r.fail(`${where} 게임`, `보기 ${q.options.length}개`);
      if (new Set(q.options).size !== q.options.length) r.fail(`${where} 게임`, `보기 중복: ${q.options.join(' / ')}`);
      if (q.options.filter((o) => o === q.answer).length !== 1) r.fail(`${where} 게임`, `정답이 보기에 1개가 아님: ${q.answer}`);
      if (q.answerIndex < 0) r.fail(`${where} 게임`, '정답 위치 없음');
      if (!q.prompt) r.fail(`${where} 게임`, '문제 문장 없음');
    }
    const again = buildStageQuiz(stage, { count: 10, seed: 20261217 });
    if (JSON.stringify(quiz.map((q) => q.id)) !== JSON.stringify(again.map((q) => q.id))) {
      r.fail(where, '같은 seed 인데 게임 문항이 달라짐');
    }
  }
  if (cards !== stats.total) r.fail('한국어 6단계', `카드 합계 불일치(${cards} ≠ ${stats.total})`);

  // 진행 저장·집계 — 없는 카드 id 는 버리고, 점수는 0~100 으로 자른다
  const stage1 = getKoreanStage('hangul');
  const patch = buildProgressPatch('hangul', {
    known_ids: [stage1.items[0].id, 'nope', stage1.items[0].id, stage1.items[1].id],
    review_ids: [stage1.items[1].id, stage1.items[2].id],
    game_best: 180,
    game_plays: -3,
  });
  if (patch.error) r.fail('한국어 저장', patch.error.error_message);
  if (patch.known_ids.length !== 2) r.fail('한국어 저장', `없는 id 가 걸러지지 않음(${patch.known_ids.length})`);
  if (patch.review_ids.includes(stage1.items[1].id)) r.fail('한국어 저장', '통과 카드가 더 외우기에 남음');
  if (patch.game_best !== 100) r.fail('한국어 저장', `점수 상한이 안 걸림(${patch.game_best})`);
  if (patch.game_plays !== 0) r.fail('한국어 저장', `도전 횟수 하한이 안 걸림(${patch.game_plays})`);
  const wrongStage = buildProgressPatch('없는단계', { known_ids: [] });
  if (!wrongStage.error) r.fail('한국어 저장', '없는 단계가 통과됨');

  const map = progressMap([{ stage_id: 'hangul', known_ids: [stage1.items[0].id], review_ids: [], game_best: 80, game_plays: 2 }]);
  const totals = courseTotals(map);
  if (totals.known !== 1 || totals.total !== stats.total) r.fail('한국어 진행', `합계 계산 틀림(${totals.known}/${totals.total})`);
  if (map.numbers.known_ids.length !== 0) r.fail('한국어 진행', '빈 단계가 채워지지 않음');
  const sum = summarizeStudent([{ stage_id: 'hangul', known_ids: [stage1.items[0].id, stage1.items[1].id] }]);
  if (sum.by_stage.hangul !== 2 || sum.percent <= 0) r.fail('한국어 진행', '단계별 통과 수 집계 틀림');
  const cleaned = normalizeStageProgress({ stage_id: 'hangul', known_ids: ['nope', stage1.items[0].id], game_best: 999 }, 'hangul');
  if (cleaned.known_ids.length !== 1 || cleaned.game_best !== 100) r.fail('한국어 진행', '저장 줄 정리 틀림');
  console.log(`   ${stats.stages}단계 · 카드 ${stats.total}장 · 게임 문항 ${quizTotal}개 검사`);
}


console.log('== 11) 코리언클릭 새 수업 방식 (모집공고 · 레벨테스트 · 웹진 · 주간 달성 · 학생증)');
{
  const { KOREAN_UNITS, KOREAN_LEVELS, unitCheckQuestions, unitsForLevel, koreanWebzineStats } = await import('../src/data/koreanWebzine.js');
  const { KOREAN_LEVEL_TEST, KOREAN_DOMAINS, levelTestQuestions, scoreDiagnostic } = await import('../src/data/koreanLevelTest.js');
  const { weeklyStats, weekDays, rankingScore } = await import('../src/lib/koreanStudy.js');
  const { barcodeSelfCheck, barcodeSvg } = await import('../src/lib/barcode128.js');
  const {
    cardCriteria, certificateCriteria, issueDocument, verifySignature, KOREAN_ISSUER,
  } = await import('../src/lib/koreanCredentials.js');
  const { KOREAN_STAGES } = await import('../src/data/koreanCourse.js');

  // ① 웹진 교재
  const stats = koreanWebzineStats();
  if (KOREAN_UNITS.length !== 8) r.fail('한국어 웹진', `단원 ${KOREAN_UNITS.length}개 (8개 기대)`);
  if (!KOREAN_LEVELS.beginner || !KOREAN_LEVELS.intermediate) r.fail('한국어 웹진', '초급·중급 정의 없음');
  if (unitsForLevel('beginner').length !== 4 || unitsForLevel('intermediate').length !== 4) r.fail('한국어 웹진', '반별 단원 수가 4개가 아님');
  const cardIds = new Set(KOREAN_STAGES.flatMap((s) => s.items.map((i) => i.id)));
  const seenUnits = new Set();
  for (const unit of KOREAN_UNITS) {
    const where = `웹진 ${unit.id}`;
    if (seenUnits.has(unit.id)) r.fail(where, '단원 id 중복');
    seenUnits.add(unit.id);
    if (!KOREAN_LEVELS[unit.level]) r.fail(where, `반(${unit.level})이 초급/중급이 아님`);
    if (!unit.title || !unit.summary) r.fail(where, '제목/요약 없음');
    if ((unit.blocks || []).length < 3) r.fail(where, '읽기 글이 3조각 미만');
    if ((unit.cards || []).length < 6) r.fail(where, '카드가 6장 미만');
    for (const id of unit.cards) if (!cardIds.has(id)) r.fail(where, `없는 카드 id: ${id}`);
    const checks = unitCheckQuestions(unit);
    if (checks.length !== 3) r.fail(where, `이해 확인이 ${checks.length}문제 (3문제 기대)`);
    for (const q of checks) {
      if (!q.q) r.fail(where, '문항 없음');
      if (q.options.length !== 4) r.fail(where, `보기 ${q.options.length}개`);
      if (new Set(q.options).size !== q.options.length) r.fail(where, `보기 중복: ${q.options.join(' / ')}`);
      if (q.answerIndex < 0) r.fail(where, '정답이 보기에 없음');
      if (!q.why) r.fail(where, '해설 없음');
    }
    const again = unitCheckQuestions(unit);
    if (JSON.stringify(again.map((q) => q.options)) !== JSON.stringify(checks.map((q) => q.options))) r.fail(where, '같은 단원인데 보기 순서가 달라짐');
  }
  console.log(`   단원 ${stats.total}개 · 초급 ${stats.perLevel.beginner.units} · 중급 ${stats.perLevel.intermediate.units} · 이해 확인 3문제씩`);

  // ② 통합 입학진단 → 반 배정 (초급 6 → 기준 통과 시 중급 6)
  const questions = levelTestQuestions();
  const partA = questions.filter((q) => q.part === 'A');
  const partB = questions.filter((q) => q.part === 'B');
  if (questions.length !== 12) r.fail('입학진단', `문항 ${questions.length}개 (12개 기대)`);
  if (partA.length !== 6 || partB.length !== 6) r.fail('입학진단', `초급 ${partA.length} · 중급 ${partB.length} (6·6 기대)`);
  if (KOREAN_LEVEL_TEST.minutes !== 3) r.fail('입학진단', '3분이 아님');
  if (KOREAN_LEVEL_TEST.partA_pass !== 4) r.fail('입학진단', '초급 통과 기준이 4문항이 아님');
  for (const domain of KOREAN_DOMAINS) {
    if (!questions.some((q) => q.domain === domain.id)) r.fail('입학진단', `${domain.label} 문항 없음`);
  }
  for (const q of questions) {
    if (q.options.length !== 4) r.fail('입학진단', `${q.id} 보기 4개 아님`);
    if (new Set(q.options).size !== q.options.length) r.fail('입학진단', `${q.id} 보기 중복`);
    if (q.answerIndex < 0) r.fail('입학진단', `${q.id} 정답 위치 없음`);
  }
  const none = scoreDiagnostic({});
  if (none.level !== 'beginner' || none.advanced) r.fail('입학진단', '0점인데 중급 문제가 출제됨');
  const perfect = scoreDiagnostic(Object.fromEntries(questions.map((q) => [q.id, q.answer])));
  if (perfect.level !== 'intermediate' || !perfect.advanced || perfect.score !== 100) r.fail('입학진단', '만점이 중급으로 배정되지 않음');
  if (perfect.domains && Object.keys(perfect.domains).length !== 5) r.fail('입학진단', '5영역 점수표가 아님');
  const aOnlyHigh = Object.fromEntries(partA.map((q) => [q.id, q.answer]));
  const advancedOnly = scoreDiagnostic(aOnlyHigh);
  if (!advancedOnly.advanced || advancedOnly.level !== 'beginner') r.fail('입학진단', '초급 만점인데 중급 문제가 이어지지 않거나 배정이 틀림');
  const aOnlyLow = Object.fromEntries(partA.slice(0, 2).map((q) => [q.id, q.answer]));
  const lowScore = scoreDiagnostic(aOnlyLow);
  if (lowScore.advanced || lowScore.level !== 'beginner') r.fail('입학진단', '초급 저점인데 중급 문제가 출제됨');
  if (!Array.isArray(perfect.weak)) r.fail('입학진단', '약점 영역 목록이 없음');
  console.log(`   ${questions.length}문항(초급 6·중급 6) · 5영역 · 0점=${none.level} · 만점=${perfect.level}`);

  // ③ 주 3회 · 60분 계산
  const now = new Date('2026-12-17T12:00:00+09:00');
  const days = weekDays(now);
  if (days.length !== 7 || days[0].label !== '월') r.fail('주간 달성', '주가 월요일에서 시작하지 않음');
  const empty = weeklyStats({ events: [] }, now);
  if (!empty.red) r.fail('주간 달성', '기록이 없는데 빨간불이 아님');
  const threeDays = weeklyStats({
    events: days.slice(0, 3).map((d) => ({ date: d.key, minutes: 20, kind: 'prep' })),
  }, now);
  if (threeDays.red) r.fail('주간 달성', '주 3회·60분을 채웠는데 빨간불');
  if (threeDays.achievedDays !== 3 || threeDays.totalMinutes !== 60) r.fail('주간 달성', `달성 계산 틀림(${threeDays.achievedDays}일/${threeDays.totalMinutes}분)`);
  const shortDays = weeklyStats({ events: days.slice(0, 2).map((d) => ({ date: d.key, minutes: 30, kind: 'prep' })) }, now);
  if (!shortDays.red) r.fail('주간 달성', '2회만 했는데 빨간불이 아님');
  const shortMinutes = weeklyStats({ events: [...days.slice(0, 3).map((d) => ({ date: d.key, minutes: 5, kind: 'prep' }))] }, now);
  if (!shortMinutes.red) r.fail('주간 달성', '3일이지만 60분 미만인데 빨간불이 아님');

  // ④ 랭킹 점수 (0~100)
  const study = {
    events: days.slice(0, 3).map((d) => ({ date: d.key, minutes: 20, kind: 'prep', unit_id: 'b1' })),
    units: { b1: { prep_at: 'x', check_score: 100, minutes: 20 } },
    games: { hangul: { best: 90, plays: 2 } },
  };
  const score = rankingScore(study, { level: 'beginner' });
  if (!(score > 0 && score <= 100)) r.fail('랭킹', `점수 범위 밖(${score})`);

  // ⑤ 바코드 (Code 128B)
  const barcode = barcodeSelfCheck('KCC-2026-0001');
  if (!barcode.ok) r.fail('바코드', `모듈 수 불일치(${barcode.modules} ≠ ${barcode.expected})`);
  const svg = barcodeSvg('KCC-2026-0001', { height: 30 });
  if (!svg.includes('<svg') || !svg.includes('<rect')) r.fail('바코드', 'SVG 생성 실패');
  console.log(`   바코드 모듈 ${barcode.modules}개 · 체크섬 포함 ${barcode.values.length}심볼`);

  // ⑥ 학생증 · 수료증 기준과 서명
  const baseProfile = {
    enrollment: { name: 'Lina', nationality: 'Vietnam', level: 'beginner', levelScore: 58 },
    completion: { done: 0, total: 4 },
    study: { events: [], units: {}, games: {} },
  };
  if (cardCriteria(baseProfile).every((c) => c.met)) r.fail('학생증', '아무 기록 없이 기준 통과');
  const goodProfile = {
    enrollment: { name: 'Lina', nationality: 'Vietnam', level: 'beginner', levelScore: 58, joinedAt: '2026-12-01T00:00:00.000Z' },
    completion: { done: 4, total: 4 },
    study: {
      events: [{ date: '2026-12-15', minutes: 300, kind: 'prep', unit_id: 'b1' }],
      units: { b1: { prep_at: 'x', check_score: 100 } },
      games: { hangul: { best: 80, plays: 1 } },
    },
  };
  if (!cardCriteria(goodProfile).every((c) => c.met)) r.fail('학생증', '기준을 채웠는데 통과하지 못함');
  if (!certificateCriteria(goodProfile).filter((c) => !c.optional).every((c) => c.met)) r.fail('수료증', '수료 기준을 채웠는데 통과하지 못함');
  const issued = issueDocument('card', goodProfile, { quiet: true });
  if (!issued.ok) r.fail('학생증', '발급 실패');
  if (!verifySignature(issued.row)) r.fail('학생증', '발급 서명 검증 실패');
  if (issued.row.issuer !== KOREAN_ISSUER) r.fail('학생증', '발급처가 코리언클릭 국제교육원이 아님');
  if (!/^KCC-\d{4}-[A-Z0-9]{5,10}$/.test(issued.row.number)) r.fail('학생증', `발급번호 형식 오류(${issued.row.number})`);
  if (verifySignature({ ...issued.row, name: 'Mallory' })) r.fail('학생증', '이름을 바꿨는데 서명이 통과함');
  const preview = issueDocument('certificate', goodProfile, { quiet: true, preview: true });
  if (!preview.ok || !preview.row.number.endsWith('-P')) r.fail('수료증', '미리보기 발급번호 규칙 오류');
  console.log(`   학생증 기준 4개 · 발급번호 ${issued.row.number} · 서명·변조 검사 통과`);

  // ⑦ 약점 맞춤 숙제 · 영상 목록 CSV
  const { recommendHomework } = await import('../src/lib/koreanHomework.js');
  const hw = recommendHomework({
    enrollment: { level: 'beginner', weak: ['tense'], domains: { tense: { score: 33, total: 3 }, question: { score: 100, total: 1 } } },
    study: { games: { hangul: { best: 40, plays: 1 } }, mistakes: { hangul: ['hg-01'] }, units: {} },
  });
  if (hw.length !== 3) r.fail('맞춤 숙제', `숙제 ${hw.length}개 (3개 기대)`);
  if (!hw.some((t) => t.kind === 'drill' && t.domain === 'tense')) r.fail('맞춤 숙제', '가장 약한 영역(시제) 연습이 없음');
  for (const task of hw) {
    if (!task.title || !task.cta) r.fail('맞춤 숙제', '제목/버튼 이름 없음');
    if (task.kind === 'drill' && (task.questions || []).length !== 3) r.fail('맞춤 숙제', '영역 연습이 3문제가 아님');
  }
  const { videosToCsv, APPS_SCRIPT_SNIPPET } = await import('../src/lib/koreanVideo.js');
  const csv = videosToCsv([{ name: 'Lina', nationality: 'Vietnam', level: 'beginner', mode: 'after', consent: true, created_at: '2026-12-17', duration_sec: 30, storage: 'drive', drive_status: 'sent' }]);
  if (!csv.startsWith('이름,') || !csv.includes('After')) r.fail('말하기 영상', 'CSV 형식 오류');
  if (!APPS_SCRIPT_SNIPPET.includes('function doPost')) r.fail('말하기 영상', 'Apps Script 코드 없음');
  console.log(`   숙제 ${hw.length}개(영역 연습·웹진·게임) · 영상 CSV ${csv.split('\n').length}줄`);
}

reportAndExit(r, { title: '플레이온(younggo-academy) 배포 전 차단기' });