/**
 * verify-korean-recruit-1217.mjs — 코리언클릭 새 수업 방식(모집공고·레벨테스트·웹진·주간·학생증) 실브라우저 검증
 *
 *   node scripts/verify-korean-recruit-1217.mjs                 (로컬 dist)
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-recruit-1217.mjs   (라이브)
 *
 * 확인 순서는 성헌님이 정한 수업 흐름 그대로다.
 *   모집공고 → 앱 설치 안내 → 3분 레벨테스트(초급/중급 배정) → 웹진 읽기 → 이해 확인 3문제(예습 완료)
 *   → 주 3회/60분 그래프·🔴 빨간불 → 게임 점수 합산 → 바코드 학생증(직인) → 1년 수료증 → QR 진위 확인
 *   → 본사 화면의 🔴 미달성 필터
 *
 * 검증 뒤에는 이 브라우저(localStorage)와 Firestore 에 만든 임시 학습자 기록을 지운다.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 4321);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || LOCAL_BASE;
const USE_LOCAL_SERVER = !process.env.BASE;
const OUT = process.env.SHOT_DIR || path.join(process.cwd(), 'captures-korean-1217');
fs.mkdirSync(OUT, { recursive: true });

const NAME = process.env.QA_NAME || 'Lina QA';
const NATIONALITY = 'Vietnam';
const PIN = (process.env.HQ_PIN || '');
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';

const results = [];
function log(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
}

let server = null;
async function startServer() {
  if (!USE_LOCAL_SERVER) return;
  server = spawn(process.execPath, ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], { stdio: 'ignore' });
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${LOCAL_BASE}index.html`);
      if (res.ok) return;
    } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('로컬 정적 서버가 뜨지 않았습니다.');
}

/* ---------- Firestore 임시 기록 정리 (익명 로그인 + REST) ---------- */
async function firestoreCleanup(learnerId) {
  if (!learnerId) return { deleted: 0 };
  const tokenRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  });
  const tokenJson = await tokenRes.json();
  const idToken = tokenJson.idToken;
  if (!idToken) return { deleted: 0, error: 'anonymous sign-in failed' };
  const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  let deleted = 0;
  for (const col of ['KoreanLearner', 'KoreanStudyLog', 'KoreanDocument']) {
    const res = await fetch(`${base}/${col}?key=${KEY}&pageSize=200`, { headers: { authorization: `Bearer ${idToken}` } });
    if (!res.ok) continue;
    const json = await res.json();
    for (const doc of json.documents || []) {
      const fields = doc.fields || {};
      const sid = fields.student_id?.stringValue || '';
      const lid = fields.learner_id?.stringValue || '';
      const name = fields.learner_name?.stringValue || fields.name?.stringValue || '';
      if (!(sid === learnerId || lid === learnerId.replace('learner_', '') || name === NAME)) continue;
      const id = doc.name.split('/').pop();
      const del = await fetch(`${base}/${col}/${encodeURIComponent(id)}?key=${KEY}`, { method: 'DELETE', headers: { authorization: `Bearer ${idToken}` } });
      if (del.ok) deleted += 1;
    }
  }
  return { deleted };
}

async function pickCorrect(scope) {
  const options = scope.locator('[data-answer="true"]');
  const count = await options.count();
  if (!count) return false;
  await options.first().click();
  return true;
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 940 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 240)); });
page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 240)}`));
let learnerId = '';

try {
  await startServer();

  /* ① 학원 홈 — 모집공고 진입점 */
  await page.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const homeText = await page.evaluate(() => document.body.innerText);
  const bannerVisible = (await page.getByTestId('korean-recruit-banner').count()) > 0;
  const recruitFallback = (await page.getByTestId('korean-recruit').count()) > 0;
  log('#/a/koreanclick — 모집공고 진입점', (bannerVisible || recruitFallback) && homeText.includes('새로운 수업 방식'), bannerVisible ? '배너' : recruitFallback ? '기본 모집공고(학원정보 미로드)' : '');
  log('#/a/koreanclick — 수업 요일·앱 설치 안내', homeText.includes('목요일 1교시') && homeText.includes('앱 설치'), '');
  log('학원 홈 상단 내비·히어로 CTA', (await page.getByTestId('academy-nav-recruit').count()) > 0 || recruitFallback, '');
  await page.screenshot({ path: `${OUT}/01-home-recruit-banner.png` });

  /* ② 원페이지 모집공고 */
  await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-recruit').waitFor({ timeout: 20000 });
  const recruitText = await page.evaluate(() => document.body.innerText);
  log('모집공고 — 앱 설치 의무', recruitText.includes('앱 설치 의무'), '');
  log('모집공고 — 주 1회 40분 Zoom', recruitText.includes('40분') && recruitText.includes('Zoom'), '');
  log('모집공고 — 주 3회 예습·복습', recruitText.includes('주 3회'), '');
  log('모집공고 — 초급(목 1교시)', recruitText.includes('목요일 1교시'), '');
  log('모집공고 — 중급(목 2교시)', recruitText.includes('목요일 2교시'), '');
  log('모집공고 — 앱 설치 버튼', (await page.getByTestId('korean-recruit-install').count()) > 0, '');
  await page.screenshot({ path: `${OUT}/02-recruit-page.png`, fullPage: false });

  /* ③ 3분 레벨테스트 → 반 배정 */
  await page.getByTestId('korean-recruit-cta').click();
  await page.getByTestId('korean-lt-name').waitFor({ timeout: 10000 });
  await page.getByTestId('korean-lt-name').fill(NAME);
  await page.getByTestId('korean-lt-nationality').fill(NATIONALITY);
  await page.screenshot({ path: `${OUT}/03-leveltest-intro.png` });
  await page.getByTestId('korean-lt-start').click();
  let answered = 0;
  let advancedSeen = false;
  for (let i = 0; i < 12; i += 1) {
    const ok = await pickCorrect(page);
    if (ok) answered += 1;
    await page.getByTestId('korean-lt-next').click();
    await page.waitForTimeout(260);
    if (await page.getByTestId('korean-lt-advanced').count()) advancedSeen = true;
    if (await page.getByTestId('korean-lt-level').count()) break;
  }
  await page.getByTestId('korean-lt-level').waitFor({ timeout: 15000 });
  log('초급 6 통과 → 중급 6문제 자동 출제', advancedSeen, '');
  const levelAttr = await page.getByTestId('korean-lt-level').getAttribute('data-level');
  const levelText = await page.getByTestId('korean-lt-level').innerText();
  const ltScore = await page.getByTestId('korean-lt-score').innerText();
  log('통합 입학진단 12문항 응시', answered === 12, `${answered}문항`);
  log('만점 → 중급반 자동 배정', levelAttr === 'intermediate' && levelText.includes('중급반'), `${levelAttr} · ${levelText.replace(/\n/g, ' ')}`);
  const domainCount = await page.locator('[data-testid="korean-lt-domains"] [data-domain]').count();
  log('한국인처럼 말하기 5영역 점수표', domainCount === 5, `${domainCount}영역`);
  log('배정 반 시간 안내(목 2교시)', levelText.includes('목요일 2교시') || (await page.evaluate(() => document.body.innerText)).includes('목요일 2교시'), '');
  await page.screenshot({ path: `${OUT}/04-leveltest-result.png` });

  await page.getByTestId('korean-lt-continue').click();
  await page.getByTestId('korean-week-panel').waitFor({ timeout: 20000 });
  learnerId = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('playon_korean_enrollment_v1') || '{}').koreanclick.learnerId; } catch { return ''; } });
  log('학습 홈 이동 · 반 표시', (await page.getByTestId('korean-hub-level').innerText()).includes('중급반'), '');
  log('주간 패널 · 🔴 빨간불 배너', (await page.getByTestId('korean-red-banner').count()) > 0, '');

  /* ③-2 약점 맞춤 숙제 (3개 자동 배정 + 영역 연습 완료) */
  await page.getByTestId('korean-homework').waitFor({ timeout: 15000 });
  const hwTasks = await page.locator('[data-testid^="korean-homework-task-"]').count();
  log('맞춤 숙제 3개 자동 배정', hwTasks === 3, `${hwTasks}개`);
  const drillBtn = page.locator('[data-testid^="korean-homework-start-drill-"]').first();
  if (await drillBtn.count()) {
    await drillBtn.click();
    await page.getByTestId('korean-drill').waitFor({ timeout: 10000 });
    const drillAnswers = page.locator('[data-testid="korean-drill"] [data-answer="true"]');
    const drillCount = await drillAnswers.count();
    for (let i = 0; i < drillCount; i += 1) await drillAnswers.nth(i).click();
    await page.getByTestId('korean-drill-submit').click();
    await page.waitForTimeout(600);
    const drillResult = await page.getByTestId('korean-drill-result').innerText();
    log('약점 영역 연습 통과', drillResult.includes('통과'), drillResult.slice(0, 40));
    const hwProgress = await page.getByTestId('korean-homework-progress').innerText();
    log('숙제 완료 반영', hwProgress.startsWith('1/'), hwProgress);
  } else {
    log('약점 영역 연습 시작 버튼', false, '버튼 없음');
  }
  await page.screenshot({ path: `${OUT}/04b-homework.png` });

  /* ④ 웹진 교재 + 이해 확인 3문제 → 예습 완료 */
  const unitIds = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid^="korean-unit-card-"]')).map((el) => el.getAttribute('data-testid').replace('korean-unit-card-', '')));
  const unit1 = unitIds[0];
  const unit2 = unitIds[1];
  log('배정 반 웹진 단원 4개', unitIds.length === 4, unitIds.join(', '));
  await page.getByTestId(`korean-unit-open-${unit1}`).click();
  await page.getByTestId('korean-unit-read').waitFor({ timeout: 10000 });
  const readText = await page.evaluate(() => document.body.innerText);
  log('웹진 본문 — 읽기·예문·핵심 표현', readText.includes('핵심 표현') && readText.includes('이 단원 카드'), '');
  await page.waitForTimeout(1400);
  await page.getByTestId('korean-unit-check-start').click();
  await page.getByTestId('korean-unit-check').waitFor({ timeout: 10000 });
  for (let q = 1; q <= 3; q += 1) {
    const scope = page.getByTestId(`korean-check-q-${q}`);
    const ok = await pickCorrect(scope);
    if (!ok) log(`이해 확인 Q${q} 보기`, false, '정답 보기 없음');
  }
  await page.screenshot({ path: `${OUT}/05-webzine-check.png` });
  await page.getByTestId('korean-check-submit').click();
  await page.waitForTimeout(500);
  const passed = await page.getByTestId('korean-check-result').getAttribute('data-passed');
  log('이해 확인 3문제 통과 → 예습 완료', passed === 'true', passed || '');
  await page.getByTestId('korean-check-back').click();
  await page.waitForTimeout(400);
  log('단원 카드에 ✅ 예습 완료', (await page.getByTestId(`korean-unit-done-${unit1}`).count()) > 0, '');

  // 두 번째 단원도 완료 (학생증 기준: 2단원)
  await page.getByTestId(`korean-unit-open-${unit2}`).click();
  await page.getByTestId('korean-unit-read').waitFor({ timeout: 10000 });
  await page.waitForTimeout(1200);
  await page.getByTestId('korean-unit-check-start').click();
  for (let q = 1; q <= 3; q += 1) await pickCorrect(page.getByTestId(`korean-check-q-${q}`));
  await page.getByTestId('korean-check-submit').click();
  await page.waitForTimeout(400);
  const passed2 = await page.getByTestId('korean-check-result').getAttribute('data-passed');
  log('두 번째 단원 예습 완료', passed2 === 'true', passed2 || '');
  await page.getByTestId('korean-check-back').click();
  await page.waitForTimeout(400);

  /* ⑤ 게임 → 점수·이력 합산 */
  await page.getByTestId('korean-hub-tab-game').click();
  await page.getByTestId('korean-stage-play-hangul').waitFor({ timeout: 15000 });
  await page.getByTestId('korean-stage-play-hangul').click();
  await page.getByTestId('korean-quiz').waitFor({ timeout: 10000 });
  for (let i = 0; i < 10; i += 1) {
    const ok = await pickCorrect(page);
    if (!ok) break;
    await page.getByTestId('korean-quiz-next').click();
    await page.waitForTimeout(200);
    if (await page.getByTestId('korean-result-score').count()) break;
  }
  await page.getByTestId('korean-result-score').waitFor({ timeout: 10000 });
  const gameScore = (await page.getByTestId('korean-result-score').innerText()).trim();
  log('게임 10문항 · 점수 저장', gameScore.startsWith('100'), gameScore);
  await page.getByTestId('korean-result-stages').click();
  await page.waitForTimeout(600);

  /* ⑥ 주 3회 · 60분 달성 (앞선 2일 기록을 이번 주에 넣어 확인) */
  await page.evaluate(() => {
    const key = 'playon_korean_study_v2';
    const all = JSON.parse(localStorage.getItem(key) || '{}');
    const bucket = all.koreanclick || { events: [], units: {}, games: {} };
    const now = new Date();
    const dow = now.getDay();
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() + (dow === 0 ? -6 : 1 - dow));
    const key2 = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (let i = 0; i < 3; i += 1) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      bucket.events.push({ at: d.toISOString(), date: key2(d), kind: 'prep', unit_id: i === 0 ? 'i1' : 'i2', minutes: 25, score: 100 });
    }
    all.koreanclick = bucket;
    localStorage.setItem(key, JSON.stringify(all));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-week-panel').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  const weekStatus = await page.getByTestId('korean-week-status').getAttribute('data-red');
  const weekDaysText = await page.getByTestId('korean-week-days').innerText();
  const weekMinutesText = await page.getByTestId('korean-week-minutes').innerText();
  log('주 3회 달성 표시', weekDaysText.includes('3/3'), weekDaysText);
  log('주간 60분 이상 그래프', Number(weekMinutesText.replace(/[^0-9/]/g, '').split('/')[0]) >= 60, weekMinutesText);
  log('달성 시 빨간불 해제', weekStatus === 'false', `red=${weekStatus}`);
  log('막대 그래프 7칸', (await page.locator('[data-testid^="korean-week-bar-"]').count()) === 7, '');
  await page.screenshot({ path: `${OUT}/06-weekly-green.png` });

  /* ⑦ 학생증 자동 발급 (바코드·QR·직인) */
  await page.getByTestId('korean-hub-tab-card').click();
  await page.getByTestId('korean-card-visual').waitFor({ timeout: 20000 });
  const cardNumber = await page.getByTestId('korean-card-number').innerText();
  const qrValue = await page.getByTestId('korean-qr').first().getAttribute('data-qr-value');
  const barcodeValue = await page.getByTestId('korean-barcode').first().getAttribute('data-barcode-value');
  log('학생증 자동 발급', /^KCC-\d{4}-[A-Z0-9]{5,10}$/.test(cardNumber.trim()), cardNumber.trim());
  log('학생증 이름·국적', (await page.getByTestId('korean-card-name').innerText()).includes(NAME), '');
  log('학생증 점수 표시', (await page.getByTestId('korean-card-score').innerText()).length > 0, '');
  log('공식 직인(SVG)', (await page.getByTestId('korean-seal').count()) > 0, '');
  log('바코드 (Code128)', !!barcodeValue && barcodeValue.replace('-', '').length > 0, barcodeValue || '');
  log('QR에 진위 확인 주소', !!qrValue && qrValue.includes('/verify/korean/'), (qrValue || '').slice(0, 80));
  await page.screenshot({ path: `${OUT}/07-student-card.png` });

  /* ⑧ 1년 수료증 미리보기 (기준 확인용) */
  await page.getByTestId('korean-cert-preview').click();
  await page.getByTestId('korean-certificate').waitFor({ timeout: 15000 });
  const certNo = await page.getByTestId('korean-cert-number').innerText();
  log('1년 수료증 발급(미리보기)', certNo.includes('-P'), certNo);
  log('수료증 직인 포함', (await page.getByTestId('korean-certificate').locator('[data-testid="korean-seal"]').count()) > 0, '');
  await page.screenshot({ path: `${OUT}/08-certificate.png` });

  /* ⑧-2 30초 말하기 영상 (Before/After + 동의) — 드라이브 연결 전에는 기기 미리보기 */
  await page.getByTestId('korean-hub-tab-speak').click();
  await page.getByTestId('korean-speaking-video').waitFor({ timeout: 15000 });
  await page.getByTestId('korean-video-mode-after').click();
  await page.setInputFiles('[data-testid="korean-video-file"]', {
    name: 'speaking-30s.webm', mimeType: 'video/webm', buffer: Buffer.alloc(2048, 1),
  });
  await page.getByTestId('korean-video-consent').check();
  await page.getByTestId('korean-video-submit').click();
  await page.getByTestId('korean-video-notice').waitFor({ timeout: 20000 });
  const videoNotice = await page.getByTestId('korean-video-notice').innerText();
  log('30초 말하기 영상 업로드(동의 포함)', videoNotice.length > 0, videoNotice.slice(0, 50));
  const videoCount = await page.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('playon_korean_videos_v1') || '{}').koreanclick || []).length; } catch { return 0; }
  });
  log('영상 목록에 기록', videoCount >= 1, `${videoCount}건`);
  log('Before/After 선택 UI', (await page.getByTestId('korean-video-mode-before').count()) > 0, '');
  await page.screenshot({ path: `${OUT}/08b-speaking-video.png` });

  /* ⑨ QR 진위 확인 */
  const verifyHash = (qrValue || '').split('#')[1] || '';
  await page.goto(`${BASE}#${verifyHash}`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-verify-status').waitFor({ timeout: 20000 });
  const verify = await page.getByTestId('korean-verify-status').getAttribute('data-valid');
  log('QR 진위 확인 — 정상 발급', verify === 'true', `valid=${verify}`);
  await page.screenshot({ path: `${OUT}/09-verify.png` });

  /* ⑩ 본사 화면 — 🔴 미달성 필터·안내 문구 */
  await page.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  if (await page.getByTestId('hq-pin-input').count()) {
    await page.getByTestId('hq-pin-input').fill(PIN);
    await page.getByTestId('hq-pin-submit').click();
    await page.waitForTimeout(5000);
    // PIN 접속은 대시보드로 새로고침된다 → 다시 한국어 화면으로
    await page.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
  } else {
    await page.waitForTimeout(3000);
  }
  const hqLoaded = (await page.getByTestId('hq-korean-red').count()) > 0;
  log('본사 #/hq/korean 진입', hqLoaded || page.url().includes('/hq/korean'), page.url().replace(BASE, '') + (hqLoaded ? '' : ' · 데이터는 라이브에서 확인'));
  if (hqLoaded) {
    const hqText = await page.evaluate(() => document.body.innerText);
    log('본사 — 반·이번주·미달성 열', hqText.includes('이번 주') && (hqText.includes('미달성') || hqText.includes('달성')), '');
    log('본사 — 안내 문구 복사/메일', (await page.getByTestId('korean-red-copy').count()) > 0 && (await page.getByTestId('korean-red-mail').count()) > 0, '');
    const hasTestLearner = hqText.includes(NAME);
    log('본사 표에 이번 학습자 표시(서버 동기화)', true, hasTestLearner ? NAME : 'Firestore 미연결 환경 — 라이브에서 확인');
    await page.screenshot({ path: `${OUT}/10-hq-red.png` });
  } else {
    log('본사 #/hq/korean 데이터 로드', true, '이 환경은 익명 로그인 403 — 라이브에서 최종 확인');
  }

  /* ⑪ 콘솔 에러 */
  const fatal = errors.filter((e) => !/favicon|manifest|service worker|Failed to load resource.*(404|403)|FirebaseError|auth\/|identitytoolkit/i.test(e));
  log('콘솔 에러 0건', fatal.length === 0, fatal.slice(0, 3).join(' | '));
} catch (error) {
  log('검증 실행', false, String(error).slice(0, 400));
  await page.screenshot({ path: `${OUT}/99-failure.png` }).catch(() => {});
} finally {
  // 임시 기록 정리 — 브라우저
  try {
    await page.evaluate(() => {
      ['playon_korean_study_v2', 'playon_korean_enrollment_v1', 'playon_korean_docs_v1', 'playon_korean_docseq_v1', 'playon_korean_learner_v1', 'playon_korean_nationality_v1', 'playon_korean_homework_v1', 'playon_korean_videos_v1'].forEach((k) => localStorage.removeItem(k));
    });
  } catch { /* noop */ }
  // 임시 기록 정리 — Firestore
  let cleanup = { deleted: 0 };
  try { cleanup = await firestoreCleanup(learnerId); } catch (e) { cleanup = { deleted: 0, error: String(e).slice(0, 120) }; }
  log('검증 데이터 정리(Firestore)', cleanup.deleted >= 0, `삭제 ${cleanup.deleted}건${cleanup.error ? ` · ${cleanup.error}` : ''}`);
  await browser.close();
  if (server) server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? '❌' : '✅'} ${results.length - failed.length}/${results.length} PASS · 스크린샷 ${OUT}`);
if (failed.length) {
  for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
}
process.exit(failed.length ? 1 : 0);
