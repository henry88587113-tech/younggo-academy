/**
 * verify-korean-course.mjs — '코리언클릭 국제교육원' 왕초보 한국어 6단계 검증
 *
 *   로컬:  node scripts/verify-korean-course.mjs            (BASE 기본값 = 로컬 dist 서버)
 *   라이브: BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-course.mjs
 *
 * 확인 항목
 *  1) #/a/koreanclick  — 공개 홈페이지에 '왕초보 한국어 6단계' 섹션(6장 카드) + 시작 버튼
 *  2) #/a/koreanclick/korean — 6단계 목록 · 카드 암기(알아요/더 외우기/듣기) · 단계 정리 · 게임 10문항 · 결과 저장
 *  3) 새로고침 후에도 진행이 남아 있는지 (로그인 전 = 이 브라우저 저장)
 *  4) 콘솔 에러 0건 · 390px 가로 넘침 0
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4199/younggo-academy/';
const OUT = process.env.SHOT_DIR || '/workspace/qa-korean';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function log(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + detail : ''}`);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 240)); });
page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 240)}`));

try {
  /* ① 공개 홈페이지 섹션 */
  await page.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const siteText = await page.evaluate(() => document.body.innerText);
  const hasSection = siteText.includes('왕초보 한국어 6단계');
  log('#/a/koreanclick — 홈페이지에 왕초보 한국어 6단계 섹션', hasSection, hasSection ? '' : siteText.slice(0, 120));
  if (hasSection) {
    const stepLabels = ['한글 알파벳', '숫자', '요일 · 시간', '색상', '기초 단어', '동사'];
    const missing = stepLabels.filter((label) => !siteText.includes(label));
    log('6단계 카드 이름이 모두 보임', missing.length === 0, missing.join(', '));
    await page.screenshot({ path: `${OUT}/01-site-section.png`, fullPage: false });
    await page.getByTestId('korean-section-start').first().click();
    await page.waitForTimeout(2500);
    log('시작 버튼 → 학습 화면 이동', page.url().includes('/korean'), page.url().replace(BASE, ''));
  }

  /* ② 학습 화면 */
  await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const grid = page.getByTestId('korean-stage-grid');
  log('6단계 목록 표시', await grid.isVisible().catch(() => false));
  const stageCards = await page.locator('[data-testid^="korean-stage-card-"]').count();
  log('단계 카드 6개', stageCards === 6, `${stageCards}개`);
  const before = await page.getByTestId('korean-total-percent').innerText();
  log('처음 진행률 0%', before.trim() === '0%', before);
  await page.screenshot({ path: `${OUT}/02-course-stages.png`, fullPage: false });

  // 1단계 카드 암기
  await page.getByTestId('korean-stage-card-hangul').click();
  await page.waitForTimeout(600);
  const cardKo = await page.getByTestId('korean-card-ko').innerText();
  log('첫 카드 표시', !!cardKo.trim(), cardKo);
  const rom = await page.getByTestId('korean-card-rom').innerText();
  const en = await page.getByTestId('korean-card-en').innerText();
  log('발음·영어 뜻 표시', !!rom.trim() && !!en.trim(), `${rom} / ${en.slice(0, 30)}`);
  await page.getByTestId('korean-listen-btn').click(); // 소리 요청 (성공 여부는 기기 음성에 달림)
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/03-card.png`, fullPage: false });

  // 알아요(통과) 3장, 더 외우기 1장 → 나머지 통과
  await page.getByTestId('korean-know-btn').click();
  await page.waitForTimeout(250);
  const counter = await page.getByTestId('korean-deck-counter').innerText();
  log('알아요(통과) → 다음 카드', counter.includes('2 /'), counter);
  await page.getByTestId('korean-review-btn').click();
  await page.waitForTimeout(250);
  for (let i = 0; i < 30; i += 1) {
    if (await page.getByTestId('korean-summary').isVisible().catch(() => false)) break;
    const know = page.getByTestId('korean-know-btn');
    if (!(await know.isVisible().catch(() => false))) break;
    await know.click();
    await page.waitForTimeout(120);
  }
  log('단계 정리 화면', await page.getByTestId('korean-summary').isVisible().catch(() => false));
  const known = await page.getByTestId('korean-summary-known').innerText();
  const review = await page.getByTestId('korean-summary-review').innerText();
  log('통과/더 외우기 집계', Number(known) >= 10 && Number(review) >= 1, `${known} 통과 · ${review} 더 외우기`);
  await page.screenshot({ path: `${OUT}/04-summary.png`, fullPage: false });

  // ③ 게임 10문항
  await page.getByTestId('korean-quiz-start').click();
  await page.waitForTimeout(800);
  log('게임 시작', await page.getByTestId('korean-quiz').isVisible().catch(() => false));
  let answered = 0;
  for (let i = 0; i < 14; i += 1) {
    if (await page.getByTestId('korean-result').isVisible().catch(() => false)) break;
    const options = page.getByTestId('korean-quiz-option');
    if (await options.count()) {
      await options.first().click();
      answered += 1;
      await page.waitForTimeout(200);
      const next = page.getByTestId('korean-quiz-next');
      if (await next.isVisible().catch(() => false)) await next.click();
      await page.waitForTimeout(220);
    } else {
      await page.waitForTimeout(200);
    }
  }
  const resultVisible = await page.getByTestId('korean-result').isVisible().catch(() => false);
  const score = resultVisible ? await page.getByTestId('korean-result-score').innerText() : '';
  log('게임 10문항 완주 → 결과', resultVisible && answered >= 10, `${answered}문항 응답 · 점수 ${score}`);
  await page.screenshot({ path: `${OUT}/05-result.png`, fullPage: false });

  // ④ 새로고침 후 진행 유지 (로그인 전 = 이 브라우저 저장)
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4500);
  const after = await page.getByTestId('korean-total-percent').innerText();
  const stageCount = await page.getByTestId('korean-stage-count-hangul').innerText();
  log('새로고침 후 진행 유지', after.trim() !== '0%' && !stageCount.startsWith('0/'), `${after} · ${stageCount}`);
  const scoreBadge = await page.locator('[data-testid="korean-stage-card-hangul"]').innerText();
  log('게임 점수가 단계 카드에 표시', /점/.test(scoreBadge), scoreBadge.split('\n').slice(0, 2).join(' '));
  await page.screenshot({ path: `${OUT}/06-after-reload.png`, fullPage: false });

  // ⑤ 이름 등록 (로그인 없이 학원 이력 저장 경로)
  const nameOpen = page.getByTestId('korean-name-open');
  if (await nameOpen.isVisible().catch(() => false)) {
    await nameOpen.click();
    await page.getByTestId('korean-name-input').fill('Lina');
    await page.getByTestId('korean-name-save').click();
    await page.waitForTimeout(2500);
    const header = await page.locator('[data-testid="korean-course"]').innerText();
    log('이름 등록 후 머리글에 학습자 표시', header.includes('Lina'), '');
    const saveLabel = await page.getByTestId('korean-save-state').innerText().catch(() => '');
    log('저장 상태 표시', /저장/.test(saveLabel), saveLabel);
  } else {
    log('이름 등록 버튼', false, '버튼이 보이지 않음');
  }
  await page.screenshot({ path: `${OUT}/09-named.png`, fullPage: false });

  // ⑥ 모바일 390px
  const mobile = await ctx.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  await mobile.waitForTimeout(4500);
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  log('390px 가로 넘침 없음', overflow <= 1, `${overflow}px`);
  await mobile.screenshot({ path: `${OUT}/07-mobile.png`, fullPage: false });
  await mobile.getByTestId('korean-stage-card-verbs').click();
  await mobile.waitForTimeout(700);
  await mobile.screenshot({ path: `${OUT}/08-mobile-card.png`, fullPage: false });

  const realErrors = errors.filter((e) => !/Failed to load resource|net::ERR|favicon|identitytoolkit|accounts:signUp/i.test(e));
  log('콘솔 에러 0건', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));
} catch (error) {
  log('검증 스크립트 실행', false, error.message);
  await page.screenshot({ path: `${OUT}/error.png`, fullPage: false }).catch(() => {});
}

await browser.close();
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ base: BASE, results, errors }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} PASS · 실패 ${failed.length}`);
process.exit(failed.length ? 1 : 0);
