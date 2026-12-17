// verify-battle-student-sync-1217.mjs — 학생이 실제로 답을 고를 때 중계화면 미니 폰이 그대로 따라오는지 E2E
//
//  성헌님 확정(2026-12-17 [#37828]) "학생이 실제로 문제를 고를 때마다 실시간 동기화" 확인용.
//
//  1) Firestore 에 대기 방을 만들고, 브라우저(학생)가 #/battle/j/:code 로 이름만 넣고 입장한다.
//  2) 방을 playing 으로 바꾸고 학생이 보기 'love' 를 누른다.
//  3) 방 문서에 q_index · last_choice · last_correct 가 남았는지 REST 로 확인한다.
//  4) 중계화면(#/battle/s/:code)을 열어 P1 미니 폰에 그 학생이 고른 보기·정답 표시가 뜨고,
//     왼쪽 위 큰 문제에 정답 배지가 뜨는지 확인한다.
//  5) 테스트 방은 반드시 지운다.
//
// 사용: node scripts/verify-battle-student-sync-1217.mjs [baseUrl] [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = path.resolve(process.argv[3] || 'captures-battle-multiphone-1217-live');
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'playon-academy';
const REFERER = 'https://henry88587113-tech.github.io/younggo-academy/';
const API_KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const COLLECTION = 'ClassBattleRoom';
const CODE = 'MPSYN1';
const DOC_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/${CODE}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`);
}

const val = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
};

async function anonToken() {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer: REFERER, origin: 'https://henry88587113-tech.github.io' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const body = await res.json();
  if (!body.idToken) throw new Error(`익명 로그인 실패: ${JSON.stringify(body).slice(0, 200)}`);
  return body.idToken;
}

async function readRoom(token) {
  const res = await fetch(DOC_URL, { headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  if (!res.ok) return null;
  return res.json();
}

async function patchRoom(token, fields, mask) {
  const qs = (mask || []).map((f) => `updateMask.fieldPaths=${f}`).join('&');
  const res = await fetch(`${DOC_URL}${qs ? `?${qs}` : ''}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, referer: REFERER },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, val(v)])) }),
  });
  if (!res.ok) throw new Error(`방 수정 실패(${res.status}): ${(await res.text()).slice(0, 200)}`);
}

async function deleteRoom(token) {
  const res = await fetch(DOC_URL, { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  const gone = !(await fetch(DOC_URL, { headers: { authorization: `Bearer ${token}`, referer: REFERER } })).ok;
  return { ok: res.ok && gone, status: res.status, gone };
}

const QUESTIONS = [
  { id: 'sq1', q: '“사랑”의 뜻은?', options: ['love', 'hate', 'food', 'home'], answer: 'love', why: '사랑 = love' },
  { id: 'sq2', q: '“친구”를 영어로 하면?', options: ['family', 'friend', 'teacher', 'student'], answer: 'friend', why: '친구 = friend' },
  { id: 'sq3', q: '다음 중 받침이 있는 글자는?', options: ['가', '나', '각', '다'], answer: '각', why: '각 — 받침 ㄱ' },
];

const now = Date.now();
const room = {
  code: CODE,
  track: 'korean',
  academy_id: 'gold_test_academy',
  academy_code: 'GOLD-TEST',
  academy_name: '코리언클릭 국제교육원',
  accent: '#B4232A',
  unit_id: 'korean_g1_u1',
  unit_title: '가 1단원 · 한글 첫소리 — 모음과 자음',
  level: '초급',
  question_count: QUESTIONS.length,
  questions: QUESTIONS,
  status: 'waiting',
  host_name: '선생님',
  score_per_answer: 100,
  created_ms: now,
  started_ms: null,
  ended_ms: null,
  players: [],
};

const token = await anonToken();
log('· 익명 세션 준비 완료');

let created = false;
try {
  // 대기 방 만들기 (PATCH + updateMask 없이 = 새 문서)
  await patchRoom(token, room);
  created = true;
  log(`· 테스트 방 ${CODE} 생성`);

  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const student = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const studentErrors = [];
  student.on('pageerror', (e) => studentErrors.push(e.message));

  /* ── ① 학생 입장 ── */
  await student.goto(`${BASE}#/battle/j/${CODE}`, { waitUntil: 'load' });
  await student.waitForSelector('[data-testid="battle-name-input"]', { timeout: 25000 });
  await student.fill('[data-testid="battle-name-input"]', '김민서');
  await student.click('[data-testid="battle-join-button"]');
  await student.waitForSelector('[data-testid="battle-waiting"]', { timeout: 25000 });
  check('학생 이름만 넣고 입장', true);
  await sleep(800);
  let doc = await readRoom(token);
  check('방 문서에 학생 참가자 기록', (doc?.fields?.players?.arrayValue?.values?.length || 0) === 1);

  /* ── ② 선생님이 시작 → 학생이 보기 선택 ── */
  await patchRoom(token, { status: 'playing', started_ms: Date.now() }, ['status', 'started_ms']);
  await student.waitForSelector('[data-testid="battle-question"]', { timeout: 25000 });
  await sleep(1200);
  const qText = await student.locator('[data-testid="battle-question"]').innerText();
  check('학생 화면에 문제 표시', /“사랑”의 뜻은/.test(qText), qText.split('\n').slice(0, 2).join(' '));
  await student.click('[data-testid="battle-option-0"]'); // love = 정답
  await sleep(2000);

  /* ── ③ 방 문서에 실시간 풀이 상태가 남았는지 ── */
  doc = await readRoom(token);
  const fields = doc?.fields?.players?.arrayValue?.values?.[0]?.mapValue?.fields || {};
  const pick = fields.last_choice?.stringValue;
  const qIndex = fields.q_index?.integerValue ?? fields.q_index?.doubleValue;
  const lastCorrect = fields.last_correct?.booleanValue;
  const score = fields.score?.integerValue ?? fields.score?.doubleValue;
  check('방 문서 q_index 기록', String(qIndex) === '0', `q_index=${qIndex}`);
  check('방 문서 last_choice 기록', pick === 'love', `last_choice=${pick}`);
  check('방 문서 last_correct 기록', lastCorrect === true, `last_correct=${lastCorrect}`);
  check('방 문서 점수 반영', String(score) === '100', `score=${score}`);

  /* ── ④ 중계화면 미니 폰·큰 문제가 그 학생을 비추는지 ── */
  const stage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const stageErrors = [];
  stage.on('console', (m) => { if (m.type() === 'error') stageErrors.push(m.text()); });
  stage.on('pageerror', (e) => stageErrors.push(e.message));
  await stage.goto(`${BASE}#/battle/s/${CODE}`, { waitUntil: 'load' });
  await stage.waitForSelector('[data-testid="battle-stage-mini-phone-1"]', { timeout: 25000 });
  await sleep(2600);
  const phoneText = await stage.locator('[data-testid="battle-stage-mini-phone-1"]').innerText();
  check('중계화면 P1 미니 폰에 학생 이름·푼 문제', /김민서/.test(phoneText) && /“사랑”의 뜻은/.test(phoneText), phoneText.replace(/\s+/g, ' ').slice(0, 160));
  check('중계화면 P1 미니 폰에 고른 보기·정답 표시', /love/.test(phoneText) && /정답! \+100P/.test(phoneText), phoneText.replace(/\s+/g, ' ').slice(0, 160));
  const bigText = await stage.locator('[data-testid="battle-stage-question-card"]').innerText();
  check('중계화면 큰 문제 + 정답·해설', /“사랑”의 뜻은/.test(bigText) && /정답 ①/.test(bigText) && /love/.test(bigText), bigText.replace(/\s+/g, ' ').slice(0, 160));

  const file = path.join(OUT, `student-sync-${Date.now()}.png`);
  await stage.screenshot({ path: file });
  log(`  → ${file}`);

  check('학생 화면 페이지 에러 0건', studentErrors.length === 0, studentErrors.slice(0, 3).join(' | '));
  check('중계화면 콘솔 에러 0건', stageErrors.filter((e) => !/favicon|403/i.test(e)).length === 0, stageErrors.slice(0, 3).join(' | '));

  await browser.close();
} finally {
  if (created) {
    const del = await deleteRoom(token);
    log(`${del.ok ? '🧹' : '⚠️'} 테스트 방 ${CODE} ${del.ok ? '삭제 완료' : `삭제 확인 실패(${del.status})`}`);
    check('테스트 방 삭제 정리', del.ok);
  }
}

const failed = results.filter((r) => !r.ok);
log(`\n결과: ${results.length - failed.length}/${results.length} 통과`);
if (failed.length) {
  failed.forEach((f) => log(` - ${f.name} ${f.extra}`));
  process.exit(1);
}
log('✅ 전부 통과');
