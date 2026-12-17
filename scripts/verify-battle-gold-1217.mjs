// verify-battle-gold-1217.mjs — 수업 대결방 16:9 챔피언십 골드 중계화면 실제 브라우저 검증
//
// 1) Firebase 익명 로그인 → Firestore REST 로 테스트 방 3개(대기·진행·종료)를 만든다.
// 2) 로컬 gh-pages 시뮬레이션 서버에서 #/battle/s/:code 를 열어 16:9 스크린샷을 찍는다.
// 3) 콘솔 에러·페이지 에러를 모아 0건인지 확인하고, 마지막에 테스트 방 문서를 지운다.
//
// 사용: node scripts/verify-battle-gold-1217.mjs [baseUrl]
//   (기본 http://127.0.0.1:4180/younggo-academy/)
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'http://127.0.0.1:4180/younggo-academy/';
const OUT = path.resolve('captures-battle-gold-1217');
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'playon-academy';
const REFERER = 'https://henry88587113-tech.github.io/younggo-academy/';
const API_KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const COLLECTION = 'ClassBattleRoom';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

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

async function writeRoom(token, docId, room) {
  // PATCH = 있으면 덮어쓰기, 없으면 새로 만들기 (같은 코드로 다시 돌려도 안전)
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/${docId}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, referer: REFERER },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(room).map(([k, v]) => [k, val(v)])) }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`방 생성 실패(${res.status}): ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

async function deleteRoom(token, docId) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/${docId}`;
  const res = await fetch(url, { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  return res.ok;
}

const QUESTIONS = [
  { id: 'gq1', q: '“Vowel ㅏ”에 해당하는 한국어는?', options: ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ'], answer: 'ㅏ' },
  { id: 'gq2', q: '다음 중 받침이 있는 글자는?', options: ['가', '나', '각', '다'], answer: '각' },
  { id: 'gq3', q: '“안녕하세요”의 뜻으로 알맞은 것은?', options: ['Good morning', 'Hello', 'Thank you', 'Goodbye'], answer: 'Hello' },
  { id: 'gq4', q: '“학교”를 영어로 하면?', options: ['house', 'school', 'office', 'station'], answer: 'school' },
  { id: 'gq5', q: '모음 “ㅗ”의 소리는?', options: ['o', 'a', 'u', 'i'], answer: 'o' },
  { id: 'gq6', q: '“물”의 받침은?', options: ['ㄹ', 'ㅁ', 'ㅂ', '없음'], answer: 'ㄹ' },
  { id: 'gq7', q: '“감사합니다”의 뜻은?', options: ['Sorry', 'Thank you', 'Hello', 'See you'], answer: 'Thank you' },
  { id: 'gq8', q: '자음 “ㄱ”의 이름은?', options: ['기역', '니은', '디귿', '리을'], answer: '기역' },
  { id: 'gq9', q: '“친구”를 영어로 하면?', options: ['family', 'friend', 'teacher', 'student'], answer: 'friend' },
  { id: 'gq10', q: '“사랑”의 뜻은?', options: ['love', 'hate', 'food', 'home'], answer: 'love' },
];

const now = Date.now();
const baseRoom = {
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
  host_name: '선생님',
  score_per_answer: 100,
  created_ms: now - 1000 * 60 * 8,
};

const players = [
  { pid: 'p1', name: '김민서', score: 700, correct: 7, wrong: 0, index: 7, finished_ms: null, left: false, joined_ms: now - 1000 * 300 },
  { pid: 'p2', name: 'Lina', score: 600, correct: 6, wrong: 1, index: 9, finished_ms: null, left: false, joined_ms: now - 1000 * 290 },
  { pid: 'p3', name: '박주은', score: 500, correct: 5, wrong: 1, index: 6, finished_ms: null, left: false, joined_ms: now - 1000 * 280 },
  { pid: 'p4', name: 'Trang', score: 400, correct: 4, wrong: 2, index: 4, finished_ms: null, left: false, joined_ms: now - 1000 * 260 },
  { pid: 'p5', name: 'Ahmad', score: 300, correct: 3, wrong: 0, index: 3, finished_ms: null, left: false, joined_ms: now - 1000 * 240 },
  { pid: 'p6', name: 'Kenji', score: 200, correct: 2, wrong: 1, index: 2, finished_ms: null, left: false, joined_ms: now - 1000 * 200 },
];

const ROOMS = {
  GOLDWAIT: {
    ...baseRoom,
    code: 'GOLDWAIT',
    status: 'waiting',
    started_ms: null,
    ended_ms: null,
    players: [],
  },
  GOLDPLAY: {
    ...baseRoom,
    code: 'GOLDPLAY',
    status: 'playing',
    started_ms: now - 1000 * 60 * 3 - 1000 * 27,
    ended_ms: null,
    players,
  },
  GOLDFIN: {
    ...baseRoom,
    code: 'GOLDFIN',
    status: 'finished',
    started_ms: now - 1000 * 60 * 6,
    ended_ms: now - 1000 * 40,
    players: players.map((p, i) => ({ ...p, index: QUESTIONS.length, finished_ms: now - 1000 * (300 - i * 20) })),
  },
};

const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`);
}

const token = await anonToken();
log('· 익명 세션 준비 완료');

const created = [];
try {
  for (const [docId, room] of Object.entries(ROOMS)) {
    await writeRoom(token, docId, room);
    created.push(docId);
    log(`· 테스트 방 ${docId} 생성`);
  }

  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  const shots = [
    { code: 'GOLDWAIT', name: 'waiting', ready: '[data-testid="battle-stage"]' },
    { code: 'GOLDPLAY', name: 'playing', ready: '[data-testid="battle-stage-question"]' },
    { code: 'GOLDFIN', name: 'finished', ready: '[data-testid="battle-stage-winner"]' },
  ];

  for (const item of shots) {
    await page.goto(`${BASE}#/battle/s/${item.code}`, { waitUntil: 'load' });
    try {
      await page.waitForSelector(item.ready, { timeout: 20000 });
    } catch (e) {
      check(`중계화면 ${item.name} 화면 표시`, false, `${item.ready} 를 찾지 못했습니다`);
    }
    await sleep(2500);
    const file = path.join(OUT, `stage-${item.name}-${Date.now()}.png`);
    await page.screenshot({ path: file, fullPage: false });
    log(`  → ${file}`);
    const box = await page.locator('[data-testid="battle-stage"]').boundingBox();
    const ratio = box ? (box.width / box.height).toFixed(3) : '?';
    check(`중계화면 ${item.name} 16:9 비율`, box ? Math.abs(box.width / box.height - 16 / 9) < 0.02 : false, `ratio=${ratio}`);
    const overflow = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[data-testid="battle-stage"] *')];
      return els.filter((el) => el.scrollHeight - el.clientHeight > 4 && getComputedStyle(el).overflowY === 'visible').length;
    });
    check(`중계화면 ${item.name} 세로 넘침 없음`, overflow === 0, `넘친 요소 ${overflow}개`);
    const text = await page.locator('[data-testid="battle-stage"]').innerText();
    check(`중계화면 ${item.name} 골드 헤더(PLAYON CHAMPIONSHIP)`, /PLAYON CHAMPIONSHIP/.test(text));
    if (item.name === 'finished') {
      check('종료 화면 1·2·3위 시상대', /1위 · GOLD/.test(text) && /2위 · SILVER/.test(text) && /3위 · BRONZE/.test(text));
      check('종료 화면 우승자 이름', /김민서/.test(text));
    }
    if (item.name === 'playing') {
      check('진행 화면 문제 문장', /Vowel|받침|안녕하세요|학교|모음|물|감사|자음|친구|사랑/.test(text));
      check('진행 화면 실시간 리더보드', /리더보드/.test(text) && /김민서/.test(text) && /Lina/.test(text));
      check('진행 화면 미니 핸드폰 4대', /실시간 선수별 미니 핸드폰/.test(text) && /P1/.test(text));
    }
    if (item.name === 'waiting') {
      check('대기 화면 QR·입장 링크', /학생을 기다리는 중/.test(text) && /#\/battle\/j\/GOLDWAIT/.test(text));
    }
  }

  /* 방 코드 입구(#/battle) — 본사·원장 바로가기 */
  await page.goto(`${BASE}#/battle`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="battle-open-code"]', { timeout: 20000 }).catch(() => {});
  const openText = await page.evaluate(() => document.body.innerText);
  check('/battle 입구 화면', /수업 대결방 · 16:9 중계화면/.test(openText) && /방 코드 6자리/.test(openText));
  await page.fill('[data-testid="battle-open-code"]', 'GOLDPLAY');
  await page.click('[data-testid="battle-open-stage"]');
  await page.waitForSelector('[data-testid="battle-stage-question"]', { timeout: 20000 }).catch(() => {});
  check('/battle 코드로 중계화면 열기', /#\/battle\/s\/GOLDPLAY/.test(page.url()), page.url());
  await page.screenshot({ path: path.join(OUT, `battle-open-${Date.now()}.png`) });

  /* 데모 역할 배지 — 게스트 상태 하이라이트·패널 ESC 닫힘 */
  await page.goto(`${BASE}#/`, { waitUntil: 'load' });
  await sleep(3000);
  const badge = page.locator('button[title*="데모 역할"]').first();
  if (await badge.count()) {
    await badge.click();
    await sleep(600);
    const panelText = await page.evaluate(() => document.body.innerText);
    check('데모 배지 패널 열림', /DEMO ROLE/.test(panelText) && /현재:/.test(panelText));
    const hasGuestNote = /로그아웃\(게스트\) 상태/.test(panelText) || /역할 전환은 본사 관리자 접속 번호/.test(panelText);
    check('데모 배지 현재 상태 표시', hasGuestNote);
    await page.screenshot({ path: path.join(OUT, `demo-badge-${Date.now()}.png`) });
    await page.keyboard.press('Escape');
    await sleep(400);
    const afterEsc = await page.evaluate(() => document.body.innerText);
    check('데모 패널 ESC 로 닫힘', !/DEMO ROLE/.test(afterEsc));
  } else {
    check('데모 배지 찾기', false, '버튼을 찾지 못했습니다');
  }

  const realErrors = errors.filter((e) => !/favicon|permission-denied|Missing or insufficient permissions/i.test(e));
  check('콘솔·페이지 에러 0건', realErrors.length === 0, realErrors.slice(0, 5).join(' | '));

  await browser.close();
} finally {
  for (const docId of created) {
    const ok = await deleteRoom(token, docId);
    log(`${ok ? '🧹' : '⚠️'} 테스트 방 ${docId} ${ok ? '삭제' : '삭제 실패'}`);
  }
}

const failed = results.filter((r) => !r.ok);
log(`\n결과: ${results.length - failed.length}/${results.length} 통과`);
if (failed.length) {
  log('실패:');
  failed.forEach((f) => log(` - ${f.name} ${f.extra}`));
  process.exit(1);
}
log('✅ 전부 통과');
