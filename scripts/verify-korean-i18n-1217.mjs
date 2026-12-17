/**
 * verify-korean-i18n-1217.mjs — 코리언클릭 6개국어 전환 실브라우저 검증
 *
 *   node scripts/verify-korean-i18n-1217.mjs                       (로컬 dist)
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-i18n-1217.mjs   (라이브)
 *
 * 확인
 *   홈 배너 → 원페이지 모집공고(English / Tiếng Việt / 日本語 / 中文 / Bahasa Indonesia) → 새로고침 후 유지
 *   → 3분 입학진단(English) → 학생 학습 홈 5탭·주간 그래프(English) → 학생증 탭 → 진위 확인(English)
 *   → 콘솔 에러 0건 · 스크린샷 저장
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 4419);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || LOCAL_BASE;
const USE_LOCAL_SERVER = !process.env.BASE;
const OUT = process.env.SHOT_DIR || path.join(process.cwd(), 'captures-korean-i18n-1217');
fs.mkdirSync(OUT, { recursive: true });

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

async function pickLang(page, lang) {
  await page.getByTestId('korean-lang-button').first().click();
  await page.getByTestId(`korean-lang-option-${lang}`).first().click();
  await page.waitForTimeout(350);
}

const browser = await chromium.launch();
// 브라우저 기본 언어는 한국어로 둔다 — 자동 감지가 ko 로 시작하는지도 함께 본다.
const ctx = await browser.newContext({ viewport: { width: 1280, height: 960 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 240)); });
page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 240)}`));

try {
  await startServer();

  /* ① 학원 홈 배너 — 언어 자동 감지(ko) + 선택기 */
  await page.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(14000);
  const banner = page.getByTestId('korean-recruit-banner');
  const hasBanner = (await banner.count()) > 0;
  const hasPickerOnHome = (await page.getByTestId('korean-lang-picker').count()) > 0;
  log('홈 — 모집공고 배너에 언어 선택기', hasPickerOnHome, hasBanner ? '배너' : '기본 모집공고(학원정보 미로드)');
  if (hasBanner) {
    await pickLang(page, 'en');
    const homeText = await page.evaluate(() => document.body.innerText);
    log('홈 배너 — English 전환', homeText.includes('new class format') || homeText.includes('Winter 2026 enrollment'));
    await page.screenshot({ path: `${OUT}/01-home-banner-en.png` });
  }

  /* ② 원페이지 모집공고 — 영어 / 베트남어 / 일본어 / 중국어 / 인도네시아어 */
  await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-recruit').waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);

  const expectLang = [
    ['en', 'Our new way of teaching Korean', 'English'],
    ['vi', 'Hướng dẫn cách học mới', 'Tiếng Việt'],
    ['ja', '新しい授業方式のご案内', '日本語'],
    ['zh', '新课程方式说明', '中文'],
    ['id', 'Panduan cara belajar baru', 'Bahasa Indonesia'],
  ];
  for (const [code, needle, label] of expectLang) {
    await pickLang(page, code);
    const text = await page.evaluate(() => document.body.innerText);
    log(`모집공고 — ${label} 전환`, text.includes(needle), needle);
  }
  await pickLang(page, 'en');
  await page.screenshot({ path: `${OUT}/02-recruit-en.png`, fullPage: false });
  await page.screenshot({ path: `${OUT}/02b-recruit-en-hero.png` });

  // 새로고침해도 선택 언어가 유지되는지
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-recruit').waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  const afterReload = await page.evaluate(() => document.body.innerText);
  log('새로고침 후 언어 유지(English)', afterReload.includes('Our new way of teaching Korean'));

  // 한국어로 돌아가기 (기존 기능 보존 확인)
  await pickLang(page, 'ko');
  const koText = await page.evaluate(() => document.body.innerText);
  log('한국어 원문 유지', koText.includes('새로운 수업 방식 안내') && koText.includes('주 3회 예습·복습'));

  /* ③ 3분 입학진단 — English */
  await pickLang(page, 'en');
  await page.getByTestId('korean-recruit-cta').click();
  await page.getByTestId('korean-lt-name').waitFor({ timeout: 15000 });
  const ltIntro = await page.evaluate(() => document.body.innerText);
  log('입학진단 — English 안내', ltIntro.includes('Start the test') || ltIntro.includes('Admission test'));
  await page.getByTestId('korean-lt-name').fill('Lina QA');
  await page.getByTestId('korean-lt-nationality').fill('Vietnam');
  await page.getByTestId('korean-lt-start').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/03-level-test-en.png` });

  // 문항 6개 풀기 (정답 보기 클릭)
  for (let i = 0; i < 16; i += 1) {
    const opt = page.locator('[data-answer="true"]').first();
    if (!(await opt.count())) break;
    await opt.click();
    const next = page.getByTestId('korean-lt-next');
    if (!(await next.count())) break;
    await next.click();
    await page.waitForTimeout(200);
    if (await page.getByTestId('korean-lt-level').count()) break;
  }
  const resultShown = (await page.getByTestId('korean-lt-level').count()) > 0;
  log('입학진단 — 결과 · 반 배정 표시', resultShown);
  if (resultShown) {
    const rt = await page.evaluate(() => document.body.innerText);
    log('결과표 — English 5영역 문구', rt.includes('Five areas') || rt.includes('Weak areas') || rt.includes('Start'));
    await page.screenshot({ path: `${OUT}/04-level-result-en.png` });
    await page.getByTestId('korean-lt-continue').click();
    await page.waitForTimeout(1200);
  }

  /* ④ 학생 학습 홈 — 5탭 · 주간 그래프 (English) */
  if (!page.url().includes('/korean')) {
    await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  }
  await page.getByTestId('korean-hub-tabs').waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  const hubText = await page.evaluate(() => document.body.innerText);
  log('학습 홈 — English 5탭', hubText.includes('Today’s study') && hubText.includes('Student ID'));
  log('학습 홈 — 주간 그래프 English', hubText.includes('WEEKLY ROUTINE') && (hubText.includes('min') || hubText.includes('Below target') || hubText.includes('On track')));
  await page.screenshot({ path: `${OUT}/05-hub-en.png` });

  // 웹진 탭(오늘의 학습) — 지시문이 영어인지, 한국어 본문은 그대로인지
  const unitCard = page.locator('[data-testid^="korean-unit-card-"]').first();
  if (await unitCard.count()) {
    log('웹진 — 영어 지시문 + 한국어 본문 유지', hubText.includes('This week’s webzine') && /[가-힣]/.test(hubText));
  }

  // 학생증 탭
  await page.getByTestId('korean-hub-tab-card').click();
  await page.waitForTimeout(700);
  const cardText = await page.evaluate(() => document.body.innerText);
  log('학생증 탭 — English 라벨', cardText.includes('Issue student ID') || cardText.includes('Preview before criteria') || cardText.includes('Student ID'));
  await page.screenshot({ path: `${OUT}/06-student-card-en.png` });

  // 일본어로도 확인
  await pickLang(page, 'ja');
  await page.waitForTimeout(600);
  const jaHub = await page.evaluate(() => document.body.innerText);
  log('학습 홈 — 日本語 전환', jaHub.includes('今日の学習') || jaHub.includes('学生証'));
  await page.screenshot({ path: `${OUT}/07-hub-ja.png` });

  // 베트남어 확인
  await pickLang(page, 'vi');
  await page.waitForTimeout(600);
  const viHub = await page.evaluate(() => document.body.innerText);
  log('학습 홈 — Tiếng Việt 전환', viHub.includes('Bài học hôm nay') || viHub.includes('Thẻ học viên'));

  /* ⑤ 진위 확인 페이지 — English */
  await pickLang(page, 'en');
  await page.goto(`${BASE}#/verify/korean/KCC-2026-TEST01`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-verify').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const vText = await page.evaluate(() => document.body.innerText);
  log('진위 확인 — English 안내', vText.includes('cannot verify') || vText.includes('Checking') || vText.includes('No issue record'));
  await page.screenshot({ path: `${OUT}/08-verify-en.png` });

  /* ⑥ 콘솔 에러 */
  const realErrors = errors.filter((e) => !/favicon|FirebaseError|firestore|net::ERR|Failed to load resource|permission/i.test(e));
  log('콘솔 에러 0건', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));

  const failed = results.filter((r) => !r.ok);
  console.log(`\n결과: ${results.length - failed.length}/${results.length} PASS`);
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ results, errors }, null, 2));
  if (failed.length) process.exitCode = 1;
} finally {
  await browser.close();
  if (server) server.kill();
}
