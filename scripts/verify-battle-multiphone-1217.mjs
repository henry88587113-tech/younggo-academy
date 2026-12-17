// verify-battle-multiphone-1217.mjs — 플레이온 16:9 중계화면 "멀티 핸드폰 + 큰 문제 풀이" 실제 검증
//
//  성헌님 확정(2026-12-17 [#37828]) 시안(downloads/playon-stage-multiphone-mockup-16x9.png) 그대로인지
//  1280×720 · 1920×1080 두 화면에서 확인한다.
//
//  1) Firebase 익명 로그인 → Firestore REST 로 테스트 방 3개(대기·진행·종료)를 만든다.
//     진행 방 참가자에는 q_index · last_choice · last_correct 를 넣어 미니 폰의 실시간 보기/정답 표시를 확인한다.
//  2) 16:9 중계화면을 열어 ① 16:9 비율 ② 세로 넘침 0 ③ 미니 폰 4대 ④ 큰 문제+보기4칸+정답배지
//     ⑤ 순위표 클릭 → 5위 선수가 4번째 폰에 표시 ⑥ 종료 시상대 ⑦ 콘솔 에러 0건 을 확인하고 스크린샷을 찍는다.
//  3) 마지막에 테스트 방 문서를 **반드시 지운다**.
//
// 사용: node scripts/verify-battle-multiphone-1217.mjs [baseUrl] [outDir]
//   기본 baseUrl = http://127.0.0.1:4180/younggo-academy/
//   라이브: node scripts/verify-battle-multiphone-1217.mjs https://henry88587113-tech.github.io/younggo-academy/ captures-battle-multiphone-1217-live
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'http://127.0.0.1:4180/younggo-academy/';
const OUT = path.resolve(process.argv[3] || 'captures-battle-multiphone-1217');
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

async function roomStillExists(token, docId) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/${docId}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  return res.ok;
}

const QUESTIONS = [
  { id: 'gq1', q: '“Vowel ㅏ”에 해당하는 한국어는?', options: ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ'], answer: 'ㅏ', why: 'ㅏ — a' },
  { id: 'gq2', q: '다음 중 받침이 있는 글자는?', options: ['가', '나', '각', '다'], answer: '각', why: '각 — 받침 ㄱ' },
  { id: 'gq3', q: '“안녕하세요”의 뜻으로 알맞은 것은?', options: ['Good morning', 'Hello', 'Thank you', 'Goodbye'], answer: 'Hello', why: '안녕하세요 = Hello' },
  { id: 'gq4', q: '“학교”를 영어로 하면?', options: ['house', 'school', 'office', 'station'], answer: 'school', why: '학교 = school' },
  { id: 'gq5', q: '모음 “ㅗ”의 소리는?', options: ['o', 'a', 'u', 'i'], answer: 'o', why: 'ㅗ = o' },
  { id: 'gq6', q: '“물”의 받침은?', options: ['ㄹ', 'ㅁ', 'ㅂ', '없음'], answer: 'ㄹ', why: '물 — 받침 ㄹ' },
  { id: 'gq7', q: '“감사합니다”의 뜻은?', options: ['Sorry', 'Thank you', 'Hello', 'See you'], answer: 'Thank you', why: '감사합니다 = Thank you' },
  { id: 'gq8', q: '“사랑”의 뜻은?', options: ['love', 'hate', 'food', 'home'], answer: 'love', why: '사랑 = love (사랑)' },
  { id: 'gq9', q: '자음 “ㄱ”의 이름은?', options: ['기역', '니은', '디귿', '리을'], answer: '기역', why: 'ㄱ = 기역' },
  { id: 'gq10', q: '“친구”를 영어로 하면?', options: ['family', 'friend', 'teacher', 'student'], answer: 'friend', why: '친구 = friend' },
];

const now = Date.now();
const baseRoom = {
  track: 'korean',
  // 검증 브라우저의 원장 캐시(academy_id)와 맞춰야 중계화면이 '다른 학원 방'으로 막히지 않는다.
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
  {
    pid: 'p1', name: '김민서', score: 800, correct: 8, wrong: 0, index: 8, q_index: 7, last_choice: 'love', last_correct: true, finished_ms: null, left: false, joined_ms: now - 1000 * 300,
  },
  {
    pid: 'p2', name: 'Lina', score: 600, correct: 6, wrong: 0, index: 7, q_index: 6, last_choice: 'Thank you', last_correct: true, finished_ms: null, left: false, joined_ms: now - 1000 * 290,
  },
  {
    pid: 'p3', name: '박주은', score: 500, correct: 5, wrong: 0, index: 5, q_index: 4, last_choice: 'o', last_correct: true, finished_ms: null, left: false, joined_ms: now - 1000 * 280,
  },
  {
    pid: 'p4', name: 'Trang', score: 400, correct: 4, wrong: 1, index: 4, q_index: 3, last_choice: 'house', last_correct: false, finished_ms: null, left: false, joined_ms: now - 1000 * 260,
  },
  {
    pid: 'p5', name: 'Ahmad', score: 300, correct: 3, wrong: 0, index: 3, q_index: -1, last_choice: '', last_correct: null, finished_ms: null, left: false, joined_ms: now - 1000 * 240,
  },
  {
    pid: 'p6', name: 'Kenji', score: 200, correct: 2, wrong: 1, index: 2, q_index: -1, last_choice: '', last_correct: null, finished_ms: null, left: false, joined_ms: now - 1000 * 200,
  },
];

const ROOMS = {
  MPWAI1: {
    ...baseRoom,
    code: 'MPWAI1',
    status: 'waiting',
    started_ms: null,
    ended_ms: null,
    players: [],
  },
  MPMON1: {
    ...baseRoom,
    code: 'MPMON1',
    status: 'playing',
    started_ms: now - 1000 * 60 * 3 - 1000 * 27,
    ended_ms: null,
    players,
  },
  MPFIN1: {
    ...baseRoom,
    code: 'MPFIN1',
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

const token = (() => null)();
const LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
log(LOCAL
  ? '· 로컬 모드 — Firestore 대신 localStorage 에 검증용 방을 심습니다(익명 로그인이 로컬 출처에서 막혀 있음)'
  : '· 라이브 모드 — 실제 Firestore 에 검증용 방을 만들고 마지막에 지웁니다');

let authToken = null;
if (!LOCAL) {
  authToken = await anonToken();
  log('· 익명 세션 준비 완료');
}

const created = [];
try {
  if (!LOCAL) {
    for (const [docId, room] of Object.entries(ROOMS)) {
      await writeRoom(authToken, docId, room);
      created.push(docId);
      log(`· 테스트 방 ${docId} 생성`);
    }
  }

  for (const vp of [{ width: 1280, height: 720, tag: '1280x720' }, { width: 1920, height: 1080, tag: '1920x1080' }]) {
    // 화면 크기마다 브라우저를 새로 띄운다 — 작업 환경 메모리가 빡빡해 렌더러가 죽는 일을 막는다.
    const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    if (LOCAL) {
      // 로컬 데모 모드(localStorage 방) — 실제 Firestore 없이 화면만 그대로 검증한다.
      await page.addInitScript((rooms) => {
        try {
          localStorage.setItem('playon_class_battle_rooms_v1', JSON.stringify(rooms));
        } catch (e) { /* noop */ }
      }, ROOMS);
    }
    const errors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    /* ── 진행 중: 큰 문제 + 미니 폰 4대 + 순위표 ── */
    await page.goto(`${BASE}#/battle/s/MPMON1`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="battle-stage-question"]', { timeout: 25000 }).catch(() => {});
    await page.waitForSelector('[data-testid="battle-stage-mini-phone-1"]', { timeout: 25000 }).catch(() => {});
    await sleep(2500);

    const stageBox = await page.locator('[data-testid="battle-stage"]').boundingBox();
    check(`[${vp.tag}] 중계화면 16:9 비율`, stageBox ? Math.abs(stageBox.width / stageBox.height - 16 / 9) < 0.02 : false,
      stageBox ? `ratio=${(stageBox.width / stageBox.height).toFixed(3)}` : '무대 없음');

    // ② 세로 넘침 0 — 넘친 요소 + 무대 밖으로 나간 요소
    const overflow = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="battle-stage"]');
      const els = [...root.querySelectorAll('*')];
      const spill = els.filter((el) => {
        const cs = getComputedStyle(el);
        if (!(cs.overflowY === 'visible')) return false;
        return el.scrollHeight - el.clientHeight > 4;
      }).map((el) => el.className?.toString?.().slice(0, 60) || el.tagName);
      const rb = root.getBoundingClientRect();
      const outside = els.filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        return r.bottom > rb.bottom + 2 || r.top < rb.top - 2;
      }).map((el) => `${el.tagName}.${el.className?.toString?.().slice(0, 40)}`);
      return { spill, outside };
    });
    check(`[${vp.tag}] 세로 넘침 없음`, overflow.spill.length === 0, `넘친 요소 ${overflow.spill.length}개 ${overflow.spill.slice(0, 3).join(' | ')}`);
    check(`[${vp.tag}] 무대 밖으로 나간 요소 없음`, overflow.outside.length === 0, `${overflow.outside.length}개 ${overflow.outside.slice(0, 3).join(' | ')}`);

    // ③ 미니 폰 4대
    const phones = page.locator('[data-testid^="battle-stage-mini-phone-"]');
    const phoneCount = await phones.count();
    const filled = await page.locator('[data-testid="battle-stage-mini-phones"] .po-phone').count();
    check(`[${vp.tag}] 미니 핸드폰 4대`, filled === 4, `폰 ${filled}대 (testid 노드 ${phoneCount}개)`);
    const phonesText = await page.locator('[data-testid="battle-stage-mini-phones"]').innerText();
    check(`[${vp.tag}] 미니 폰 실시간 보기·정답 표시`,
      /P1/.test(phonesText) && /김민서/.test(phonesText) && /Q8\/10/.test(phonesText) && /정답! \+100P/.test(phonesText)
      && /오답/.test(phonesText) && /love/.test(phonesText),
      phonesText.replace(/\s+/g, ' ').slice(0, 240));

    // ④ 큰 문제 + 보기 4칸 + 정답 배지
    const bigText = await page.locator('[data-testid="battle-stage-question"]').innerText();
    check(`[${vp.tag}] 왼쪽 위 큰 문제(1위 학생이 푼 문제)`, /사랑/.test(bigText), bigText.replace(/\s+/g, ' '));
    const optionCount = await page.locator('[data-testid^="battle-stage-option-"]').count();
    check(`[${vp.tag}] 보기 4칸`, optionCount === 4, `${optionCount}칸`);
    const answerText = await page.locator('[data-testid="battle-stage-answer"]').innerText();
    check(`[${vp.tag}] 정답·해설 배지`, /정답 ①/.test(answerText) && /love/.test(answerText) && /사랑 = love/.test(answerText), answerText.replace(/\s+/g, ' '));

    // 큰 글씨(가독성) — 문제 글씨 20px 이상, 보기 14px 이상
    const fontSizes = await page.evaluate(() => {
      const q = document.querySelector('[data-testid="battle-stage-question"]');
      const o = document.querySelector('[data-testid="battle-stage-option-0"] span:last-child');
      const parse = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) : 0);
      return { q: parse(q), o: parse(o) };
    });
    check(`[${vp.tag}] 가독성(문제 ${fontSizes.q}px · 보기 ${fontSizes.o}px)`, fontSizes.q >= 20 && fontSizes.o >= 14, JSON.stringify(fontSizes));

    // ⑤ 오른쪽 순위표 + 클릭 → 5위 선수가 4번째 폰에
    const rows = await page.locator('[data-testid^="battle-stage-player-"]').count();
    check(`[${vp.tag}] 오른쪽 실시간 순위표`, rows >= 6, `${rows}줄`);
    await page.locator('[data-testid="battle-stage-player-5"]').click();
    await sleep(600);
    const afterClick = await page.locator('[data-testid="battle-stage-mini-phones"]').innerText();
    const headAfterClick = await page.locator('[data-testid="battle-stage-question-card"]').innerText();
    check(`[${vp.tag}] 순위표 클릭 → 4번째 폰이 5위 선수`, /P5/.test(afterClick) && /Ahmad/.test(afterClick) && /풀이 중/.test(afterClick), afterClick.replace(/\s+/g, ' ').slice(0, 240));
    check(`[${vp.tag}] 클릭한 선수의 문제가 왼쪽 위에`, /Ahmad/.test(headAfterClick) && /화면 보는 중/.test(headAfterClick));

    const file = path.join(OUT, `stage-multiphone-${vp.tag}-${Date.now()}.png`);
    await page.screenshot({ path: file });
    log(`  → ${file}`);

    /* ── 대기: QR + 빈 폰 자리 ── */
    await page.goto(`${BASE}#/battle/s/MPWAI1`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="battle-stage"]', { timeout: 25000 }).catch(() => {});
    await sleep(2200);
    const waitText = await page.locator('[data-testid="battle-stage"]').innerText();
    check(`[${vp.tag}] 대기 화면 QR·입장 링크`, /학생을 기다리는 중/.test(waitText) && /#\/battle\/j\/MPWAI1/.test(waitText));
    await page.screenshot({ path: path.join(OUT, `stage-waiting-${vp.tag}-${Date.now()}.png`) });

    /* ── 종료: CHAMPION + 시상대 ── */
    await page.goto(`${BASE}#/battle/s/MPFIN1`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="battle-stage-winner"]', { timeout: 25000 }).catch(() => {});
    await sleep(2600);
    const finText = await page.locator('[data-testid="battle-stage"]').innerText();
    check(`[${vp.tag}] 종료 화면 시상대`, /CHAMPION/.test(finText) && /1위 · GOLD/.test(finText) && /2위 · SILVER/.test(finText) && /3위 · BRONZE/.test(finText) && /김민서/.test(finText));
    const finOverflow = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="battle-stage"]');
      return [...root.querySelectorAll('*')].filter((el) => getComputedStyle(el).overflowY === 'visible' && el.scrollHeight - el.clientHeight > 4).length;
    });
    check(`[${vp.tag}] 종료 화면 넘침 없음`, finOverflow === 0, `${finOverflow}개`);
    await page.screenshot({ path: path.join(OUT, `stage-finished-${vp.tag}-${Date.now()}.png`) });

    const realErrors = errors.filter((e) => !/favicon|permission-denied|Missing or insufficient permissions|status of 403/i.test(e));
    check(`[${vp.tag}] 콘솔·페이지 에러 0건`, realErrors.length === 0, realErrors.slice(0, 4).join(' | '));

    // 우하단 플로팅 버튼 숨김(화면 공유 가리지 않기)
    const floatingHidden = await page.evaluate(() => {
      const a = document.querySelector('#ahw-root');
      const b = document.querySelector('#bmn-bug-btn');
      const hidden = (el) => !el || getComputedStyle(el).display === 'none';
      return hidden(a) && hidden(b);
    });
    check(`[${vp.tag}] 우하단 플로팅 버튼 숨김`, floatingHidden);

    await page.close();
    await browser.close();
  }
} finally {
  for (const docId of created) {
    const ok = await deleteRoom(authToken, docId);
    const gone = await roomStillExists(authToken, docId);
    log(`${ok && !gone ? '🧹' : '⚠️'} 테스트 방 ${docId} ${ok && !gone ? '삭제 완료' : '삭제 확인 실패'}`);
    check(`테스트 방 ${docId} 삭제 정리`, ok && !gone);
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
