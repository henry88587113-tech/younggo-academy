/**
 * review-question-bank.mjs — 사람이 확인할 만한 의미 중복·모호 보기 후보를 뽑는다.
 *
 * 구조 검수(validate-question-bank.mjs)를 통과한 뒤, 아래 경우를 "검토 후보"로 출력한다.
 *  - 한국어 보기끼리 어간이 2글자 이상 겹치는 경우(예: 선택 / 선택하다)
 *  - 한 보기가 다른 보기를 포함하는 경우
 *  - 정답과 보기가 사실상 같은 표현인 경우
 *  - 같은 코스에서 같은 보기 조합이 반복되는 경우
 */
import {
  buildLevelQuestionsAll,
  LEVEL_TAGS,
} from '../src/data/questionBank.js';

const rows = buildLevelQuestionsAll();
const flags = [];
const norm = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const koOnly = (v) => /[가-힣]/.test(v) && !/[A-Za-z]/.test(v);
const stem = (v) =>
  norm(v)
    .replace(/(하다|된다|이다|되다|한|된|하는|되는|으로|에서|에게|보다|처럼|같은|적인|적으로)$/g, '')
    .replace(/[^가-힣]/g, '');

for (const row of rows) {
  const where = `${row.level_tag}/${row.game_code}/${row.id}`;
  const options = [row.option_1, row.option_2, row.option_3, row.option_4].map(norm).filter(Boolean);
  if (options.length !== 4) continue;

  // 한국어 보기끼리 어간 중복
  for (let i = 0; i < options.length; i += 1) {
    for (let j = i + 1; j < options.length; j += 1) {
      const a = options[i];
      const b = options[j];
      if (!koOnly(a) || !koOnly(b)) continue;
      const sa = stem(a);
      const sb = stem(b);
      if (sa.length >= 2 && sb.length >= 2 && (sa.startsWith(sb) || sb.startsWith(sa))) {
        flags.push({ where, kind: '어간 중복', detail: `${a} / ${b}` });
      }
      if (a.includes(b) || b.includes(a)) {
        flags.push({ where, kind: '보기 포함 관계', detail: `${a} / ${b}` });
      }
    }
  }

  // 영어 보기끼리 한 단어가 다른 보기에 그대로 포함되는 경우(구/절 보기)
  for (let i = 0; i < options.length; i += 1) {
    for (let j = i + 1; j < options.length; j += 1) {
      const a = options[i].toLowerCase();
      const b = options[j].toLowerCase();
      if (!/[a-z]/.test(a) || !/[a-z]/.test(b)) continue;
      const wordsA = a.split(/[^a-z']+/).filter(Boolean);
      const wordsB = b.split(/[^a-z']+/).filter(Boolean);
      const shared = wordsA.filter((w) => w.length >= 3 && wordsB.includes(w));
      if (shared.length) {
        flags.push({ where, kind: '영어 보기 단어 중복', detail: `${a} / ${b} (${shared.join(', ')})` });
      }
    }
  }
}

// 같은 코스에서 동일 보기 조합 반복
const setMap = new Map();
for (const row of rows) {
  const options = [row.option_1, row.option_2, row.option_3, row.option_4].map(norm).filter(Boolean).sort();
  if (options.length !== 4) continue;
  const key = `${row.level_tag}|${options.join('§')}`;
  if (setMap.has(key)) {
    flags.push({
      where: `${row.level_tag}/${row.game_code}/${row.id}`,
      kind: '보기 조합 반복',
      detail: `${setMap.get(key)} 와 동일`,
    });
  } else {
    setMap.set(key, `${row.game_code}/${row.id}`);
  }
}

console.log(`검토 후보 ${flags.length}건 / 전체 ${rows.length}문항`);
const grouped = {};
for (const f of flags) {
  if (!grouped[f.kind]) grouped[f.kind] = [];
  grouped[f.kind].push(f);
}
for (const [kind, list] of Object.entries(grouped)) {
  console.log(`\n## ${kind} (${list.length})`);
  list.slice(0, 80).forEach((f) => console.log(`- ${f.where}: ${f.detail}`));
  if (list.length > 80) console.log(`... 외 ${list.length - 80}건`);
}

// 전체 목록을 파일로도 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
fs.writeFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'question-bank-review.json'),
  JSON.stringify(flags, null, 2)
);
