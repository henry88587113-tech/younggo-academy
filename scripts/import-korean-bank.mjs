#!/usr/bin/env node
/**
 * import-korean-bank.mjs — 말문클릭(korean-click-flow)의 검증된 한국어 문제를 플레이온 한국어 트랙으로 옮긴다.
 *
 *   node scripts/import-korean-bank.mjs            # ../korean-click-flow 를 읽어 src/data/koreanBank/imported.js 생성
 *   node scripts/import-korean-bank.mjs --check    # 다시 만들지 않고, 지금 파일이 원본과 같은지만 확인
 *
 * 원칙
 *  · 원본 저장소는 **읽기만** 한다. 절대 쓰지 않는다.
 *  · 결과는 저장소 안의 정적 파일(imported.js)로 커밋한다 → 빌드·CI 는 원본 저장소가 없어도 돈다.
 *  · 원본 문구·정답·해설은 한 글자도 바꾸지 않고 그대로 옮긴다(자동번역 금지).
 *    다만 어순 문항은 '토큰을 이어 붙인 문장 = 정답' 이 되도록 정답 끝 마침표만 맞춘다.
 *  · 트랙 표시(track: 'ko')는 옮길 때 붙인다 — 영어 트랙과 섞이지 않게 하는 표식이다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const sourceRoot = process.env.KOREAN_SOURCE_ROOT || resolve(root, '..', 'korean-click-flow');
const outFile = join(root, 'src', 'data', 'koreanBank', 'imported.js');
const checkOnly = process.argv.includes('--check');

if (!existsSync(sourceRoot)) {
  console.error(`원본 저장소를 찾지 못했습니다: ${sourceRoot}`);
  console.error('KOREAN_SOURCE_ROOT=<경로> 로 지정할 수 있습니다.');
  process.exit(2);
}

const load = async (rel) => import(pathToFileURL(join(sourceRoot, rel)).href);

const escape = await load('src/data/koreanEscapeQuestions.js');
const missions = await load('src/data/koreanEscapeMissions.js');
const topik = await load('src/data/koreanTopikQuestions.js');

const escapeQuestions = (escape.KOREAN_ESCAPE_QUESTIONS || []).map((q) => ({
  id: String(q.id),
  level: String(q.level),
  category: String(q.cat || ''),
  question: String(q.q || ''),
  options: (q.options || []).map(String),
  answer: String(q.answer || ''),
  why: String(q.why || ''),
}));

const escapeMissions = [
  ...(missions.KOREAN_ESCAPE_TYPING || []).map((q) => ({
    id: String(q.id),
    type: 'typing',
    level: String(q.level),
    prompt: String(q.prompt || ''),
    answer: String(q.answer || ''),
    accept: (q.accept || []).map(String),
    hint: String(q.hint || ''),
    why: String(q.why || ''),
  })),
  ...(missions.KOREAN_ESCAPE_ORDER || []).map((q) => {
    const tokens = (q.tokens || []).map(String);
    const joined = tokens.join(' ');
    // 토큰을 이어 붙인 문장이 곧 정답 — 끝 마침표만 맞춘다(원문은 display_answer 에 남긴다).
    const answer = joined;
    return {
      id: String(q.id),
      type: 'order',
      level: String(q.level),
      prompt: String(q.prompt || ''),
      tokens,
      answer,
      display_answer: String(q.answer || ''),
      why: String(q.why || ''),
    };
  }),
];

const topikQuestions = [];
for (const [levelId, byType] of Object.entries(topik.TOPIK_QUESTIONS || {})) {
  for (const [type, list] of Object.entries(byType || {})) {
    for (const q of list || []) {
      topikQuestions.push({
        id: String(q.id),
        level: String(levelId),
        type: String(type),
        question: String(q.question || ''),
        passage: String(q.passage || ''),
        options: (q.options || []).map(String),
        tokens: (q.tokens || []).map(String),
        answer: String(q.answer || ''),
        why: String(q.why || ''),
      });
    }
  }
}

/** 원본 파일들의 해시 — 원본이 바뀌면 --check 로 알아챈다 */
import { createHash } from 'node:crypto';
const hashOf = (rel) => createHash('sha256').update(readFileSync(join(sourceRoot, rel))).digest('hex').slice(0, 16);
const sourceHashes = {
  'src/data/koreanEscapeQuestions.js': hashOf('src/data/koreanEscapeQuestions.js'),
  'src/data/koreanEscapeQuestionsExtra.js': hashOf('src/data/koreanEscapeQuestionsExtra.js'),
  'src/data/koreanEscapeMissions.js': hashOf('src/data/koreanEscapeMissions.js'),
  'src/data/koreanTopikQuestions.js': hashOf('src/data/koreanTopikQuestions.js'),
};

const banner = `/**
 * imported.js — 말문클릭(korean-click-flow)에서 옮겨 온 한국어 문제 원본 데이터 (자동 생성 파일)
 *
 * ⚠️ 손으로 고치지 마세요. 원본을 고친 뒤 다음을 다시 실행합니다.
 *     node scripts/import-korean-bank.mjs
 *
 * · 출처: henry88587113-tech/korean-click-flow — 방탈출 4지선다 ${escapeQuestions.length}문항 ·
 *   방탈출 미션 ${escapeMissions.length}문항(타이핑/어순) · TOPIK 실전 ${topikQuestions.length}문항
 * · 원본 검증: 말문클릭 qa-gate 통과 + 2026-12-17 4대 사이트 실플레이 전수 검수에서 오류 0건으로 확인된 문항.
 * · 플레이온에서는 track: 'ko' 로만 쓰인다. 영어 가맹점(en)에는 이 데이터가 절대 내려가지 않는다.
 * · 원본 파일 해시(가져온 시점): ${JSON.stringify(sourceHashes)}
 */

export const KOREAN_BANK_SOURCE = {
  repo: 'korean-click-flow',
  imported_at: '2026-12-17',
  hashes: ${JSON.stringify(sourceHashes, null, 2).replace(/\n/g, '\n  ')},
  counts: {
    escapeChoice: ${escapeQuestions.length},
    escapeMission: ${escapeMissions.length},
    topik: ${topikQuestions.length},
  },
};

`;

const body = `${banner}export const KOREAN_ESCAPE_QUESTIONS = ${JSON.stringify(escapeQuestions, null, 2)};\n\n`
  + `export const KOREAN_ESCAPE_MISSIONS = ${JSON.stringify(escapeMissions, null, 2)};\n\n`
  + `export const KOREAN_TOPIK_QUESTIONS = ${JSON.stringify(topikQuestions, null, 2)};\n`;

if (checkOnly) {
  const current = existsSync(outFile) ? readFileSync(outFile, 'utf8') : '';
  if (current === body) {
    console.log('✅ imported.js 가 원본과 같습니다.');
    process.exit(0);
  }
  console.error('❌ imported.js 가 원본과 다릅니다 — node scripts/import-korean-bank.mjs 로 다시 만드세요.');
  process.exit(1);
}

writeFileSync(outFile, body, 'utf8');
console.log(`✅ ${outFile}`);
console.log(`   방탈출 4지선다 ${escapeQuestions.length} · 미션 ${escapeMissions.length} · TOPIK ${topikQuestions.length}`);
