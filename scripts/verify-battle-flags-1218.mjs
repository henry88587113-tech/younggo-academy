// verify-battle-flags-1218.mjs — 코리언클릭 대결방 국적 국기 + 원장 진도 실검증 (라이브)
//
//  성헌님 지시(2026-12-18)
//   ① 학생 입장(#/battle/j/:code)에서 국기를 고르고 들어가면 참가자에 flag 가 저장된다
//   ② 16:9 중계화면(#/battle/s/:code) 미니 핸드폰 · 순위표 · LIVE 티커 · CHAMPION 시상대에 국기가 이름 앞에 붙는다
//   ③ 본사 #/hq/korean 에 학생별 초보 1~5 · 중급 1~5 진도표가 있다
//   ④ 테스트 방은 반드시 지운다(잔여 0건)
//
//  방은 Firebase 익명 로그인 + Firestore REST 로 만든다(원장 계정 없이도 중계·입장을 실제 라이브에서 검증).
//  사용: node scripts/verify-battle-flags-1218.mjs [baseUrl] [outDir] [pin]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = path.resolve(process.argv[3] || 'captures-battle-flags-1218');
const PIN = process.argv[4] || process.env.HQ_PIN || '88587113';
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'playon-academy';
const API_KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const REFERER = 'https://henry88587113-tech.github.io/younggo-academy/';
const COLLECTION = 'ClassBattleRoom';
const ACADEMY = { id: 'c32b397cb351e7faa842dd64', code: 'koreanclick', name: '코리언클릭 국제교육원', accent: '#B4232A' };
const REST = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
}
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const ignoreConsole = (line) => IS_LOCAL && /identitytoolkit\.googleapis\.com/.test(line);
const watch = (page, bucket) => {
  page.on('console', (m) => { if (m.type() === 'error') bucket.push(`${m.text().slice(0, 160)} @ ${(m.location?.().url || '').slice(0, 120)}`); });
  page.on('pageerror', (e) => bucket.push(`pageerror ${String(e?.message || e).slice(0, 160)}`));
};

const val = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
};
const unval = (v) => {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if (v.arrayValue) return (v.arrayValue.values || []).map(unval);
  if (v.mapValue) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unval(x)]));
  return null;
};

async function anonToken() {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer: REFERER, origin: 'https://henry88587113-tech.github.io' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const body = await res.json();
  if (!body.idToken) throw new Error(`익명 로그인 실패: ${JSON.stringify(body).slice(0, 160)}`);
  return body.idToken;
}

async function restWrite(token, code, fields, { merge = false } = {}) {
  const mask = merge
    ? '?' + Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
    : '';
  const url = `${REST}/${COLLECTION}/${code}${mask}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, referer: REFERER },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, val(v)])) }),
  });
  if (!res.ok) throw new Error(`방 쓰기 실패(${res.status}): ${(await res.text()).slice(0, 200)}`);
}

async function restGet(token, code) {
  const res = await fetch(`${REST}/${COLLECTION}/${code}`, { headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  if (res.status === 404) return null;
  const body = await res.json();
  if (!res.ok) throw new Error(`방 읽기 실패(${res.status})`);
  return Object.fromEntries(Object.entries(body.fields || {}).map(([k, v]) => [k, unval(v)]));
}

async function restList(token) {
  const res = await fetch(`${REST}/${COLLECTION}?pageSize=300`, { headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  if (!res.ok) return null;
  const body = await res.json();
  return (body.documents || []).map((d) => ({
    id: d.name.split('/').pop(),
    ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, unval(v)])),
  }));
}

async function restDelete(token, code) {
  const res = await fetch(`${REST}/${COLLECTION}/${code}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  return res.ok || res.status === 404;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode() {
  let out = '';
  for (let i = 0; i < 6; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

function questions() {
  return [
    { id: 'q1', q: '‘먹다’ 의 현재형(존댓말)은?', options: ['먹어요', '먹었어요', '먹을 거예요', '먹다요'], answer: '먹어요', why: '받침 있는 동사는 -어요.' },
    { id: 'q2', q: '‘가다’ 의 과거형은?', options: ['갔어요', '가요', '갈 거예요', '가았어요'], answer: '갔어요', why: 'ㅏ 뒤에는 -았어요.' },
    { id: 'q3', q: '바른 문장 순서는?', options: ['저는 밥을 먹어요', '저는 먹어요 밥을', '밥을 먹어요 저는', '먹어요 저는 밥을'], answer: '저는 밥을 먹어요', why: '주어 + 목적어 + 동사.' },
    { id: 'q4', q: '‘읽다’ 의 미래형은?', options: ['읽을 거예요', '읽어요', '읽었어요', '읽을 거어요'], answer: '읽을 거예요', why: '받침이 있으면 -을 거예요.' },
    { id: 'q5', q: '‘보다’ 의 현재형은?', options: ['봐요', '보아요요', '봤어요', '볼 거예요'], answer: '봐요', why: 'ㅗ 뒤에는 -아요 → 봐요.' },
  ];
}

async function main() {
  const token = await anonToken();
  const code = makeCode();
  const qs = questions();
  const now = Date.now();
  const room = {
    code,
    track: 'korean',
    academy_id: ACADEMY.id,
    academy_code: ACADEMY.code,
    academy_name: ACADEMY.name,
    accent: ACADEMY.accent,
    unit_id: 'b3',
    unit_title: '초보 3 · 필수 동사 24',
    level: 'beginner',
    question_count: qs.length,
    questions: qs,
    status: 'waiting',
    host_pid: 'qa-host',
    host_name: `${ACADEMY.name} 선생님`,
    score_per_answer: 100,
    created_ms: now,
    started_ms: null,
    ended_ms: null,
    players: [],
  };
  await restWrite(token, code, room);
  console.log(`테스트 방 ${code} 생성`);

  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  try {
    /* ───────────── ① 본사 PIN 로그인 → 웹진 10단계 진도표 ───────────── */
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await deskCtx.addInitScript(() => { try { localStorage.setItem('koreanclick.lang', 'ko'); } catch (e) { /* */ } });
    const desk = await deskCtx.newPage();
    const deskBucket = [];
    watch(desk, deskBucket);
    await desk.goto(`${BASE}#/login`, { waitUntil: 'domcontentloaded' });
    await desk.waitForSelector('#hq-pin', { timeout: 40000 });
    await desk.fill('#hq-pin', PIN);
    await desk.locator('button:has-text("본사 관리자 접속")').first().click();
    await desk.waitForURL(/#\/hq\//, { timeout: 40000 }).catch(() => {});
    check('본사 PIN 로그인', /#\/hq\//.test(desk.url()), desk.url());

    await desk.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
    await desk.waitForSelector('[data-testid="hq-korean-webzine-steps"]', { timeout: 40000 });
    const hqPanel = await desk.locator('[data-testid="hq-korean-webzine-steps"]').innerText();
    check('본사: 웹진 10단계 진도표 표시', hqPanel.includes('카드형 웹진 10단계 진도'));
    check('본사: 초급반 · 중급반 칸 표시', hqPanel.includes('초급반') && hqPanel.includes('중급반'));
    const chipCount = await desk.locator('[data-testid^="hq-korean-webzine-steps-chip-"]').count();
    check('본사: 단계 칸(초보1~중급5) 렌더', chipCount % 10 === 0, `${chipCount}칸 (학생수×10)`);
    await desk.screenshot({ path: path.join(OUT, 'hq-korean-webzine-steps.png'), fullPage: false });

    /* 공식 브랜딩 + 40명 1년 실증 성과 리포트 */
    check('본사: 공식 브랜딩 배지', await desk.locator('[data-testid="korean-brand-badge"]').count() >= 1);
    await desk.waitForSelector('[data-testid="hq-korean-proof"]', { timeout: 30000 });
    const proof = await desk.locator('[data-testid="hq-korean-proof"]').innerText();
    check('본사: [1년 실증 성과 리포트] 섹션', proof.includes('1년 실증 성과 리포트'));
    check('리포트: 정원 40명 기준', /정원 40명 기준/.test(proof), proof.split('\n').slice(0, 3).join(' / '));
    check('리포트: 주 3회 · 아바타 5분 달성률', proof.includes('주 3회 학습 달성') && proof.includes('아바타 5분'));
    check('리포트: 입학 진단 → 게임 점수 상승폭', proof.includes('입학 진단') && /[+-]?\d+점/.test(proof));
    const proofSteps = await desk.locator('[data-testid^="hq-korean-proof-step-"]').count();
    check('리포트: 초보 1~5 · 중급 1~5 단계별 분포', proofSteps === 10, `${proofSteps}단계`);
    check('리포트: 인쇄/PDF · 요약 복사 버튼', await desk.locator('[data-testid="hq-korean-proof-print"]').count() === 1 && await desk.locator('[data-testid="hq-korean-proof-copy"]').count() === 1);
    await desk.screenshot({ path: path.join(OUT, 'hq-korean-proof-report.png'), fullPage: false });

    /* ───────────── ② 두 학생이 서로 다른 국기로 입장 ───────────── */
    const students = [];
    for (const spec of [
      { name: '김민서', code: 'KR', emoji: '🇰🇷' },
      { name: 'Trang', code: 'VN', emoji: '🇻🇳' },
    ]) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
      await ctx.addInitScript(() => { try { localStorage.setItem('koreanclick.lang', 'ko'); } catch (e) { /* */ } });
      const page = await ctx.newPage();
      const bucket = [];
      watch(page, bucket);
      await page.goto(`${BASE}#/battle/j/${code}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="battle-name-input"]', { timeout: 40000 });
      await page.locator('[data-testid="battle-flag-picker"]').waitFor({ timeout: 20000 });
      const flagBtn = page.locator(`[data-testid="battle-flag-${spec.code}"]`);
      if (!(await flagBtn.count())) {
        await page.locator('button:has-text("다른 나라")').first().click();
        await page.waitForTimeout(300);
      }
      await flagBtn.first().click();
      const selected = await page.locator('[data-testid="battle-flag-selected"]').innerText();
      check(`학생 ${spec.name}: 국기 ${spec.emoji} 선택`, selected.includes(spec.emoji), selected.trim());
      await page.fill('[data-testid="battle-name-input"]', spec.name);
      await page.screenshot({ path: path.join(OUT, `student-390-flag-picker-${spec.code}.png`), fullPage: false });
      await page.locator('[data-testid="battle-join-button"]').click();
      await page.waitForSelector('[data-testid="battle-waiting"]', { timeout: 30000 });
      const waitText = await page.locator('[data-testid="battle-waiting"]').innerText();
      check(`대기실: ${spec.name} 국기 표시`, waitText.includes(spec.emoji), waitText.split('\n').slice(0, 3).join(' / '));
      students.push({ ...spec, ctx, page, bucket });
    }

    const savedRoom = await restGet(token, code);
    const savedFlags = (savedRoom?.players || []).map((p) => `${p.name}:${p.flag || '(없음)'}`);
    check('Firestore: 참가자 flag 저장', (savedRoom?.players || []).every((p) => p.flag), savedFlags.join(' · '));

    /* ───────────── ③ 16:9 중계화면 — 국기 ───────────── */
    const stage = await deskCtx.newPage();
    const stageBucket = [];
    watch(stage, stageBucket);
    await stage.setViewportSize({ width: 1280, height: 720 });
    await stage.goto(`${BASE}#/battle/s/${code}`, { waitUntil: 'domcontentloaded' });
    await stage.waitForSelector('[data-testid="battle-stage-mini-phone-1"]', { timeout: 40000 });
    const lobbyText = await stage.evaluate(() => document.body.innerText);
    check('중계화면: 대기 중 국기 표시', lobbyText.includes('🇰🇷') && lobbyText.includes('🇻🇳'));

    await restWrite(token, code, { status: 'playing', started_ms: Date.now() }, { merge: true });
    await stage.waitForTimeout(3000);

    for (const s of students) {
      await s.page.bringToFront();
      await s.page.waitForSelector('[data-testid="battle-question"]', { timeout: 30000 });
      await s.page.locator('[data-testid="battle-option-0"]').click();
      await s.page.waitForTimeout(900);
    }
    await stage.bringToFront();
    await stage.waitForTimeout(3000);

    const phone1 = await stage.locator('[data-testid="battle-stage-mini-phone-1"]').innerText();
    const phone2 = await stage.locator('[data-testid="battle-stage-mini-phone-2"]').innerText();
    check('중계화면: 미니 핸드폰 이름 앞 국기', /🇰🇷|🇻🇳/.test(phone1) && /🇰🇷|🇻🇳/.test(phone2), `${phone1.split('\n').slice(0, 2).join(' ')} | ${phone2.split('\n').slice(0, 2).join(' ')}`);
    const lbFlags = await stage.locator('[data-testid^="battle-stage-flag-"]').allInnerTexts();
    check('중계화면: 순위표 국기', lbFlags.length >= 2 && lbFlags.every((x) => /🇰🇷|🇻🇳/.test(x)), lbFlags.join(' '));
    const ticker = await stage.locator('.po-ticker-track').first().innerText();
    check('중계화면: LIVE 티커에 국기', ticker.includes('🇰🇷') || ticker.includes('🇻🇳'), ticker.slice(0, 90));
    const geo = await stage.evaluate(() => {
      const el = document.querySelector('.po-stage') || document.querySelector('[data-testid="battle-stage"]') || document.body.firstElementChild;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.width / r.height).toFixed(3), scroll: document.documentElement.scrollHeight - window.innerHeight };
    });
    check('중계화면: 16:9 · 세로 넘침 0', Math.abs(geo.ratio - 1.777) < 0.02 && geo.scroll <= 1, JSON.stringify(geo));
    await stage.screenshot({ path: path.join(OUT, 'stage-1280-flags-playing.png'), fullPage: false });

    await restWrite(token, code, { status: 'finished', ended_ms: Date.now() }, { merge: true });
    await stage.waitForTimeout(3500);
    const champion = await stage.locator('[data-testid="battle-stage-champion"]').innerText().catch(() => '');
    check('중계화면: CHAMPION 이름 앞 국기', /🇰🇷|🇻🇳/.test(champion), champion.trim());
    const podiumText = await stage.locator('[data-testid="battle-stage-winner"]').innerText();
    check('중계화면: 시상대 국기', (podiumText.match(/🇰🇷|🇻🇳/g) || []).length >= 2, podiumText.split('\n').slice(0, 6).join(' / '));
    await stage.screenshot({ path: path.join(OUT, 'stage-1280-flags-champion.png'), fullPage: false });

    /* ───────────── ④ 방 정리 ───────────── */
    await restDelete(token, code);
    const after = await restGet(token, code);
    check('테스트 방 삭제', after === null, code);
    await stage.reload({ waitUntil: 'domcontentloaded' });
    await stage.waitForFunction(() => /찾을 수 없습니다|not found|만료/i.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
    await stage.waitForTimeout(800);
    const goneText = await stage.evaluate(() => document.body.innerText);
    check('중계화면: 방이 사라짐', /찾을 수 없습니다|not found|만료/i.test(goneText), goneText.slice(0, 50).replace(/\n+/g, ' '));
    const rooms = await restList(token);
    if (rooms) {
      const leftovers = rooms.filter((r) => r.code === code || (r.created_ms && r.created_ms >= now) || (r.academy_code === ACADEMY.code && !r.players?.length));
      check('테스트 방 잔여 0건', leftovers.length === 0, `전체 ${rooms.length}건 · 잔여 ${leftovers.map((r) => r.code).join(',')}`);
    } else {
      check('테스트 방 잔여 0건', false, '목록을 읽지 못해 확인 불가');
    }

    const deskErrors = deskBucket.filter((l) => !ignoreConsole(l));
    const stageErrors = stageBucket.filter((l) => !ignoreConsole(l));
    const studentErrors = students.flatMap((s) => s.bucket.filter((l) => !ignoreConsole(l)));
    check('본사 화면: 콘솔 에러 0건', deskErrors.length === 0, deskErrors.slice(0, 3).join(' | '));
    check('중계화면: 콘솔 에러 0건', stageErrors.length === 0, stageErrors.slice(0, 3).join(' | '));
    check('학생 화면: 콘솔 에러 0건', studentErrors.length === 0, studentErrors.slice(0, 3).join(' | '));
  } finally {
    await restDelete(token, code).catch(() => {});
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ total: results.length, failed: failed.length, code, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} PASS · room ${code}`);
  if (failed.length) {
    console.log('FAILED:');
    failed.forEach((f) => console.log(` - ${f.name} ${f.detail}`));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('VERIFY ERROR', e);
  process.exit(2);
});
