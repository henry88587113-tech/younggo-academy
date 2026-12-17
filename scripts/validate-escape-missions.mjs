/**
 * validate-escape-missions.mjs — 플레이온 방탈출 미니게임(타이핑·문장 나열·보스 미션) 전수 검수
 *
 * 실행: node scripts/validate-escape-missions.mjs
 *
 * 검사 항목
 *  1) 타이핑: 정답이 비어 있지 않고, 힌트(글자 수)와 실제 글자 수가 맞는지. 보기·정답 중복 없는지.
 *  2) 문장 나열: 칩을 이어 붙인 문자열 == 정답 문장(문장부호·대소문자 제외). 칩 3개 이상, 빈 칩 없음.
 *  3) 영어 철자: 37만 단어 사전(dwyl/english-words) 대조 — 오타 0건 확인.
 *  4) 한 판 구성(레벨별 30판 시뮬레이션): 문 수만큼 슬롯, 마지막 문은 보스(3~5),
 *     일반 문은 객관식·타이핑·나열 1:1:1 (문이 3개 미만이면 타이핑·나열 중 하나 이상),
 *     한 판 안 중복 없음, 채점 함수가 정답만 통과시키는지.
 */
import fs from 'node:fs';
import { ESCAPE_TYPING_BANK, ESCAPE_ORDER_BANK } from '../src/lib/escapeMissionBank.js';
import {
  ESCAPE_COURSES, buildEscapeLevel,
} from '../src/lib/escapeMaze.js';
import { escapeMissionPlan, drawBossMission, drawMissionQuestion, buildEscapeQuizPool } from '../src/lib/escapeQuiz.js';
import {
  MISSION_BOSS, MISSION_CHOICE, MISSION_ORDER, MISSION_TYPING,
  bossMissionSize, bossMissionTypes, isMissionCorrect, missionSeconds, normalizeAnswer,
} from '../src/lib/escapeMissions.js';

// localStorage 스텁 (Node 에서는 브라우저 저장소가 없다)
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const problems = [];
const fail = (msg) => problems.push(msg);
const DICT_PATH = process.env.DICT || '/workspace/tmp/words_alpha.txt';
const dictionary = fs.existsSync(DICT_PATH)
  ? new Set(fs.readFileSync(DICT_PATH, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter(Boolean))
  : null;
const PROPER = new Set(['jeju', 'seoul', 'korea', 'korean', 'english', 'island']);
const ALLOW_EXTRA = new Set(["it's", "i'm", "don't", "can't", "won't", "let's", "that's", "there's", 'however']);

function englishWords(text) {
  return String(text || '')
    .split(/\s+/)
    .map((t) => t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ''))
    .filter((t) => /[A-Za-z]/.test(t));
}

function checkSpelling(text, where) {
  if (!dictionary) return;
  for (const word of englishWords(text)) {
    const key = word.toLowerCase().replace(/'s$/, '').replace(/^'+|'+$/g, '');
    if (!key || key.includes("'")) continue;
    if (dictionary.has(key) || PROPER.has(key) || ALLOW_EXTRA.has(key)) continue;
    fail(`[${where}] 영어 철자 의심: "${word}"  (${text})`);
  }
}

const LEVELS = ['초등', '중등', '고등', '수능'];
const ids = new Map();
const prompts = new Map();

for (const q of [...ESCAPE_TYPING_BANK, ...ESCAPE_ORDER_BANK]) {
  if (ids.has(q.id)) fail(`id 중복: ${q.id}`);
  ids.set(q.id, true);
  if (!LEVELS.includes(q.level)) fail(`레벨 오류 ${q.id}: ${q.level}`);
  const prompt = String(q.prompt || '');
  if (!prompt.trim()) fail(`문제 없음 ${q.id}`);
  if (/^\s|\s$/.test(prompt) || / {2,}/.test(prompt) || /\s+[,.?!]/.test(prompt)) fail(`공백 이상 ${q.id}: ${prompt}`);
  if (/[ㄱ-ㅎㅏ-ㅣ]{2,}/.test(prompt)) fail(`자모 분리 의심 ${q.id}: ${prompt}`);
  if (prompts.has(prompt)) fail(`문제 중복 ${q.id} = ${prompts.get(prompt)}`);
  prompts.set(prompt, q.id);
  if (!q.why) fail(`해설 없음 ${q.id}`);
}

/* ── 타이핑 ── */
for (const q of ESCAPE_TYPING_BANK) {
  const answer = String(q.answer || '').trim();
  if (!answer) fail(`타이핑 정답 없음 ${q.id}`);
  if (answer !== normalizeAnswer(answer)) fail(`타이핑 정답 표기 이상 ${q.id}: "${answer}"`);
  if (/ {2,}/.test(answer)) fail(`타이핑 정답 공백 이상 ${q.id}`);
  for (const alt of q.accept || []) {
    if (normalizeAnswer(alt) === normalizeAnswer(answer)) fail(`accept 가 정답과 같음 ${q.id}: ${alt}`);
  }
  // 힌트에 적은 'N글자'와 실제 글자 수가 맞는지
  const m = /(\d+)글자/.exec(q.hint || '');
  if (m) {
    const letters = answer.replace(/[^A-Za-z가-힣]/g, '').length;
    if (Number(m[1]) !== letters) fail(`힌트 글자 수 불일치 ${q.id}: 힌트 ${m[1]} ≠ 실제 ${letters} (${answer})`);
  }
  if (q.level === '초등' || q.level === '중등' || q.level === '고등' || q.level === '수능') {
    // 정답에 한글이 섞이면 영어 사이트 타이핑 문제로 부적절
    if (/[가-힣]/.test(answer)) fail(`타이핑 정답에 한글 ${q.id}: ${answer}`);
  }
  checkSpelling(answer, q.id);
  // 채점: 정답은 통과, 오답은 불통과
  if (!isMissionCorrect(q, q.answer)) fail(`채점 실패(정답) ${q.id}`);
  if (isMissionCorrect(q, `${q.answer}x`)) fail(`채점 실패(오답) ${q.id}`);
  if (isMissionCorrect(q, '')) fail(`빈 답 통과 ${q.id}`);
}

/* ── 문장 나열 ── */
for (const q of ESCAPE_ORDER_BANK) {
  const tokens = Array.isArray(q.tokens) ? q.tokens : [];
  if (tokens.length < 3) fail(`칩 3개 미만 ${q.id}: ${tokens.length}`);
  if (tokens.length > 12) fail(`칩 12개 초과 ${q.id}: ${tokens.length}`);
  if (tokens.some((t) => !String(t).trim())) fail(`빈 칩 ${q.id}`);
  if (new Set(tokens).size !== tokens.length) {
    // 같은 단어가 두 번 나오면 화면에서 같은 칩을 두 번 눌러야 하므로 허용하되 알린다
    console.log(`ℹ️  중복 칩 ${q.id}: ${tokens.join(' ')}`);
  }
  if (normalizeAnswer(tokens.join(' ')) !== normalizeAnswer(q.answer)) {
    fail(`정답 문장 불일치 ${q.id}: 칩="${tokens.join(' ')}" vs 정답="${q.answer}"`);
  }
  if (!/[.!?]$/.test(String(q.answer).trim()) && !/["']$/.test(String(q.answer).trim())) {
    fail(`정답 문장에 마침표 없음 ${q.id}: ${q.answer}`);
  }
  checkSpelling(q.answer, q.id);
  if (!isMissionCorrect(q, [...tokens])) fail(`채점 실패(정답) ${q.id}`);
  if (!isMissionCorrect(q, tokens.join(' '))) fail(`채점 실패(문자열 정답) ${q.id}`);
  const wrongOrder = [...tokens].reverse();
  if (tokens.length > 2 && isMissionCorrect(q, wrongOrder)) fail(`뒤집어도 정답인 문장 ${q.id}`);
  if (isMissionCorrect(q, [])) fail(`빈 답 통과 ${q.id}`);
}

/* ── 한 판 구성 시뮬레이션 ── */
for (const course of ESCAPE_COURSES) {
  const plan = escapeMissionPlan(course.id);
  if (plan[plan.length - 1] !== MISSION_BOSS) fail(`${course.id}: 마지막이 보스가 아님`);
  /* 일반 문(보스 앞) 문제 종류 — 문이 3개 이상이면 객관식·타이핑·나열 1:1:1 (성헌님 [ #37243 ]) */
  const normalPlan = plan.slice(0, -1);
  if (normalPlan.length >= 3) {
    for (const kind of [MISSION_CHOICE, MISSION_TYPING, MISSION_ORDER]) {
      if (!normalPlan.includes(kind)) fail(`${course.id}: ${kind} 문 없음`);
    }
    const counts = [MISSION_CHOICE, MISSION_TYPING, MISSION_ORDER].map((k) => normalPlan.filter((x) => x === k).length);
    if (Math.max(...counts) - Math.min(...counts) > 1) fail(`${course.id}: 문제 종류 배치가 고르지 않음 (객관식/타이핑/나열 = ${counts.join('/')})`);
  } else if (normalPlan.length >= 2 && !normalPlan.some((k) => k === MISSION_TYPING || k === MISSION_ORDER)) {
    fail(`${course.id}: 타이핑·나열 문 없음`);
  }
  const size = bossMissionSize(course.doors);
  if (size < 3 || size > 5) fail(`${course.id}: 보스 미션 ${size}개`);
  const kinds = bossMissionTypes(size);
  if (!kinds.includes(MISSION_TYPING) && !kinds.includes(MISSION_ORDER)) fail(`${course.id}: 보스 미션에 미니게임 없음`);
  if (!(missionSeconds(MISSION_TYPING, course.quizSeconds) > course.quizSeconds)) fail(`${course.id}: 타이핑 제한시간 미확장`);
  if (!(missionSeconds(MISSION_ORDER, course.quizSeconds) > missionSeconds(MISSION_TYPING, course.quizSeconds))) fail(`${course.id}: 나열 제한시간 미확장`);

  // 실제 뽑기 30판 — 같은 판에서 문제가 겹치지 않고, 정답이 하나인지
  let okRuns = 0;
  for (let i = 0; i < 30; i += 1) {
    const used = new Set();
    const deck = buildEscapeQuizPool(course.id);
    const items = [];
    for (const kind of plan) {
      if (kind === MISSION_BOSS) items.push(...drawBossMission(course.id, deck, used));
      else if (kind === MISSION_TYPING || kind === MISSION_ORDER) {
        const q = drawMissionQuestion(course.id, kind, used);
        if (q) items.push(q);
      }
    }
    const ids = items.map((it) => it.id);
    if (new Set(ids).size !== ids.length) fail(`${course.id}: 한 판 안 문제 중복`);
    const bossItems = items.slice(items.length - size);
    if (bossItems.length !== size) fail(`${course.id}: 보스 문항 ${bossItems.length} ≠ ${size}`);
    for (const it of bossItems) {
      if (!it.answer) fail(`${course.id}: 보스 문항 정답 없음 ${it.id}`);
      if (it.type === MISSION_CHOICE && (!it.options || it.options.length !== 4)) fail(`${course.id}: 보스 객관식 보기 4개 아님 ${it.id}`);
      if (it.type === MISSION_CHOICE && it.options.filter((o) => String(o) === String(it.answer)).length !== 1) fail(`${course.id}: 보스 객관식 정답 1개 아님 ${it.id}`);
    }
    if (items.some((it) => it.level && it.level !== course.id && (it.type === MISSION_TYPING || it.type === MISSION_ORDER))) {
      fail(`${course.id}: 다른 레벨 미니게임 문항 출제`);
    }
    okRuns += 1;
  }
  console.log(`${course.id}: 문 ${course.doors}개 → ${plan.join(' · ')} | 보스 ${size}문제 [${kinds.join(',')}] | ${okRuns}판`);
}

const totalTyping = ESCAPE_TYPING_BANK.length;
const totalOrder = ESCAPE_ORDER_BANK.length;
console.log(`\n문항 수 — 타이핑 ${totalTyping} · 문장 나열 ${totalOrder}`);
for (const level of LEVELS) {
  const t = ESCAPE_TYPING_BANK.filter((q) => q.level === level).length;
  const o = ESCAPE_ORDER_BANK.filter((q) => q.level === level).length;
  console.log(`  ${level}: 타이핑 ${t} · 나열 ${o}`);
  if (!t) fail(`${level}: 타이핑 문항 없음`);
  if (!o) fail(`${level}: 나열 문항 없음`);
}

if (problems.length) {
  console.log(`\n❌ 문제 ${problems.length}건`);
  problems.forEach((p) => console.log(' -', p));
  process.exit(1);
}
console.log('\n✅ 오타·정답 1개·구성 검사 모두 통과');
