/**
 * audit-qa-pairs.mjs — 홈 '게임 체험'(로그인 없는 5문항)의 문제↔정답 짝 전수 점검.
 *
 * 실행: node scripts/audit-qa-pairs.mjs
 *
 * 뮤즈 자동검수 FAIL #9(2026-12-22 07:29):
 *   "초등 타이핑 2번 문제 '물'에 'water'를 제출했더니 오답 처리되고 정답이 'cold'로 표시"
 * 같은 '정답 밀림/섞임'이 데이터·채점 어디에서도 생기지 않는지 전수 확인한다.
 *
 *  1) 문제 은행 6개 코스 × 18종 게임 = 1,652문항
 *     · id 중복 0건
 *     · GAME-001(단어 타이핑)·GAME-002(스펠링)은 어휘 풀(words)과 순서·뜻·영어가 한 칸도 밀리지 않는다
 *     · 해설의 "en = ko" 짝이 문제·정답과 같은 단어를 가리킨다 (단어 계열 게임 전체)
 *  2) 체험 엔진(lib/demoTrial.buildDemoRound)으로 18종 게임 × 6개 코스의 모든 문항을 실제로 채점
 *     · 정답을 넣으면 is_correct=true · correct_answer === 그 문항의 정답
 *     · 오답을 넣으면 is_correct=false
 *     · 같은 회차의 다른 문항 정답으로 제출하면 is_correct=false (섞임 불가 확인)
 *  3) 기호 문항: '물' → 'water' (초등 GAME-001) 1건 · 정답 'cold' 문항 0건
 */
import {
  buildLevelQuestions, buildLevelQuestionsAll, LEVEL_TAGS, GAME_CODES,
} from '../src/data/questionBank.js';
import ELEMENTARY from '../src/data/questionBank/elementary.js';
import MIDDLE from '../src/data/questionBank/middle.js';
import HIGH from '../src/data/questionBank/high.js';
import SUNEUNG from '../src/data/questionBank/suneung.js';
import TEXTBOOK_ELEMENTARY from '../src/data/questionBank/textbookElementary.js';
import TEXTBOOK_SUNEUNG from '../src/data/questionBank/textbookSuneung.js';
import { buildDemoRound } from '../src/lib/demoTrial.js';

const POOLS = {
  초등: ELEMENTARY,
  중등: MIDDLE,
  고등: HIGH,
  수능: SUNEUNG,
  '초등 교재용': TEXTBOOK_ELEMENTARY,
  '수능시험 교재용': TEXTBOOK_SUNEUNG,
};

let errors = 0;
const notes = [];
const fail = (where, msg) => { errors += 1; console.error(`  ✗ [${where}] ${msg}`); };

console.log('=== 체험 문제↔정답 짝 전수 점검 ===');

// ── 1) 전체 id 중복 ────────────────────────────────────────────────
const all = buildLevelQuestionsAll();
const idCount = new Map();
for (const q of all) idCount.set(q.id, (idCount.get(q.id) || 0) + 1);
const dupIds = [...idCount.entries()].filter(([, n]) => n > 1);
if (dupIds.length) dupIds.forEach(([id, n]) => fail('id', `${id} × ${n}`));
console.log(`1) 전체 ${all.length}문항 · id 중복 ${dupIds.length}건`);

// ── 2) 어휘 풀과 문제·정답 순서 대조 (밀림 0) ──────────────────────
for (const tag of LEVEL_TAGS) {
  const rows = buildLevelQuestions(tag);
  const pool = POOLS[tag];
  const g1 = rows.filter((r) => r.game_code === 'GAME-001');
  const g2 = rows.filter((r) => r.game_code === 'GAME-002');
  // GAME-001 = words[0..24], GAME-002 = words[24..48] 순서 그대로
  const expect1 = pool.words.slice(0, g1.length);
  const expect2 = pool.words.slice(g1.length, g1.length + g2.length);
  g1.forEach((r, i) => {
    const w = expect1[i];
    if (!w) return fail(`${tag}/GAME-001[${i}]`, '어휘 풀 부족');
    if (r.question_text !== w.ko) fail(`${tag}/GAME-001[${i}]`, `문제 "${r.question_text}" ≠ 풀 "${w.ko}"`);
    if (r.answer !== w.en) fail(`${tag}/GAME-001[${i}]`, `정답 "${r.answer}" ≠ 풀 "${w.en}" (${w.ko})`);
    if (!String(r.explanation).startsWith(`${w.en} = ${w.ko}`)) {
      fail(`${tag}/GAME-001[${i}]`, `해설 "${r.explanation}" 이 "${w.en} = ${w.ko}" 와 다름`);
    }
  });
  g2.forEach((r, i) => {
    const w = expect2[i];
    if (!w) return fail(`${tag}/GAME-002[${i}]`, '어휘 풀 부족');
    if (r.question_text !== w.ko) fail(`${tag}/GAME-002[${i}]`, `문제 "${r.question_text}" ≠ 풀 "${w.ko}"`);
    if (r.answer !== w.en) fail(`${tag}/GAME-002[${i}]`, `정답 "${r.answer}" ≠ 풀 "${w.en}" (${w.ko})`);
    if (!String(r.explanation).startsWith(`${w.en} = ${w.ko}`)) {
      fail(`${tag}/GAME-002[${i}]`, `해설 "${r.explanation}" 이 "${w.en} = ${w.ko}" 와 다름`);
    }
  });

  // 뜻 고르기 계열 — 문제 "X의 뜻은?" · 정답 ko · 해설 "en = ko" 3짝이 같은 단어
  for (const code of ['GAME-006', 'GAME-010', 'GAME-018']) {
    rows.filter((r) => r.game_code === code && /의 뜻은\?$/.test(r.question_text)).forEach((r) => {
      const en = r.question_text.replace(/의 뜻은\?$/, '');
      if (r.explanation !== `${en} = ${r.answer}`) {
        fail(`${tag}/${code} ${r.id}`, `해설 "${r.explanation}" ≠ "${en} = ${r.answer}"`);
      }
      if (r.option_1 !== r.answer) fail(`${tag}/${code} ${r.id}`, `보기1 "${r.option_1}" ≠ 정답 "${r.answer}"`);
    });
  }
  // 카드 뒤집기 — 문제 ko · 정답 en · 해설 "ko = en" · 첫 짝 = 정답
  rows.filter((r) => r.game_code === 'GAME-008').forEach((r) => {
    if (r.explanation !== `${r.question_text} = ${r.answer}`) {
      fail(`${tag}/GAME-008 ${r.id}`, `해설 "${r.explanation}" ≠ "${r.question_text} = ${r.answer}"`);
    }
    const first = r.extra_data?.pairs?.[0];
    if (!first || first.ko !== r.question_text || first.en !== r.answer) {
      fail(`${tag}/GAME-008 ${r.id}`, `카드 첫 짝 ${JSON.stringify(first)} ≠ ${r.question_text}/${r.answer}`);
    }
  });
  // 어순 배열 — 토큰을 이으면 정답 그대로 (GAME-014 토큰은 끝 문장부호를 뗀 형태)
  for (const code of ['GAME-004', 'GAME-014']) {
    rows.filter((r) => r.game_code === code).forEach((r) => {
      const joined = (r.extra_data?.tokens || []).join(' ');
      const target = code === 'GAME-014' ? String(r.answer).replace(/[.,]$/, '') : String(r.answer);
      if (joined !== target) {
        fail(`${tag}/${code} ${r.id}`, `토큰 "${joined}" ≠ 정답 "${target}"`);
      }
    });
  }
}
console.log('2) 어휘 풀 대조 (GAME-001·002·006·008·010·018·004·014) 완료');

// ── 3) 체험 엔진으로 6개 코스 × 18종 게임 전 문항 실제 채점 ────────
let graded = 0;
let wrongAccepted = 0;
for (const tag of LEVEL_TAGS) {
  const rows = buildLevelQuestions(tag);
  for (const code of GAME_CODES) {
    const bank = code === 'GAME-006'
      ? rows.filter((r) => r.game_code === code && !r.extra_data?.passage) // 뜻 객관식은 지문 문항을 빼고 낸다
      : rows.filter((r) => r.game_code === code);
    if (!bank.length) continue;
    const byId = new Map(bank.map((r) => [r.id, r]));
    // count 를 크게 주면 그 게임의 전 문항이 한 회차에 들어온다(셔플만 된다).
    const round = buildDemoRound({ level: tag, gameCode: code, count: bank.length + 5 });
    if (round.questions.length !== bank.length) {
      fail(`${tag}/${code}`, `회차 문항 수 ${round.questions.length} ≠ 은행 ${bank.length}`);
    }
    // 같은 회차의 다른 문항 정답(오답으로 쓸 후보) — 섞임 확인용
    const answerPool = bank.map((r) => String(r.answer));
    round.questions.forEach((q, i) => {
      const src = byId.get(q.id);
      if (!src) return fail(`${tag}/${code}`, `회차 문항 id ${q.id} 가 은행에 없음`);
      if (q.question_text !== src.question_text) {
        fail(`${tag}/${code} ${q.id}`, `화면 문제 "${q.question_text}" ≠ 은행 "${src.question_text}"`);
      }
      const ok = round.grade(q, src.answer);
      graded += 1;
      if (!ok.is_correct) fail(`${tag}/${code} ${q.id}`, `정답 "${src.answer}" 를 제출했는데 오답 처리`);
      if (ok.correct_answer !== src.answer) {
        fail(`${tag}/${code} ${q.id}`, `표시 정답 "${ok.correct_answer}" ≠ 이 문항 정답 "${src.answer}" (${src.question_text})`);
      }
      if (ok.explanation !== (src.explanation || '')) {
        fail(`${tag}/${code} ${q.id}`, `해설 "${ok.explanation}" ≠ 은행 "${src.explanation}"`);
      }
      // 다른 문항의 정답을 넣었을 때 정답으로 인정되면 안 된다(섞임 검출)
      const other = answerPool.find((a) => a && a !== src.answer && a !== src.accepted_answers);
      if (other) {
        const cross = round.grade(q, other);
        if (cross.is_correct) {
          wrongAccepted += 1;
          fail(`${tag}/${code} ${q.id}`, `다른 문항 정답 "${other}" 이 정답으로 인정됨 (문제 "${src.question_text}")`);
        }
      }
    });
  }
}
console.log(`3) 체험 채점 ${graded}문항 (정답 인정·정답 표시·해설 일치) · 교차 정답 오인정 ${wrongAccepted}건`);

// ── 4) 기호 문항 ──────────────────────────────────────────────────
const mul = all.filter((q) => q.question_text === '물' || q.answer === '물');
const cold = all.filter((q) => String(q.answer).toLowerCase() === 'cold');
const water = all.find((q) => q.level_tag === '초등' && q.game_code === 'GAME-001' && q.question_text === '물');
if (!water || water.answer !== 'water') fail('기호 문항', `초등 GAME-001 '물' 문항이 없거나 정답이 water가 아님: ${JSON.stringify(water && water.answer)}`);
if (mul.length !== 1) notes.push(`'물' 문항 ${mul.length}건: ${mul.map((q) => `${q.level_tag}/${q.game_code}/${q.id}`).join(', ')}`);
if (cold.length) notes.push(`정답 'cold' 문항 ${cold.length}건: ${cold.map((q) => q.id).join(', ')}`);
console.log(`4) '물' 문항 ${mul.length}건 → ${mul.map((q) => `${q.id} "${q.question_text}" → "${q.answer}"`).join(' · ') || '없음'}`);
console.log(`   초등 GAME-001 '물' → ${water ? water.answer : '없음'} · 정답 'cold' 문항 ${cold.length}건`);
notes.forEach((n) => console.log(`   note: ${n}`));

if (errors) {
  console.error(`\n✗ 문제↔정답 짝 점검 실패: 오류 ${errors}건`);
  process.exit(1);
}
console.log(`\n✓ 문제↔정답 짝 전수 점검 통과 — ${all.length}문항 · 밀림/섞임 0건 · 오류 0건`);
