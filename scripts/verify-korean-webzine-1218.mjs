// verify-korean-webzine-1218.mjs — 코리언클릭 카드형 웹진(초보 1~5 · 중급 1~5) 실제 화면 검증
//
//  성헌님 지시(2026-12-18) 그대로인지 확인한다.
//   ① 초보 1~5 · 중급 1~5 열 단계가 학생 화면에 보이고, 10단계 모두 열린다(잠금 없음)
//   ② 참고 이미지 스타일 카드 판(자모 결합표 · 20단어 · 51문장 · 동사 · 시제표 · 대화 · 비교)이 그려진다
//   ③ 카드를 누르면 한국어 발음이 재생된다(브라우저 음성/성우 MP3 중 하나)
//   ④ 이해 확인 3문제를 모두 맞히면 예습 완료가 찍히고, 이 브라우저 기록·로드맵에 반영된다
//   ⑤ 390px(폰)과 1280px(PC)에서 넘침·콘솔 에러 0건
//   ⑥ 다른 가맹점(영어학원 17074) 화면에는 한국어 교재가 새지 않는다
//
// 사용: node scripts/verify-korean-webzine-1218.mjs [baseUrl] [outDir]
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE = process.argv[2] || 'http://127.0.0.1:4190/younggo-academy/';
const OUT = path.resolve(process.argv[3] || 'captures-korean-webzine-1218');
fs.mkdirSync(OUT, { recursive: true });

const UNIT_IDS = ['b1', 'b2', 'b3', 'b4', 'b5', 'i1', 'i2', 'i3', 'i4', 'i5'];
const STEP_LABELS = ['초보 1', '초보 2', '초보 3', '초보 4', '초보 5', '중급 1', '중급 2', '중급 3', '중급 4', '중급 5'];

const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
/** 로컬 서버(localhost)에서는 Firebase 익명 로그인이 referer 제한으로 403 이 난다 — 페이지 결함이 아니므로 빼고 센다 */
const ignoreConsole = (line) => IS_LOCAL && /identitytoolkit\.googleapis\.com/.test(line);

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
}

const INIT = () => {
  window.__speechCalls = 0;
  window.__audioPlays = 0;
  try {
    const synth = window.speechSynthesis;
    if (synth && synth.speak) {
      const original = synth.speak.bind(synth);
      synth.speak = (u) => { window.__speechCalls += 1; try { original(u); } catch (e) { /* noop */ } };
    }
  } catch (e) { /* noop */ }
  try {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function patched(...args) {
      window.__audioPlays += 1;
      return play.apply(this, args).catch(() => {});
    };
  } catch (e) { /* noop */ }
  try {
    localStorage.setItem('playon_korean_enrollment_v1', JSON.stringify({
      koreanclick: {
        learnerId: 'qawebzine12180001', name: 'QA웹진', level: 'beginner', levelScore: 60,
        domains: {}, weak: [], joinedAt: new Date().toISOString(),
      },
    }));
    localStorage.setItem('playon_korean_learner_v1', JSON.stringify({ id: 'qawebzine12180001', name: 'QA웹진' }));
    localStorage.setItem('koreanclick.lang', 'ko');
  } catch (e) { /* noop */ }
};

function watch(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const loc = msg.location?.() || {};
      bucket.console.push(`${msg.text().slice(0, 160)} @ ${loc.url || ''}`.trim());
    }
  });
  page.on('requestfailed', (req) => bucket.console.push(`requestfailed ${req.url().slice(0, 160)} ${req.failure()?.errorText || ''}`));
  page.on('pageerror', (err) => bucket.pageerror.push(String(err?.message || err).slice(0, 300)));
}

async function openUnit(page, id) {
  const open = page.locator(`[data-testid="korean-unit-open-${id}"]`);
  await open.scrollIntoViewIfNeeded();
  await open.click();
  await page.waitForSelector(`[data-testid="korean-unit-read"][data-unit="${id}"]`, { timeout: 8000 });
  return page.locator('[data-testid="korean-unit-read"]');
}

async function backToList(page) {
  await page.locator('[data-testid="korean-unit-back"]').first().click();
  await page.waitForSelector('[data-testid="korean-webzine"]', { timeout: 8000 });
}

async function main() {
  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  /* ─────────────────── ① 폰 390px — 단계·카드·음성·퀴즈 ─────────────────── */
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await mobileCtx.addInitScript(INIT);
  const mobile = await mobileCtx.newPage();
  const mBucket = { console: [], pageerror: [] };
  watch(mobile, mBucket);

  await mobile.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  await mobile.waitForSelector('[data-testid="korean-hub-tabs"]', { timeout: 30000 });
  await mobile.waitForSelector('[data-testid="korean-webzine"]', { timeout: 30000 });

  check('학습 포털: 공식 브랜딩 배지', await mobile.locator('[data-testid="korean-brand-badge"]').count() === 1, await mobile.locator('[data-testid="korean-brand-badge"]').first().innerText().then((x) => x.replace(/\n+/g, ' ')).catch(() => ''));

  const roadmap = mobile.locator('[data-testid="korean-step-roadmap"]');
  check('폰: 10단계 로드맵 표시', await roadmap.count() === 1);
  const stepTexts = await mobile.locator('[data-testid^="korean-step-"]').allInnerTexts();
  const stepLabels = stepTexts.join(' ');
  check('폰: 초보 1~5 · 중급 1~5 이름 모두 표시', STEP_LABELS.every((l) => stepLabels.includes(l)), STEP_LABELS.join(' / '));
  const currentId = await roadmap.getAttribute('data-current');
  check('폰: 지금 내 단계가 정해져 있음', !!currentId, `current=${currentId}`);
  await mobile.screenshot({ path: path.join(OUT, 'mobile-390-roadmap.png'), fullPage: false });

  // 열 단계를 모두 열어 본다 (잠금 없이 열리는지 + 콘솔 에러)
  const viewSummary = [];
  for (const id of UNIT_IDS) {
    const article = await openUnit(mobile, id);
    const step = await article.getAttribute('data-step');
    const boards = await article.locator('[data-testid^="korean-board-"]').count();
    const cards = await article.locator('[data-testid^="korean-word-card-"]').count();
    const sentences = await article.locator('[data-testid^="korean-sentence-card-"]').count();
    const title = (await article.locator('h1').first().innerText()).trim();
    viewSummary.push({ id, step, boards, cards, sentences, title });
    check(`폰: ${step} 열림`, title.length > 0, `${title} · 카드판 ${boards}개 · 단어 ${cards} · 문장 ${sentences}`);
    if (id === 'b1') {
      // 자모 결합표 + 음성
      const table = await article.locator('[data-testid="korean-jamo-board-table"]').count();
      check('폰: 초보 1 자모 결합표(가갸거겨) 표시', table === 1);
      const before = await mobile.evaluate(() => ({ s: window.__speechCalls, a: window.__audioPlays }));
      await article.locator('[data-testid="korean-jamo-board-cell-가"]').first().click();
      await mobile.waitForTimeout(1200);
      const after = await mobile.evaluate(() => ({ s: window.__speechCalls, a: window.__audioPlays }));
      check('폰: 카드를 누르면 한국어 음성 재생', after.s + after.a > before.s + before.a, `speech ${before.s}→${after.s} · audio ${before.a}→${after.a}`);
      await mobile.screenshot({ path: path.join(OUT, 'mobile-390-b1-jamo.png'), fullPage: false });
    }
    if (id === 'b2') {
      const words = await article.locator('[data-testid^="korean-word-card-"]').count();
      const sents = await article.locator('[data-testid^="korean-sentence-card-"]').count();
      check('폰: 초보 2 단어 카드 40장(자연 20 + 장소 20)', words >= 40, `단어 ${words}장 · 문장 ${sents}장`);
      check('폰: 초보 2 쉬운 한국어 51문장', sents >= 51, `${sents}문장`);
      await article.locator('[data-testid="korean-word-card"]').first().scrollIntoViewIfNeeded();
      await mobile.screenshot({ path: path.join(OUT, 'mobile-390-b2-cards.png'), fullPage: false });
    }
    if (id === 'i5') {
      const compare = await article.locator('[data-testid^="korean-compare-row-"]').count();
      check('폰: 중급 5 존댓말/반말 비교 카드', compare >= 6, `${compare}개`);
    }
    await backToList(mobile);
  }
  check('폰: 열 단계 모두 열람', viewSummary.length === 10);
  check('폰: 모든 단계에 카드 판이 있음', viewSummary.every((v) => v.boards >= 2), viewSummary.map((v) => `${v.step}:${v.boards}`).join(' '));

  // ④ 이해 확인 3문제 → 예습 완료
  const b1 = await openUnit(mobile, 'b1');
  await b1.locator('[data-testid="korean-unit-check-start"]').click();
  await mobile.waitForSelector('[data-testid="korean-unit-check"]', { timeout: 8000 });
  const qCount = await mobile.locator('[data-testid^="korean-check-q-"]').count();
  check('폰: 이해 확인 3문제', qCount === 3, `${qCount}문제`);
  for (let i = 0; i < qCount; i += 1) {
    const box = mobile.locator('[data-testid="korean-check-q-' + (i + 1) + '"]');
    await box.locator('[data-answer="true"]').click();
  }
  await mobile.locator('[data-testid="korean-check-submit"]').click();
  await mobile.waitForTimeout(600);
  const passed = await mobile.locator('[data-testid="korean-check-result"]').getAttribute('data-passed');
  check('폰: 3문제 정답 → 예습 완료', passed === 'true', `data-passed=${passed}`);
  await mobile.screenshot({ path: path.join(OUT, 'mobile-390-b1-passed.png'), fullPage: false });

  await mobile.locator('[data-testid="korean-check-back"]').click();
  await mobile.waitForSelector('[data-testid="korean-webzine"]', { timeout: 8000 });
  await mobile.waitForTimeout(400);
  const doneAttr = await mobile.locator('[data-testid="korean-unit-card-b1"]').getAttribute('data-done');
  check('폰: 단원 카드에 예습 완료 표시', doneAttr === 'true', `data-done=${doneAttr}`);
  const chipDone = await mobile.locator('[data-testid="korean-step-b1"]').getAttribute('data-done');
  check('폰: 로드맵 초보 1 칠해짐', chipDone === 'true', `data-done=${chipDone}`);
  const saved = await mobile.evaluate(() => {
    const raw = localStorage.getItem('playon_korean_study_v2');
    const all = raw ? JSON.parse(raw) : {};
    const bucket = all.koreanclick || {};
    return { prep: bucket.units?.b1?.prep_at || '', events: (bucket.events || []).length };
  });
  check('폰: 이 브라우저 학습 기록에 저장', !!saved.prep, `prep_at=${saved.prep} · events=${saved.events}`);

  const overflowMobile = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('폰: 가로 넘침 없음', overflowMobile <= 1, `${overflowMobile}px`);
  const mErrors = mBucket.console.filter((line) => !ignoreConsole(line));
  check('폰: 콘솔 에러 0건', mErrors.length === 0, mErrors.slice(0, 3).join(' | '));
  check('폰: 페이지 에러 0건', mBucket.pageerror.length === 0, mBucket.pageerror.slice(0, 2).join(' | '));

  /* ─────────────────── ② PC 1280px — 카드 판 모양 ─────────────────── */
  const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await deskCtx.addInitScript(INIT);
  const desk = await deskCtx.newPage();
  const dBucket = { console: [], pageerror: [] };
  watch(desk, dBucket);
  await desk.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  await desk.waitForSelector('[data-testid="korean-webzine"]', { timeout: 30000 });
  await desk.screenshot({ path: path.join(OUT, 'desktop-1280-list.png'), fullPage: false });

  const shots = [
    ['b2', 'desktop-1280-b2-words.png', '[data-testid="korean-word-card"]'],
    ['b3', 'desktop-1280-b3-verbs.png', '[data-testid="korean-verb-card"]'],
    ['b4', 'desktop-1280-b4-tense.png', '[data-testid="korean-tense-board"]'],
    ['i3', 'desktop-1280-i3-dialogue.png', '[data-testid="korean-dialogue"]'],
  ];
  for (const [id, file, sel] of shots) {
    const article = await openUnit(desk, id);
    const target = article.locator(sel).first();
    await target.scrollIntoViewIfNeeded();
    await desk.waitForTimeout(300);
    await desk.screenshot({ path: path.join(OUT, file), fullPage: false });
    check(`PC: ${id} 카드 판 표시`, await article.locator(sel).count() > 0);
    await backToList(desk);
  }
  // 단어 카드가 PC에서 5열인지 (참고 이미지처럼 한 줄 5장)
  const b2article = await openUnit(desk, 'b2');
  const cols = await b2article.locator('[data-testid="korean-word-grid"]').first().evaluate((el) => {
    return getComputedStyle(el).gridTemplateColumns.split(' ').length;
  });
  check('PC: 단어 카드 한 줄 5장', cols === 5, `${cols}열`);
  await backToList(desk);
  const overflowDesk = await desk.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('PC: 가로 넘침 없음', overflowDesk <= 1, `${overflowDesk}px`);
  const dErrors = dBucket.console.filter((line) => !ignoreConsole(line));
  check('PC: 콘솔 에러 0건', dErrors.length === 0, dErrors.slice(0, 3).join(' | '));
  check('PC: 페이지 에러 0건', dBucket.pageerror.length === 0, dBucket.pageerror.slice(0, 2).join(' | '));

  /* ─────────────────── ③ 모집 원페이지(#/a/koreanclick) 브랜딩 ─────────────────── */
  const onePage = await deskCtx.newPage();
  const oBucket2 = { console: [], pageerror: [] };
  watch(onePage, oBucket2);
  await onePage.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
  await onePage.waitForTimeout(4000);
  const oneBadge = await onePage.locator('[data-testid="korean-brand-badge"]').count();
  check('모집 원페이지: 공식 브랜딩 배지', oneBadge >= 1, oneBadge ? 'KOREANCLICK AUTO LEARNING SYSTEM 2027' : '없음');
  const oneText = await onePage.evaluate(() => document.body.innerText);
  check('브랜딩 문구 3종', /KOREANCLICK AUTO LEARNING SYSTEM 2027/.test(oneText) && /Learn Korean\. Play Korean\. Speak Korean\./.test(oneText) && /코리언클릭 국제교육원\s*×\s*PLAYON/.test(oneText));
  await onePage.screenshot({ path: path.join(OUT, 'desktop-1280-onepage-brand.png'), fullPage: false });

  /* ─────────────────── ④ 다른 가맹점 오염 0건 ─────────────────── */
  const other = await deskCtx.newPage();
  const oBucket = { console: [], pageerror: [] };
  watch(other, oBucket);
  await other.goto(`${BASE}#/a/17074`, { waitUntil: 'domcontentloaded' });
  await other.waitForTimeout(2500);
  const bodyText = await other.evaluate(() => document.body.innerText);
  check('영어학원(17074)에 웹진 로드맵 없음', await other.locator('[data-testid="korean-step-roadmap"]').count() === 0);
  check('영어학원(17074)에 초보 1~5 문구 없음', !STEP_LABELS.some((l) => bodyText.includes(l)), STEP_LABELS.filter((l) => bodyText.includes(l)).join(','));
  await other.screenshot({ path: path.join(OUT, 'desktop-1280-other-academy.png'), fullPage: false });

  await browser.close();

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
