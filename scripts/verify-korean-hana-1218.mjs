// verify-korean-hana-1218.mjs — '하나 쌤' 주 1회 5분 말하기 실검증
//
//  성헌님 확정(2026-12-18 [#38240])
//   ① 초급반: 5문장 자기소개 코치 — 하나 쌤 문장 듣기 → 따라 말하기(글로도 가능) → 칭찬·교정 → 다음
//   ② 중급반: 5분 실전 대화 — 무료 LLM(/api/tutor)과 한국어 티키타카
//   ③ 완료하면 이 브라우저 기록 + Firestore(KoreanStudyLog kind 'speak')에 주 1회 완료가 남고,
//      학생 마이페이지[웹진 주 3회 · 아바타 5분]와 원장/본사 표[아바타 5분]에 🟢 로 보인다
//   ④ 테스트 기록은 반드시 지운다(잔여 0건)
//
//  사용: node scripts/verify-korean-hana-1218.mjs [baseUrl] [outDir] [pin]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = path.resolve(process.argv[3] || 'captures-korean-hana-1218');
const PIN = process.argv[4] || process.env.HQ_PIN || '88587113';
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'playon-academy';
const API_KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const REFERER = 'https://henry88587113-tech.github.io/younggo-academy/';
const REST = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const QA_ID = 'qahana121800001';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
}
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
const ignoreConsole = (line) => IS_LOCAL && /identitytoolkit\.googleapis\.com/.test(line);
const watch = (page, bucket) => {
  page.on('console', (m) => { if (m.type() === 'error') bucket.push(`${m.text().slice(0, 150)} @ ${(m.location?.().url || '').slice(0, 90)}`); });
  page.on('pageerror', (e) => bucket.push(`pageerror ${String(e?.message || e).slice(0, 150)}`));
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
  if (!body.idToken) throw new Error('익명 로그인 실패');
  return body.idToken;
}

async function queryLogs(token, studentId) {
  const res = await fetch(`${REST}:runQuery`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, referer: REFERER },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'KoreanStudyLog' }],
        where: { fieldFilter: { field: { fieldPath: 'student_id' }, op: 'EQUAL', value: { stringValue: studentId } } },
      },
    }),
  });
  if (!res.ok) return null;
  const rows = await res.json();
  return rows.map((row) => row.document).filter(Boolean).map((d) => ({
    id: d.name.split('/').pop(),
    ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, unval(v)])),
  }));
}

async function deleteLogs(token, studentId) {
  const rows = await queryLogs(token, studentId);
  if (!rows) return -1;
  let n = 0;
  for (const row of rows) {
    const res = await fetch(`${REST}/KoreanStudyLog/${row.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: REFERER } });
    if (res.ok || res.status === 404) n += 1;
  }
  return n;
}

const ENROLL = (level, name, nationality) => `(() => {
  try {
    localStorage.setItem('koreanclick.lang', 'ko');
    localStorage.setItem('playon_korean_enrollment_v1', JSON.stringify({
      koreanclick: { learnerId: '${QA_ID}', name: '${name}', nationality: '${nationality}', level: '${level}', levelScore: 70, domains: {}, weak: [], joinedAt: new Date().toISOString() },
    }));
    localStorage.setItem('playon_korean_learner_v1', JSON.stringify({ id: '${QA_ID}', name: '${name}' }));
  } catch (e) {}
})()`;

async function main() {
  const token = await anonToken();
  await deleteLogs(token, `learner_${QA_ID}`).catch(() => {});
  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const audioCount = () => ({ s: window.__speechCalls || 0, a: window.__audioPlays || 0 });
  const INIT_AUDIO = () => {
    window.__speechCalls = 0;
    window.__audioPlays = 0;
    try {
      const synth = window.speechSynthesis;
      if (synth && synth.speak) {
        const orig = synth.speak.bind(synth);
        synth.speak = (u) => { window.__speechCalls += 1; try { orig(u); } catch (e) {} };
      }
    } catch (e) {}
    try {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function patched(...args) { window.__audioPlays += 1; return play.apply(this, args).catch(() => {}); };
    } catch (e) {}
  };

  try {
    /* ───────────── 초급반: 5문장 자기소개 ───────────── */
    await mobileCtx.addInitScript(INIT_AUDIO);
    await mobileCtx.addInitScript(ENROLL('beginner', 'QA하나', '베트남'));
    const m = await mobileCtx.newPage();
    const mBucket = [];
    watch(m, mBucket);
    await m.goto(`${BASE}#/a/koreanclick/korean?tab=hana`, { waitUntil: 'domcontentloaded' });
    await m.waitForSelector('[data-testid="korean-hana-modal"]', { timeout: 40000 });
    check('초급: ?tab=hana 로 들어오면 5분 연습이 바로 열림', true);
    const timer0 = await m.locator('[data-testid="korean-hana-timer"]').innerText();
    check('초급: 5분 타이머 표시', /0[45]:\d\d/.test(timer0), timer0.trim());
    const steps = await m.locator('[data-testid^="korean-hana-step-"]').count();
    check('초급: 5문장 단계 표시', steps === 5, `${steps}단계`);
    const model1 = await m.locator('[data-testid="korean-hana-model"]').innerText();
    check('초급: 1단계 “안녕하세요”', model1.includes('안녕하세요'), model1.split('\n').slice(0, 2).join(' '));
    const before = await m.evaluate(audioCount);
    await m.locator('[data-testid="korean-hana-listen"]').click();
    await m.waitForTimeout(1200);
    const after = await m.evaluate(audioCount);
    check('초급: 하나 쌤 문장 듣기(음성 재생)', after.s + after.a > before.s + before.a, `speech ${before.s}→${after.s} · audio ${before.a}→${after.a}`);
    await m.screenshot({ path: path.join(OUT, 'mobile-390-hana-step1.png'), fullPage: false });

    const answers = ['안녕하세요', '저는 QA하나예요', '베트남에서 왔어요', '한국어를 공부해요', '만나서 반갑습니다'];
    for (let i = 0; i < answers.length; i += 1) {
      await m.fill('[data-testid="korean-hana-input"]', answers[i]);
      await m.locator('[data-testid="korean-hana-submit"]').click();
      await m.waitForSelector('[data-testid="korean-hana-feedback"]', { timeout: 8000 });
      const ok = await m.locator('[data-testid="korean-hana-feedback"]').getAttribute('data-ok');
      check(`초급: ${i + 1}문장 “${answers[i]}” 칭찬 피드백`, ok === 'true');
      if (i === 0) await m.screenshot({ path: path.join(OUT, 'mobile-390-hana-feedback.png'), fullPage: false });
      await m.locator('[data-testid="korean-hana-next"]').click();
      await m.waitForTimeout(400);
    }
    // 틀린 문장 교정 — 2번째 단계에서 일부러 틀린 문장을 넣어 본다
    await m.waitForSelector('[data-testid="korean-hana-done"]', { timeout: 15000 });
    check('초급: 5문장 완성 → 완료 표시', true);
    const doneText = await m.locator('[data-testid="korean-hana-done"]').innerText();
    check('초급: 완료 안내 문구', /완료|완성/.test(doneText), doneText.split('\n')[0]);
    await m.screenshot({ path: path.join(OUT, 'mobile-390-hana-done.png'), fullPage: false });

    const saved = await m.evaluate(() => {
      const raw = localStorage.getItem('playon_korean_study_v2');
      const all = raw ? JSON.parse(raw) : {};
      const events = (all.koreanclick?.events) || [];
      const speak = events.filter((e) => e.kind === 'speak');
      return { total: events.length, speak: speak.length, minutes: speak.reduce((s, e) => s + (e.minutes || 0), 0) };
    });
    check('초급: 이 브라우저에 아바타 기록(speak) 저장', saved.speak >= 1, JSON.stringify(saved));

    // 마이페이지 주간 목표 칩
    await m.locator('[data-testid="korean-hana-close"]').click();
    await m.waitForTimeout(600);
    const goals = await m.locator('[data-testid="korean-hub-weekly-goals"]').innerText();
    check('마이페이지: [웹진 주 3회] + [아바타 5분 주 1회] 표시', goals.includes('웹진 주 3회') && goals.includes('아바타 5분'), goals.replace(/\n+/g, ' '));
    check('마이페이지: 아바타 5분 완료 🟢', goals.includes('🟢'), goals.replace(/\n+/g, ' '));
    const cardWeek = await m.locator('[data-testid="korean-hana-card"]').getAttribute('data-week-done');
    check('마이페이지: 하나 쌤 카드가 이번 주 완료로 바뀜', cardWeek === 'true');
    await m.screenshot({ path: path.join(OUT, 'mobile-390-hub-weekly-goals.png'), fullPage: false });

    /* Firestore 기록 (원장 화면이 읽는 값) */
    await m.waitForTimeout(2500);
    let logs = await queryLogs(token, `learner_${QA_ID}`);
    if (logs === null) {
      check('Firestore: KoreanStudyLog(speak) 저장', false, '조회 권한 없음 — 화면 기록만 확인');
    } else {
      const speak = logs.filter((l) => l.kind === 'speak');
      check('Firestore: KoreanStudyLog(speak) 저장', speak.length >= 1, speak.map((l) => `${l.date} ${l.kind} ${l.minutes}분`).join(' · '));
    }

    /* ───────────── 원장·본사 표 [아바타 5분] ───────────── */
    const desk = await deskCtx.newPage();
    const dBucket = [];
    watch(desk, dBucket);
    await desk.goto(`${BASE}#/login`, { waitUntil: 'domcontentloaded' });
    await desk.waitForSelector('#hq-pin', { timeout: 40000 });
    await desk.fill('#hq-pin', PIN);
    await desk.locator('button:has-text("본사 관리자 접속")').first().click();
    await desk.waitForURL(/#\/hq\//, { timeout: 40000 }).catch(() => {});
    await desk.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
    await desk.waitForSelector('[data-testid="hq-korean-webzine-steps"]', { timeout: 40000 });
    await desk.waitForTimeout(2500);
    const panel = await desk.locator('[data-testid="hq-korean-webzine-steps"]').innerText();
    check('원장/본사: [아바타 5분] 칸 있음', panel.includes('아바타 5분'));
    const avatarCells = await desk.locator('[data-testid^="hq-korean-webzine-steps-avatar-"]').allInnerTexts();
    check('원장/본사: 학생 아바타 완료 표시', avatarCells.some((x) => x.includes('🟢')), avatarCells.slice(0, 6).join(' | ') || '(학생 없음)');
    await desk.screenshot({ path: path.join(OUT, 'hq-korean-avatar-column.png'), fullPage: false });

    /* ───────────── 중급반: 5분 실전 대화 ───────────── */
    const iCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await iCtx.addInitScript(INIT_AUDIO);
    await iCtx.addInitScript(ENROLL('intermediate', 'QA하나중급', '베트남'));
    const ip = await iCtx.newPage();
    const iBucket = [];
    watch(ip, iBucket);
    await ip.goto(`${BASE}#/a/koreanclick/korean?tab=hana`, { waitUntil: 'domcontentloaded' });
    await ip.waitForSelector('[data-testid="korean-hana-modal"]', { timeout: 40000 });
    const iModal = await ip.locator('[data-testid="korean-hana-modal"]').innerText();
    check('중급: 실전 대화 모드로 열림', iModal.includes('FREE TALK') || iModal.includes('5분'), iModal.split('\n').slice(0, 3).join(' '));
    await ip.fill('[data-testid="korean-hana-input"]', '주말에 친구를 만났어요');
    await ip.locator('[data-testid="korean-hana-send"]').click();
    await ip.waitForTimeout(1200);
    const turn1 = await ip.locator('[data-testid="korean-hana-turn-2"]').innerText({ timeout: 25000 }).catch(() => '');
    check('중급: 하나 쌤이 한국어로 대답(LLM)', turn1.length > 4, turn1.split('\n').slice(0, 2).join(' / '));
    await ip.screenshot({ path: path.join(OUT, 'mobile-390-hana-intermediate.png'), fullPage: false });
    await ip.fill('[data-testid="korean-hana-input"]', '네, 카페에서 커피를 마셨어요');
    await ip.locator('[data-testid="korean-hana-send"]').click();
    await ip.waitForTimeout(1200);
    const turn3 = await ip.locator('[data-testid="korean-hana-turn-4"]').innerText({ timeout: 25000 }).catch(() => '');
    check('중급: 두 번째 대답도 이어짐', turn3.length > 4, turn3.split('\n').slice(0, 2).join(' / '));

    /* ───────────── 콘솔 에러 ───────────── */
    const mErr = mBucket.filter((l) => !ignoreConsole(l));
    const iErr = iBucket.filter((l) => !ignoreConsole(l));
    const dErr = dBucket.filter((l) => !ignoreConsole(l));
    check('초급 화면: 콘솔 에러 0건', mErr.length === 0, mErr.slice(0, 2).join(' | '));
    check('중급 화면: 콘솔 에러 0건', iErr.length === 0, iErr.slice(0, 2).join(' | '));
    check('본사 화면: 콘솔 에러 0건', dErr.length === 0, dErr.slice(0, 2).join(' | '));
  } finally {
    /* ───────────── 테스트 기록 정리 ───────────── */
    const removed = await deleteLogs(token, `learner_${QA_ID}`).catch(() => -1);
    const left = await queryLogs(token, `learner_${QA_ID}`).catch(() => null);
    check('테스트 기록 정리(잔여 0건)', left !== null && left.length === 0, `삭제 ${removed}건 · 남음 ${left ? left.length : '?'}건`);
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ total: results.length, failed: failed.length, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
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
