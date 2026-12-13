/**
 * validate_questions.mjs — 플레이온 문제은행 검수
 *   · 코스별 생성 문항 수, 문항 id 중복
 *   · 4지선다: 보기 4개·서로 다름·정답 1개
 *   · 방탈출에 쓰이는 4지선다 풀(GAME-003/006/007) 규모와 정답 유일성
 *   · 문제 문장 중복
 */
import {
  LEVEL_TAGS, buildLevelQuestions, buildLevelQuestionsAll, levelCounts, levelGameCounts,
} from '../src/data/questionBank.js';
import { buildEscapeQuizPool } from '../src/lib/escapeQuiz.js';

const problems = [];
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const all = buildLevelQuestionsAll();
const ids = new Set();
for (const row of all) {
  if (ids.has(row.id)) problems.push(`id 중복: ${row.id}`);
  ids.add(row.id);
  const opts = [row.option_1, row.option_2, row.option_3, row.option_4].filter((o) => o !== undefined && o !== null && o !== '');
  if (opts.length === 4) {
    if (new Set(opts.map(norm)).size !== 4) problems.push(`보기 중복 ${row.id}`);
    if (opts.filter((o) => norm(o) === norm(row.answer)).length !== 1) problems.push(`정답 개수 이상 ${row.id}`);
  }
  if (!row.question_text) problems.push(`문제 없음 ${row.id}`);
  if (!row.answer) problems.push(`정답 없음 ${row.id}`);
}

// 코스 안에서 같은 문제 문장이 두 번 나오면 안 된다
for (const tag of LEVEL_TAGS) {
  const seen = new Map();
  for (const row of buildLevelQuestions(tag)) {
    // 독해·그림카드 게임은 발문이 공통 문구라 지문(card/passage)·정답까지 함께 본다
    const key = `${row.game_code}|${norm(row.question_text)}|${norm(row.extra_data?.card)}|${norm(row.extra_data?.passage)}|${norm(row.answer)}`;
    if (seen.has(key)) problems.push(`문항 중복 ${tag}: ${row.id} = ${seen.get(key)}`);
    seen.set(key, row.id);
  }
}

console.log('코스별 문항 수', levelCounts());
console.log('전체', all.length, '문항 (id', ids.size, ')');
for (const tag of ['초등', '중등', '고등', '수능']) {
  const pool = buildEscapeQuizPool(tag);
  const byGame = pool.reduce((a, q) => ({ ...a, [q.gameCode]: (a[q.gameCode] || 0) + 1 }), {});
  console.log(`방탈출 풀 ${tag}: ${pool.length}문항`, byGame);
  if (pool.length < 40) problems.push(`방탈출 풀 부족 ${tag}: ${pool.length}`);
  for (const q of pool) {
    if (new Set(q.options.map(norm)).size !== q.options.length) problems.push(`방탈출 보기 중복 ${q.id}`);
    if (q.options.filter((o) => norm(o) === norm(q.answer)).length !== 1) problems.push(`방탈출 정답 이상 ${q.id}`);
    if (!q.explanation) problems.push(`방탈출 해설 없음 ${q.id}`);
  }
}

const counts = levelGameCounts();
for (const tag of LEVEL_TAGS) {
  for (const [code, n] of Object.entries(counts[tag])) {
    if (!n) problems.push(`문항 0 ${tag} ${code}`);
  }
}

if (problems.length) {
  console.log(`\n❌ 문제 ${problems.length}건`);
  problems.slice(0, 40).forEach((p) => console.log(' -', p));
  process.exit(1);
}
console.log('\n✅ 구조·정답 1개·중복 검사 통과');
