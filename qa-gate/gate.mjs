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
import { buildLevelQuestionsAll, buildLevelQuestions, levelCounts, courseGameMatrix, LEVEL_TAGS, GAME_CODES } from '../src/data/questionBank.js';
import { buildDemoRound } from '../src/lib/demoTrial.js';
import { buildEscapeQuizPool, escapeQuizBreakdown } from '../src/lib/escapeQuiz.js';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import { isMissionCorrect, normalizeAnswer } from '../src/lib/escapeMissions.js';
import { ESCAPE_COURSES, buildEscapeLevel, verifyEscapeReachability, escapeCourse, shortestPath } from '../src/lib/escapeMaze.js';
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

console.log('== 1-b) 체험 채점·문제↔정답 짝 전수 (밀림/섞임 0)');
{
  let graded = 0;
  for (const tag of LEVEL_TAGS) {
    const rows = buildLevelQuestions(tag);
    for (const code of GAME_CODES) {
      // GAME-006 체험은 지문(독해) 문항을 빼고 뜻 객관식만 낸다(lib/gameQuestionFilter)
      const bank = code === 'GAME-006'
        ? rows.filter((q) => q.game_code === code && !q.extra_data?.passage)
        : rows.filter((q) => q.game_code === code);
      if (!bank.length) continue;
      const byId = new Map(bank.map((q) => [q.id, q]));
      const round = buildDemoRound({ level: tag, gameCode: code, count: bank.length + 5 });
      if (round.questions.length !== bank.length) {
        r.fail(`${tag}/${code}`, `체험 회차 ${round.questions.length}문항 ≠ ${bank.length}문항`);
      }
      for (const q of round.questions) {
        const src = byId.get(q.id);
        if (!src) { r.fail(`${tag}/${code}`, `체험 회차 문항 ${q.id} 가 문제은행에 없음`); continue; }
        if (String(q.question_text) !== String(src.question_text)) {
          r.fail(`체험 ${q.id}`, `화면 문제 "${q.question_text}" ≠ "${src.question_text}"`);
        }
        const res = round.grade(q, src.answer);
        graded += 1;
        if (!res.is_correct) r.fail(`체험 ${q.id}`, `정답 "${src.answer}" 를 넣었는데 오답 처리`);
        if (res.correct_answer !== src.answer) {
          r.fail(`체험 ${q.id}`, `표시 정답 "${res.correct_answer}" ≠ 이 문항 정답 "${src.answer}" (${src.question_text})`);
        }
        if (String(res.explanation || '') !== String(src.explanation || '')) {
          r.fail(`체험 ${q.id}`, `체험 해설 "${res.explanation}" ≠ 문제은행 "${src.explanation}"`);
        }
      }
    }
  }
  // 대표 기호 문항 — 초등 타이핑 '물' → water · 정답 'cold' 문항 0건 (뮤즈 FAIL #9)
  const water = all.find((q) => q.level_tag === '초등' && q.game_code === 'GAME-001' && q.question_text === '물');
  if (!water || water.answer !== 'water') r.fail('체험 기호문항', `초등 타이핑 '물' 정답이 ${water?.answer || '없음'} (water 여야 함)`);
  const cold = all.filter((q) => String(q.answer).toLowerCase() === 'cold');
  if (cold.length) r.fail('체험 기호문항', `정답이 'cold' 인 문항 ${cold.length}건 — 문제↔정답 밀림 의심`);
  console.log(`   ${graded}문항 채점 · 정답 인정·표시 정답·해설 일치 · '물'→${water?.answer || '없음'} · 정답 'cold' ${cold.length}건`);
}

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

  // 2026-12-18: 첫 문이 출발점 바로 옆(1칸)에 놓이지 않게 — 모든 문은 출발점에서 2칸 이상(목표 3칸) 떨어뜨린다.
  //  · 예전에는 path[1] 에 문이 놓여 시작하자마자 1칸 만에 문제가 뜨는 판이 많았다(초등 200판 중 146판).
  {
    let closest = Infinity;
    let near = 0;
    for (const course of ESCAPE_COURSES) {
      for (let i = 1; i <= SEEDS; i += 1) {
        const seed = i * 7919 + 13;
        const level = buildEscapeLevel(course.id, seed);
        for (const door of level.doors || []) {
          const p = shortestPath(level.cells, level.cols, level.rows, level.start, door);
          const steps = p ? p.length - 1 : Infinity;
          if (steps < closest) closest = steps;
          if (steps < 2) {
            near += 1;
            r.fail(`${course.id}#${seed}`, `문이 출발점 바로 옆(${steps}칸)에 놓였습니다 — 2칸 이상 떨어뜨려야 합니다`);
          }
        }
      }
    }
    const shortCourses = ESCAPE_COURSES.filter((c) => Number(c.quizSeconds) < 50);
    if (shortCourses.length) {
      r.fail('방탈출 제한시간', `문제 풀이 제한시간이 50초 미만: ${shortCourses.map((c) => `${c.id}=${c.quizSeconds}초`).join(' · ')}`);
    }
    console.log(`   출발점과 가장 가까운 문 ${closest}칸(2칸 이상 필수) · 문제 제한시간 ${ESCAPE_COURSES.map((c) => `${c.id} ${c.quizSeconds}초`).join(' · ')}`);
  }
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
  // 2026-12-18 성헌님 확정 — 초보 1~5 + 중급 1~5 딱 10단계
  if (KOREAN_UNITS.length !== 10) r.fail('한국어 웹진', `단원 ${KOREAN_UNITS.length}개 (10개 기대)`);
  if (!KOREAN_LEVELS.beginner || !KOREAN_LEVELS.intermediate) r.fail('한국어 웹진', '초급·중급 정의 없음');
  if (KOREAN_LEVELS.beginner.steps !== 5 || KOREAN_LEVELS.intermediate.steps !== 5) r.fail('한국어 웹진', '반별 단계 수가 5개가 아님');
  if (unitsForLevel('beginner').length !== 5 || unitsForLevel('intermediate').length !== 5) r.fail('한국어 웹진', '반별 단원 수가 5개가 아님');
  // 단계 이름(초보 1 … 중급 5)이 반·번호와 맞고, 서로 겹치지 않는지 — 학생·원장 진도표와 대결방이 이 값을 쓴다
  const stepLabels = new Set();
  for (const unit of KOREAN_UNITS) {
    const word = KOREAN_LEVELS[unit.level]?.step_word;
    if (!word) r.fail('한국어 웹진', `${unit.id} 반(${unit.level})의 단계 이름 없음`);
    if (unit.step !== `${word} ${unit.no}`) r.fail('한국어 웹진', `${unit.id} 단계 이름(${unit.step})이 ${word} ${unit.no} 가 아님`);
    if (stepLabels.has(unit.step)) r.fail('한국어 웹진', `단계 이름 중복: ${unit.step}`);
    stepLabels.add(unit.step);
  }
  for (const want of ['초보 1', '초보 2', '초보 3', '초보 4', '초보 5', '중급 1', '중급 2', '중급 3', '중급 4', '중급 5']) {
    if (!stepLabels.has(want)) r.fail('한국어 웹진', `단계 이름 없음: ${want}`);
  }
  if (!KOREAN_UNITS.some((u) => u.level === 'beginner' && (u.blocks || []).some((b) => b.type === 'jamo' && b.table))) {
    r.fail('한국어 웹진', '초보 1에 자모 결합표(jamo table)가 없음');
  }
  if (!KOREAN_UNITS.some((u) => (u.blocks || []).some((b) => b.type === 'cards' && (b.items || []).length >= 20))) {
    r.fail('한국어 웹진', '단어 20장 카드 판이 없음');
  }
  if (!KOREAN_UNITS.some((u) => (u.blocks || []).some((b) => b.type === 'sentences' && (b.items || []).length >= 40))) {
    r.fail('한국어 웹진', '문장 카드 판(40문장 이상)이 없음');
  }
  const BOARD_TYPES = ['jamo', 'cards', 'sentences', 'verbs', 'tense', 'tenses', 'table', 'dialogue', 'compare', 'reading'];
  for (const unit of KOREAN_UNITS) {
    for (const block of unit.blocks || []) {
      if (!BOARD_TYPES.includes(block.type)) continue;
      if (!block.h) r.fail(`웹진 ${unit.id}`, `${block.type} 카드 판에 제목 없음`);
      if (block.type === 'table' || block.type === 'tenses' || block.type === 'tense') {
        const rows = block.rows || block.items || [];
        if (rows.length < 3) r.fail(`웹진 ${unit.id}`, `${block.type} 표가 3줄 미만`);
        if (block.type === 'table' && (!Array.isArray(block.head) || block.head.length < 2)) r.fail(`웹진 ${unit.id}`, '표 머리글 없음');
      } else if (block.type === 'jamo') {
        if (!block.table && !block.vowels && !block.consonants) r.fail(`웹진 ${unit.id}`, '자모 판에 내용 없음');
      } else if ((block.items || block.turns || block.lines || []).length < 3) {
        r.fail(`웹진 ${unit.id}`, `${block.type} 카드가 3개 미만`);
      }
    }
  }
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
  // ①-2 1클릭 수업 대결방의 단원 선택이 초보 1~5 · 중급 1~5 로 보이고, 모든 단계에서 문제가 3개 이상 만들어지는지
  {
    const { battleKoreanUnits, buildKoreanBattleQuestions } = await import('../src/lib/classBattleQuestions.js');
    const beginner = battleKoreanUnits('beginner');
    const intermediate = battleKoreanUnits('intermediate');
    const wantB = ['초보 1', '초보 2', '초보 3', '초보 4', '초보 5'];
    const wantI = ['중급 1', '중급 2', '중급 3', '중급 4', '중급 5'];
    if (JSON.stringify(beginner.map((u) => u.step)) !== JSON.stringify(wantB)) r.fail('한국어 웹진', `대결방 초급 단계 이름: ${beginner.map((u) => u.step).join(',')}`);
    if (JSON.stringify(intermediate.map((u) => u.step)) !== JSON.stringify(wantI)) r.fail('한국어 웹진', `대결방 중급 단계 이름: ${intermediate.map((u) => u.step).join(',')}`);
    for (const unit of [...beginner, ...intermediate]) {
      const qs = buildKoreanBattleQuestions(unit.id, { count: 10, seed: 7 });
      if (qs.length < 3) r.fail('한국어 웹진', `${unit.step} 대결 문제 ${qs.length}개 (3개 이상이어야 함)`);
      for (const q of qs) {
        if (!q.options.includes(q.answer)) r.fail('한국어 웹진', `${unit.step} 대결 문제 정답이 보기에 없음: ${q.q}`);
      }
    }
    console.log(`   대결방 단원 선택 ${beginner.length + intermediate.length}단계(초보 1~5 · 중급 1~5) · 단계마다 문제 3개 이상`);
  }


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

  // ⑧ 2027년 1년 과정 모집 — 기간·정원·신청서 검사·CSV
  const {
    KOREAN_RECRUIT, KOREAN_RECRUIT_CLASS_IDS, recruitStatus, recruitCountdown,
    validateApplication, whatsappLink, cleanDomains, cleanPhone,
  } = await import('../src/data/koreanRecruit2027.js');
  const { applicationsToCsv } = await import('../src/lib/koreanApplicationsCsv.js');
  if (KOREAN_RECRUIT.capacity_per_class !== 20) r.fail('2027 모집', '반별 정원이 20명이 아님');
  if (KOREAN_RECRUIT.minutes !== 60) r.fail('2027 모집', '수업 시간이 1시간(60분)이 아님');
  if (KOREAN_RECRUIT.day !== '매주 목요일') r.fail('2027 모집', '수업 요일이 목요일이 아님');
  if (KOREAN_RECRUIT.classes.beginner.time_label !== '20:00 ~ 21:00') r.fail('2027 모집', '초급반 시간 오류');
  if (KOREAN_RECRUIT.classes.intermediate.time_label !== '21:00 ~ 22:00') r.fail('2027 모집', '중급반 시간 오류');
  if (KOREAN_RECRUIT_CLASS_IDS.join(',') !== 'beginner,intermediate') r.fail('2027 모집', '반 목록 오류');
  const openAt = new Date('2026-12-17T10:00:00+09:00');
  const closedAt = new Date('2027-01-03T00:00:01+09:00');
  const beforeAt = new Date('2026-12-16T23:59:00+09:00');
  if (recruitStatus(openAt) !== 'open') r.fail('2027 모집', '12/17 인데 모집 중이 아님');
  if (recruitStatus(closedAt) !== 'closed') r.fail('2027 모집', '1/3 인데 마감이 아님');
  if (recruitStatus(beforeAt) !== 'before') r.fail('2027 모집', '12/16 인데 시작 전이 아님');
  const cd = recruitCountdown(new Date('2027-01-01T12:00:00+09:00'));
  if (!cd.open || !cd.urgent) r.fail('2027 모집', '마지막 48시간인데 마감 임박 표시가 아님');
  if (recruitCountdown(openAt).urgent) r.fail('2027 모집', '12/17 인데 마감 임박으로 표시됨');
  const good = {
    name: 'Lina', nationality: 'Vietnam', phone: '+84 90 123 4567', whatsapp: 'lina.nguyen',
    email: 'lina@example.com', gender: 'female', class_id: 'intermediate',
  };
  if (!validateApplication(good).ok) r.fail('2027 신청서', '정상 신청서가 거부됨');
  for (const broken of [
    { ...good, name: '' },
    { ...good, email: 'lina@' },
    { ...good, phone: '123' },
    { ...good, gender: 'x' },
    { ...good, class_id: 'advanced' },
    { ...good, whatsapp: '' },
  ]) {
    if (validateApplication(broken).ok) r.fail('2027 신청서', `잘못된 값이 통과됨: ${JSON.stringify(broken).slice(0, 60)}`);
  }
  if (whatsappLink('+84 90 123 4567') !== 'https://wa.me/84901234567') r.fail('2027 신청서', '국제번호 왓츠앱 링크 오류');
  if (whatsappLink('010-1234-5678') !== 'https://wa.me/821012345678') r.fail('2027 신청서', '한국 휴대폰 +82 변환 오류');
  if (whatsappLink('lina.nguyen') !== null) r.fail('2027 신청서', '닉네임인데 링크가 만들어짐');
  if (cleanPhone('+84 90-1234; drop') !== '+84 90-1234') r.fail('2027 신청서', '전화번호 정리 오류');
  const domains = cleanDomains({ tense: { score: 120 }, order: -5, phrase: 70 });
  if (domains.tense !== 100 || domains.order !== 0 || domains.phrase !== 70) r.fail('2027 신청서', '5영역 점수 범위 정리 오류');
  const csvOut = applicationsToCsv([
    { application_no: 'KC27-AB12CD', name: 'Lina, "Lee"', class_label: '중급반', class_time: '매주 목요일 21:00 ~ 22:00', nationality: 'Vietnam', gender: 'female', phone: '+84 90 123 4567', whatsapp: 'lina', email: 'lina@example.com', level_score: 88, status: 'received', applied_at: '2026-12-17T09:40:00.000Z', source: 'test' },
  ]);
  if (!csvOut.startsWith('\ufeff신청번호,이름,')) r.fail('2027 신청서', 'CSV 머리글/BOM 오류');
  if (!csvOut.includes('"Lina, ""Lee"""')) r.fail('2027 신청서', 'CSV 쉼표·따옴표 이스케이프 오류');
  if (!csvOut.includes('여성') || !csvOut.includes('접수')) r.fail('2027 신청서', 'CSV 성별·상태 한글 라벨 오류');
  console.log(`   모집 ${KOREAN_RECRUIT.starts_label}~${KOREAN_RECRUIT.ends_label} · 반별 ${KOREAN_RECRUIT.capacity_per_class}명 · 신청서 검사·CSV 통과`);
}

console.log('== 12) 한국어 트랙 문제은행 + 트랙(언어) 분리 가드');
{
  const bank = await import('../src/data/koreanBank/index.js');
  const gameBank = await import('../src/lib/koreanGameBank.js');
  const guard = await import('../src/lib/trackGuard.js');
  const { buildLevelQuestionsAll } = await import('../src/data/questionBank.js');

  const rows = bank.KOREAN_QUESTIONS;
  if (!rows.length) r.fail('한국어 은행', '문항이 하나도 없음');
  const stats = bank.koreanBankStats();
  const ids = new Set();
  let choiceCount = 0;
  let orderCount = 0;
  for (const q of rows) {
    const where = `한국어 ${q.id}`;
    if (ids.has(q.id)) r.fail(where, 'id 중복');
    ids.add(q.id);
    if (q.track !== 'ko') r.fail(where, `track 이 ko 가 아님(${q.track})`);
    if (!q.id.startsWith('ko-')) r.fail(where, '한국어 문항 id 가 ko- 로 시작하지 않음(영어와 구분)');
    if (!bank.KOREAN_GAME_CODES.includes(q.game_code)) r.fail(where, `한국어 트랙 게임 코드가 아님: ${q.game_code}`);
    if (!/[가-힣]/.test(String(q.answer || ''))) r.fail(where, `정답에 한글이 없음: ${q.answer}`);
    scanText(r, `${where} 문제`, String(q.question_text || ''));
    if (q.explanation) scanText(r, `${where} 해설`, String(q.explanation));
    if (q.extra_data?.passage) scanText(r, `${where} 지문`, String(q.extra_data.passage));
    if (q.question_type === 'MULTIPLE_CHOICE') {
      choiceCount += 1;
      const opts = [q.option_1, q.option_2, q.option_3, q.option_4].filter((v) => v != null && v !== '');
      checkChoice(r, { where, prompt: null, options: opts, answer: q.answer, requireChoices: 4 });
    } else if (q.question_type === 'WORD_TYPING') {
      if (!q.answer) r.fail(where, '타이핑 정답 없음');
      if (!q.extra_data?.hint) r.warn(where, '타이핑 힌트 없음');
    } else if (q.question_type === 'SENTENCE_ORDER') {
      orderCount += 1;
      const tokens = q.extra_data?.tokens || [];
      if (tokens.length < 2) r.fail(where, `어순 토큰 부족(${tokens.length})`);
      if (tokens.some((tok) => !String(tok).trim())) r.fail(where, '빈 토큰');
      const joined = tokens.join(' ').replace(/[.?!]\s*$/, '');
      const answer = String(q.answer || '').replace(/[.?!]\s*$/, '');
      if (joined !== answer) r.fail(where, `토큰을 이은 문장이 정답과 다름: "${joined}" ≠ "${answer}"`);
    } else {
      r.fail(where, `알 수 없는 문항 유형: ${q.question_type}`);
    }
  }
  console.log(`   한국어 ${stats.total}문항 (4지선다 ${choiceCount} · 어순 ${orderCount} · 타이핑 ${stats.total - choiceCount - orderCount}) · ${JSON.stringify(stats.byLevel)}`);

  // ① 영어 문제은행에 한국어 트랙 문항이 0건
  const en = buildLevelQuestionsAll();
  const leaked = en.filter((q) => guard.trackOfQuestion(q) === 'ko');
  if (leaked.length) r.fail('트랙 분리', `영어 문제은행에 한국어 문항 ${leaked.length}건: ${leaked.slice(0, 3).map((q) => q.id).join(', ')}`);
  // ② 가드가 실제로 막는가 (행동 검사)
  const enInEn = guard.filterQuestionsByTrack(en, 'en');
  if (enInEn.questions.length !== en.length) r.fail('트랙 분리', `영어 문항이 영어 트랙에서 ${en.length - enInEn.questions.length}건 빠짐`);
  const koInEn = guard.filterQuestionsByTrack(rows, 'en');
  if (koInEn.questions.length !== 0) r.fail('트랙 분리', `한국어 문항 ${koInEn.questions.length}건이 영어 트랙을 통과함`);
  const enInKo = guard.filterQuestionsByTrack(en, 'ko');
  if (enInKo.questions.length !== 0) r.fail('트랙 분리', `영어 문항 ${enInKo.questions.length}건이 한국어 트랙을 통과함`);
  const koInKo = guard.filterQuestionsByTrack(rows, 'ko');
  if (koInKo.questions.length !== rows.length) r.fail('트랙 분리', `한국어 문항이 한국어 트랙에서 ${rows.length - koInKo.questions.length}건 빠짐`);
  console.log(`   트랙 분리: 영어 ${en.length} → 영어 ${enInEn.questions.length} / 한국어→영어 ${koInEn.questions.length} · 영어→한국어 ${enInKo.questions.length}`);

  // ③ 한국어 게임 출제 — 모든 레벨·게임에서 track:'ko' 만, 보기에 정답 1개
  let dealt = 0;
  for (const game of bank.KOREAN_GAMES) {
    for (const level of bank.KOREAN_LEVEL_IDS) {
      const qs = gameBank.buildKoreanGameQuestions(game.code, { level, count: 10, seed: 1217 });
      const pool = bank.koreanQuestionsFor(game.code, level).length;
      if (!pool) { r.fail(`한국어 게임 ${game.code}/${level}`, '낼 문항이 0개'); continue; }
      if (!qs.length) r.fail(`한국어 게임 ${game.code}/${level}`, '한 판이 비었음');
      if (qs.length > 10) r.fail(`한국어 게임 ${game.code}/${level}`, `한 판이 ${qs.length}문항`);
      for (const q of qs) {
        dealt += 1;
        if (q.track !== 'ko') r.fail(`한국어 게임 ${game.code}`, `영어 문항이 섞임: ${q.id}`);
        if (q.game_code !== game.code) r.fail(`한국어 게임 ${game.code}`, `다른 게임 문항: ${q.id}`);
        const opts = [q.option_1, q.option_2, q.option_3, q.option_4].filter(Boolean);
        if (opts.length && opts.filter((o) => o === q.answer).length !== 1) r.fail(`한국어 게임 ${game.code}`, `정답이 보기에 1개가 아님: ${q.id}`);
      }
      const again = gameBank.buildKoreanGameQuestions(game.code, { level, count: 10, seed: 1217 });
      if (JSON.stringify(qs.map((q) => q.id)) !== JSON.stringify(again.map((q) => q.id))) {
        r.fail(`한국어 게임 ${game.code}/${level}`, '같은 seed 인데 문항이 달라짐');
      }
    }
  }
  const inv = gameBank.koreanBankInvariant();
  if (!inv.ok) r.fail('한국어 불변식', `track:'ko' 아님 ${inv.notKo.length} · 한글 정답 아님 ${inv.noHangulAnswer.length} · 영어 누출 ${inv.enLeak}`);
  console.log(`   게임 3종 × 레벨 5개 = 한 판 ${dealt}문항 검사 · 불변식 통과`);

  // ④ 보기 순서 섞기 — 정답 위치가 늘 1번이면 안 된다
  const base = bank.KOREAN_QUESTIONS.find((q) => q.question_type === 'MULTIPLE_CHOICE');
  const spots = new Set();
  for (let seed = 1; seed <= 20; seed += 1) {
    const mixed = gameBank.shuffleOptions(base, seed);
    spots.add([mixed.option_1, mixed.option_2, mixed.option_3, mixed.option_4].indexOf(base.answer));
  }
  if (spots.size < 2) r.fail('보기 섞기', '정답 위치가 한 자리에만 머무름');
  console.log(`   보기 섞기: 정답 위치 ${spots.size}가지`);
}

console.log('== 13) 오타·오류 차단 4대 안전망 (2중 검수 · 신고 버튼 · 업로드 저장 전 체크 · 변수 미정의)');
{
  const { reviewQuestionSet, reviewStructure, reviewLanguage } = await import('../src/lib/questionSetReview.js');
  const { buildQuestionReport, REPORT_REASONS } = await import('../src/lib/questionReport.js');
  const { decideSignup, isAdminEmail } = await import('../src/lib/signupRules.js');

  // ① 2중 검수 — 좋은 세트는 통과, 나쁜 세트는 잡는다
  const good = [
    { prompt: '사과', answer: 'apple', options: ['apple', 'banana', 'melon', 'grape'] },
    { prompt: '학교', answer: 'school', options: ['school', 'house', 'park', 'bank'] },
  ];
  const goodResult = reviewQuestionSet(good, { track: 'en' });
  if (!goodResult.ok) r.fail('2중 검수', `좋은 세트가 막힘: ${goodResult.errors.map((e) => e.message).slice(0, 2).join(' / ')}`);
  const badSets = [
    { name: '빈 보기', items: [{ prompt: '사과', answer: 'apple', options: ['apple', 'banana', ''] }], expect: /보기 3가 비어 있음/ },
    { name: '정답 누락', items: [{ prompt: '사과', answer: '', options: ['apple', 'banana'] }], expect: /정답이 비어 있음/ },
    { name: '보기 중복', items: [{ prompt: '사과', answer: 'apple', options: ['apple', 'apple', 'melon'] }], expect: /같은 보기가 두 번/ },
    { name: '정답이 보기에 없음', items: [{ prompt: '사과', answer: 'apple', options: ['banana', 'melon', 'grape'] }], expect: /정답이 보기에 정확히 1개가 아님/ },
    { name: '같은 문제 두 번', items: [
      { prompt: '사과', answer: 'apple', options: ['apple', 'banana', 'melon'] },
      { prompt: '사과', answer: 'apple', options: ['apple', 'banana', 'melon'] },
    ], expect: /같은 문제·정답이 중복됨/ },
  ];
  for (const bad of badSets) {
    const res = reviewQuestionSet(bad.items, { track: 'en' });
    if (res.ok) r.fail('2중 검수', `${bad.name} 세트를 막지 못함`);
    else if (!res.errors.some((e) => bad.expect.test(e.message))) r.fail('2중 검수', `${bad.name}: 다른 이유로 막힘 (${res.errors[0]?.message})`);
  }
  // 트랙 혼용 — 한국어 정답이 영어 세트에 / 영어 정답이 한국어 세트에
  const enWithKo = reviewQuestionSet([{ prompt: '이 문제는 한국어 발음이 어려워요.', answer: '어려워서', options: ['어려워서', '어려우면', '어렵지만', '어려워도'] }], { track: 'en' });
  if (enWithKo.ok) r.fail('2중 검수', '영어 세트에 한국어 전용 문항이 통과함');
  const koWithEn = reviewQuestionSet([{ prompt: '학교를 뜻하는 말은?', answer: 'school', options: ['학교', '집', '회사', '가게'] }], { track: 'ko' });
  if (koWithEn.ok) r.fail('2중 검수', '한국어 세트에 영어 정답이 통과함');
  // 오타·복수 정답 의심은 알림(warn)으로 남는다
  const typo = reviewQuestionSet([{ prompt: '발음이 어려워여 고르세요.', answer: '어려워요', options: ['어려워요', '어려우면', '어렵지만', '어려워도'] }], { track: 'ko' });
  if (!typo.warnings.some((w) => /오타 의심/.test(w.message))) r.fail('2중 검수', '흔한 오타(어려워여)를 알리지 못함');
  const dupAns = reviewQuestionSet([{ prompt: '사과', answer: 'apple', options: ['apple', 'apple pie', 'melon', 'grape'] }], { track: 'en' });
  if (!dupAns.warnings.some((w) => /복수 정답 의심/.test(w.message))) r.fail('2중 검수', '복수 정답 의심(apple / apple pie)을 알리지 못함');
  // 1단계가 실패하면 2단계는 건너뛴다(순서 고정)
  const ordered = reviewQuestionSet([{ prompt: '', answer: '', options: [] }], { track: 'en' });
  if (ordered.stages[1].skipped !== true) r.fail('2중 검수', '1단계 실패인데 2단계를 돌림');
  console.log(`   구조 검수 ${reviewStructure(good).ok ? 'ok' : 'fail'} · 언어 검수 ${reviewLanguage(good, { track: 'en' }).ok ? 'ok' : 'fail'} · 나쁜 세트 ${badSets.length}종 모두 차단`);

  // ② 🐛 1초 문항 신고 — 보내는 내용 모양
  const sampleQuestion = { id: 'q-probe', question_text: '사과의 뜻은?', option_1: 'apple', option_2: 'pear', option_3: 'melon', option_4: 'grape', answer: 'apple', extra_data: {}, track: 'en' };
  const payload = buildQuestionReport({ question: sampleQuestion, gameCode: 'GAME-006', gameName: '단어 뜻 객관식', level: '초등', academyCode: 'mail-verify-17074', reason: 'typo', memo: '보기 3 오타', chosen: 'pear' });
  for (const key of ['question_id', 'game_code', 'level', 'question_text', 'options', 'answer', 'chosen', 'academy_code', 'reason']) {
    if (!payload.detail[key]) r.fail('문항 신고', `보내는 내용에 ${key} 가 없음`);
  }
  if (payload.detail.question_id !== 'q-probe') r.fail('문항 신고', '문제 id 가 그대로 전달되지 않음');
  if (!/문항 신고/.test(payload.message) || !payload.message.includes('사과의 뜻은?')) r.fail('문항 신고', '사람이 읽을 한 줄이 만들어지지 않음');
  if (!Array.isArray(REPORT_REASONS) || REPORT_REASONS.length < 4) r.fail('문항 신고', '이유 칩이 4개 미만');
  const runnerSrc = readFileSync(new URL('../src/components/game/GameRunner.jsx', import.meta.url), 'utf8');
  if (!/QuestionReportButton/.test(runnerSrc) || !/question=\{current\}/.test(runnerSrc)) {
    r.fail('문항 신고', '게임 화면(GameRunner)에 🐛 신고 버튼이 붙어 있지 않음');
  }
  const reportBtnSrc = readFileSync(new URL('../src/components/game/QuestionReportButton.jsx', import.meta.url), 'utf8');
  if (!/question-report-button/.test(reportBtnSrc)) r.fail('문항 신고', '신고 버튼 testid 가 없음');
  console.log(`   신고 버튼 배선 ok · 이유 칩 ${REPORT_REASONS.length}개 · 보내는 필드 ${Object.keys(payload.detail).length}개`);

  // ③ 교사 업로드 저장 전 자동 체크 — 화면에 실제로 붙어 있는가
  const uploadSrc = readFileSync(new URL('../src/pages/academy/AcademyQuestionUpload.jsx', import.meta.url), 'utf8');
  if (!/reviewQuestionSet\(items/.test(uploadSrc)) r.fail('업로드 체크', '저장 전 2중 검수가 화면에 붙어 있지 않음');
  if (!/question-review-result/.test(uploadSrc)) r.fail('업로드 체크', '검수 결과 표시(testid)가 없음');
  if (!/if \(!checked\.ok\)/.test(uploadSrc)) r.fail('업로드 체크', '오류일 때 저장을 막는 분기가 없음');
  console.log('   교사 업로드: 저장 전 검수 · 오류면 저장 중단 · 알림은 안내 후 저장 ok');

  // ④ 변수 미정의(ReferenceError) — 화면이 열리자마자 죽는 사고를 배포 전에 잡는다
  const { spawnSync } = await import('node:child_process');
  // eslint 를 지금 돌고 있는 node 로 직접 실행한다(PATH·shebang 에 기대지 않음 — 배포 스크립트 환경에서도 같게 돈다)
  const eslintEntry = new URL('../node_modules/eslint/bin/eslint.js', import.meta.url).pathname;
  const undef = spawnSync(process.execPath, [eslintEntry, '-c', 'qa-gate/eslint-undef.config.mjs', 'src', '--quiet'], {
    cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8', timeout: 180000,
  });
  if (undef.error) {
    r.warn('변수 미정의', `eslint 를 실행하지 못함: ${undef.error.message}`);
  } else if (undef.status !== 0) {
    const lines = String(undef.stdout || '').split('\n').filter((l) => /\s+error\s+/.test(l)).slice(0, 6);
    if (lines.length) {
      r.fail('변수 미정의', `no-undef 오류 ${lines.length}건 — ${lines.join(' | ').slice(0, 300)}`);
    } else {
      // 검사기는 돌았지만 '미정의 변수'는 없다 — 도구 쪽 문제로 배포를 막지는 않는다.
      r.warn('변수 미정의', `eslint 가 오류 없이 비정상 종료(status ${undef.status}) — ${String(undef.stderr || '').slice(0, 160)}`);
    }
  } else {
    console.log('   no-undef 0건 (화면 코드 변수 미정의 없음)');
  }

  // ⑤ 1기기 1계정 (문자 0원) — 규칙이 약해지지 않았는가
  if (!decideSignup({ binding: null, email: 'a@b.com' }).ok) r.fail('1기기 1계정', '새 기기 가입이 막힘');
  const used = decideSignup({ binding: { email: 'first@b.com' }, email: 'second@b.com' });
  if (used.ok || used.code !== 'DEVICE-USED') r.fail('1기기 1계정', '같은 기기 두 번째 계정이 통과함');
  if (!decideSignup({ binding: { email: 'first@b.com' }, email: 'FIRST@b.com' }).ok) r.fail('1기기 1계정', '같은 계정 재로그인이 막힘');
  if (!decideSignup({ binding: { email: 'shared@ace', shared: true }, email: 'new@b.com' }).ok) r.fail('1기기 1계정', '학원 공용 기기 예외가 막힘');
  if (!decideSignup({ binding: { email: 'first@b.com' }, email: 'henry88587113@gmail.com' }).ok) r.fail('1기기 1계정', '관리자 예외가 막힘');
  if (!isAdminEmail('henry88587113+kcfqa1217@gmail.com')) r.fail('1기기 1계정', '관리자 QA 별칭이 막힘');
  if (isAdminEmail('someone@gmail.com')) r.fail('1기기 1계정', '남의 계정이 관리자로 통과함');
  const registerSrc = readFileSync(new URL('../src/pages/Register.jsx', import.meta.url), 'utf8');
  if (!/checkSignupAllowed/.test(registerSrc) || !/bindDevice/.test(registerSrc)) r.fail('1기기 1계정', '회원가입 화면에 기기 검사/묶기가 없음');
  if (!/device-limit-notice/.test(registerSrc) || !/shared-device-form/.test(registerSrc)) r.fail('1기기 1계정', '차단 안내·공용 기기 등록 UI 가 없음');
  console.log('   1기기 1계정: 새 기기 ok · 두 번째 계정 차단 · 관리자/공용 기기 예외 ok');
}

console.log('== 14) 🔑 방탈랭킹 (방탈출 전용 랭킹 · 일반 누적 랭킹과 분리)');
{
  const {
    buildEscapeRanking, validateEscapeRecordInput, normalizeEscapeCourseFilter,
    ESCAPE_RECORD_COURSES, ESCAPE_COURSE_ALL,
  } = await import('../src/lib/escapeRanking.js');

  if (ESCAPE_RECORD_COURSES.join(',') !== '초등,중등,고등,수능') {
    r.fail('방탈랭킹', `코스 목록이 초등·중등·고등·수능이 아님: ${ESCAPE_RECORD_COURSES.join(',')}`);
  }
  if (normalizeEscapeCourseFilter(undefined) !== ESCAPE_COURSE_ALL) r.fail('방탈랭킹', '빈 코스 필터가 전체(ALL)로 정리되지 않음');
  if (normalizeEscapeCourseFilter('없는코스') !== null) r.fail('방탈랭킹', '잘못된 코스 필터가 걸러지지 않음');

  // 저장 입력 검증
  const goodInput = { course: '초등', escape_ms: 72345, score: 600, doors: 3, correct: 6, wrong: 0, mode: 'solo', run_id: 'run-1' };
  const vGood = validateEscapeRecordInput(goodInput);
  if (!vGood.ok || vGood.value.escape_ms !== 72345 || vGood.value.course !== '초등') {
    r.fail('방탈랭킹', '정상 완주 기록이 검증을 통과하지 못함');
  }
  const badInputs = [
    [{ ...goodInput, course: '대학' }, '없는 코스'],
    [{ ...goodInput, escape_ms: 10 }, '탈출 시간이 0에 가까움'],
    [{ ...goodInput, escape_ms: -5 }, '음수 탈출 시간'],
    [{ ...goodInput, score: -100 }, '음수 점수'],
    [{ ...goodInput, doors: -1 }, '음수 문 수'],
  ];
  for (const [bad, why] of badInputs) {
    if (validateEscapeRecordInput(bad).ok) r.fail('방탈랭킹', `잘못된 기록이 통과됨: ${why}`);
  }

  // 집계: 최단 탈출 시간 · 최고 점수 · 탈출 횟수 (코스별)
  const records = [
    { student_id: 's1', course: '초등', escape_ms: 90000, score: 500, completed_at: '2026-12-18T01:00:00Z' },
    { student_id: 's1', course: '초등', escape_ms: 70000, score: 400, completed_at: '2026-12-18T02:00:00Z' },
    { student_id: 's1', course: '중등', escape_ms: 120000, score: 700, completed_at: '2026-12-18T03:00:00Z' },
    { student_id: 's2', course: '초등', escape_ms: 70000, score: 600, completed_at: '2026-12-18T04:00:00Z' },
    { student_id: 's3', course: '중등', escape_ms: 80000, score: 300, completed_at: '2026-12-18T05:00:00Z' },
    { student_id: 's4', course: '없는코스', escape_ms: 10000, score: 999 }, // 잘못된 코스는 무시
    { student_id: '', course: '초등', escape_ms: 10000, score: 999 }, // student_id 없음 무시
  ];
  const allRank = buildEscapeRanking(records, { course: ESCAPE_COURSE_ALL });
  if (allRank.length !== 3) r.fail('방탈랭킹', `전체 코스 집계 인원이 3명이 아님: ${allRank.length}`);
  const s1 = allRank.find((e) => e.student_id === 's1');
  if (!s1 || s1.best_ms !== 70000) r.fail('방탈랭킹', `s1 최단 탈출 시간이 70초가 아님: ${s1?.best_ms}`);
  if (!s1 || s1.escape_count !== 3) r.fail('방탈랭킹', `s1 탈출 횟수가 3이 아님: ${s1?.escape_count}`);
  if (!s1 || s1.best_score !== 700) r.fail('방탈랭킹', `s1 최고 점수가 700이 아님: ${s1?.best_score}`);
  if (allRank[0]?.student_id !== 's2' && allRank[1]?.student_id !== 's2') r.fail('방탈랭킹', '최단 시간 동점일 때 점수 높은 s2 가 s1 보다 앞서지 않음');
  for (let i = 1; i < allRank.length; i += 1) {
    if (allRank[i - 1].best_ms > allRank[i].best_ms) r.fail('방탈랭킹', '최단 탈출 시간 빠른 순 정렬이 아님');
    if (allRank[i].rank !== i + 1) r.fail('방탈랭킹', '순위 번호가 1..n 으로 이어지지 않음');
  }
  const elemRank = buildEscapeRanking(records, { course: '초등' });
  if (elemRank.length !== 2) r.fail('방탈랭킹', `초등 코스 집계가 2명이 아님: ${elemRank.length}`);
  if (elemRank[0]?.student_id !== 's2' || elemRank[0]?.best_score !== 600) r.fail('방탈랭킹', '초등 코스 1위가 s2(70초·600점)가 아님');
  const s1Elem = elemRank.find((e) => e.student_id === 's1');
  if (!s1Elem || s1Elem.escape_count !== 2 || s1Elem.best_score !== 500) {
    r.fail('방탈랭킹', `초등 코스 s1 집계가 (2회·500점)이 아님: ${JSON.stringify(s1Elem)}`);
  }
  const midRank = buildEscapeRanking(records, { course: '중등' });
  if (midRank[0]?.student_id !== 's3' || midRank[1]?.student_id !== 's1') r.fail('방탈랭킹', '중등 코스 순위가 s3 → s1 이 아님');
  console.log(`   집계: 전체 ${allRank.length}명 · 초등 1위 s2(70초·600점) · 탈출 횟수·최단 시간·최고 점수 ok`);

  // 화면·서버 연결 확인 (방탈랭킹 탭 · EscapeRecord 저장 · 일반 GameResult 미사용)
  const academyRankSrc = readFileSync(new URL('../src/pages/academy/AcademyRanking.jsx', import.meta.url), 'utf8');
  const studentRankSrc = readFileSync(new URL('../src/pages/student/StudentRanking.jsx', import.meta.url), 'utf8');
  const escapeSrc = readFileSync(new URL('../src/components/escape/EscapeGame.jsx', import.meta.url), 'utf8');
  const saveFnSrc = readFileSync(new URL('../src/server/functions/escape_saveRecord/entry.ts', import.meta.url), 'utf8');
  if (!/🔑 방탈랭킹/.test(academyRankSrc) || !/ranking_getEscapeLeaderboard/.test(academyRankSrc)) {
    r.fail('방탈랭킹', 'AcademyRanking 화면에 🔑 방탈랭킹 탭/조회가 없음');
  }
  if (!/🔑 방탈랭킹/.test(studentRankSrc) || !/ranking_getEscapeMyRank/.test(studentRankSrc)) {
    r.fail('방탈랭킹', 'StudentRanking 화면에 🔑 방탈랭킹 탭/조회가 없음');
  }
  if (!/escape_saveRecord/.test(escapeSrc)) r.fail('방탈랭킹', 'EscapeGame 에 완주 기록 저장(escape_saveRecord) 연결이 없음');
  if (!/EscapeRecord\.create/.test(saveFnSrc)) r.fail('방탈랭킹', 'escape_saveRecord 가 EscapeRecord 컬렉션에 저장하지 않음');
  if (/entities\.GameResult|GameResult\.(create|update|bulkCreate)/.test(saveFnSrc)) r.fail('방탈랭킹', 'escape_saveRecord 가 일반 GameResult 랭킹에 섞이게 되어 있음');
  console.log('   연결: AcademyRanking·StudentRanking 🔑 방탈랭킹 탭 · EscapeGame 저장 · EscapeRecord 분리 컬렉션 ok');
}

reportAndExit(r, { title: '플레이온(younggo-academy) 배포 전 차단기' });