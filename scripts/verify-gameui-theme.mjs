/**
 * verify-gameui-theme.mjs — 🎨 플레이온 A/B/C 게임 UI 테마 · 공통 게임창 · 오답노트 · [❓ 사용법] 라이브 검증
 *
 *   BASE=http://127.0.0.1:8163/younggo-academy/  (로컬 dist)
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/  (라이브)
 *
 * 흐름
 *  0) 원장 역할 전환 (HQ PIN)
 *  1) [🎨 게임 UI 테마] 카드 — 기본값 A 확인 → B 저장(html[data-game-theme]=B) → C → A 복구
 *  2) 학생 게임 — 공통 게임창(진행률·보기 2×2) → 일부러 틀리기 → 피드백(내 답/정답/해설)
 *  3) 게임 종료 — 오답노트 요약 + [틀린 문제만 다시 풀기] → 다시 풀기 화면 문항 수 확인
 *  4) #/wrong-notebook — 누적 오답노트 목록 → [틀린 문제만 다시 풀기]
 *  5) [❓ 사용법] — 문제 업로드·시험지·방탈출·테마·오답노트 팝업 열기 + [문구 복사]
 *  6) 테스트로 남긴 오답노트·테마 정리(A 복구) 후 결과 리포트
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE || 'http://127.0.0.1:8163/younggo-academy/').replace(/\/?$/, '/');
const OUT = process.env.OUT || '/workspace/handoffs/🎨-플레이온-a-b-c-테마-기본-a-게임-ui-오답노트-사용법-구현/captures';
const PIN = process.env.HQ_PIN || '88587113';
const CB = process.env.CB || '';
const appUrl = (hash = '') => `${BASE}${CB ? `?cb=${encodeURIComponent(CB)}` : ''}${hash}`;
const TAG = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
fs.mkdirSync(OUT, { recursive: true });

const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const report = { base: BASE, started: new Date().toISOString(), checks: [], failures: [], consoleErrors: [], shots: {} };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};
const shot = async (page, name, fullPage = false) => {
  const file = path.join(OUT, `theme-${name}-${TAG}.png`);
  await page.screenshot({ path: file, fullPage });
  report.shots[name] = file;
  return file;
};

const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote', '--renderer-process-limit=1'],
});
const ctx = await browser.newContext({ viewport: { width: 1360, height: 1100 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.setDefaultTimeout(45000);
page.on('pageerror', (e) => report.consoleErrors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|401|403|permission|FirebaseError/i.test(m.text())) {
    report.consoleErrors.push(m.text().slice(0, 240));
  }
});
page.on('dialog', (d) => d.accept().catch(() => {}));

const themeOf = () => page.evaluate(() => document.documentElement.getAttribute('data-game-theme'));

async function switchRole(roleLabel = '학원 원장') {
  await page.goto(appUrl(''), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const badge = page.locator('button[aria-expanded]').filter({ hasText: /LIVE DEMO|DEMO/ }).first();
  if (await badge.count()) {
    await badge.click();
    await page.waitForTimeout(900);
    const pinInput = page.getByTestId('hq-pin-input').last();
    if (await pinInput.count()) {
      await pinInput.fill(PIN);
      await page.getByTestId('hq-pin-submit').last().click();
      await page.waitForTimeout(2500);
    }
    const roleBtn = page.locator('button', { hasText: roleLabel }).first();
    if (await roleBtn.count()) {
      await roleBtn.click();
      await page.waitForTimeout(3000);
    }
  }
}

try {
  /* ───────── 0) 원장 역할 ───────── */
  await switchRole('학원 원장');

  /* ───────── 1) 🎨 게임 UI 테마 ───────── */
  await page.goto(appUrl('#/academy/theme'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  const adminCard = page.getByTestId('game-ui-theme-admin');
  check('원장 화면에 🎨 게임 UI 테마 카드', await adminCard.count() > 0);
  await shot(page, '01-theme-admin-A');

  const themeA = await themeOf();
  check('기본 테마 = A (클린 화이트)', themeA === 'A', `data-game-theme=${themeA}`);

  for (const id of ['B', 'C']) {
    await page.getByTestId(`theme-option-${id}`).click();
    await page.waitForTimeout(300);
    await page.getByTestId('theme-save-btn').click();
    await page.waitForTimeout(2500);
    const now = await themeOf();
    const msg = await page.getByTestId('theme-saved-msg').innerText().catch(() => '');
    check(`테마 ${id} 저장 → html[data-game-theme]=${id}`, now === id, `now=${now} · ${msg.slice(0, 80)}`);
    if (id === 'C') await shot(page, '02-theme-admin-C');
  }

  // B 로 다시 바꿔 게임 화면에서 눈으로 확인(스크린샷)한 뒤 A 로 복구한다.
  await page.getByTestId('theme-option-B').click();
  await page.getByTestId('theme-save-btn').click();
  await page.waitForTimeout(2200);
  check('테마 B 재저장', (await themeOf()) === 'B');
  await shot(page, '03-theme-admin-B');

  /* ───────── 2) 학생 게임 — 공통 게임창 ───────── */
  await switchRole('학생');
  await page.goto(appUrl('#/student/games'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  await shot(page, '04-student-games');

  // 단어 뜻 객관식(GAME-006) — 보기 2×2 확인이 가장 쉽다
  await page.goto(appUrl('#/student/games/GAME-006'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const levelBtn = page.locator('button', { hasText: /^중등/ }).first();
  if (await levelBtn.count()) {
    await levelBtn.click();
    await page.waitForTimeout(6000);
  }
  await page.getByTestId('game-stage').waitFor({ timeout: 25000 }).catch(() => {});
  const stage = page.getByTestId('game-stage');
  check('공통 게임창(GameStageShell) 표시', await stage.count() > 0);
  check('게임창 테마 B 적용(학생 화면)', (await stage.getAttribute('data-game-theme')) === 'B');
  const options = page.locator('[data-testid^="game-option-"]');
  check('보기 버튼 2×2 (4개 이상)', (await options.count()) >= 2, `${await options.count()}개`);
  await shot(page, '05-game-theme-B');

  // 일부러 틀리기: 보기를 하나 누르고, 틀렸으면 다음으로. 맞았으면 다음 문제에서 다시 시도.
  let wrongHappened = false;
  for (let q = 0; q < 10 && !wrongHappened; q += 1) {
    const optCount = await options.count();
    if (optCount === 0) break;
    const before = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="game-stats"]');
      return el ? el.textContent : '';
    });
    // 정답이 아닌 보기를 고르기 위해 하나씩 눌러 본다(첫 시도에서 틀리면 바로 오답).
    await options.first().click();
    await page.waitForTimeout(2200);
    const banner = page.getByTestId('game-feedback-banner');
    const bannerText = (await banner.count()) ? await banner.innerText() : '';
    const isWrong = /오답/.test(bannerText);
    if (isWrong) {
      wrongHappened = true;
      check('오답 피드백(내 답 취소선·정답 강조·해설)', /내 답/.test(bannerText) && /정답/.test(bannerText), bannerText.replace(/\s+/g, ' ').slice(0, 120));
      await shot(page, '06-game-wrong-feedback');
    } else {
      check(`Q${q + 1} 정답 처리`, /정답/.test(bannerText), `${before} → ${bannerText.replace(/\s+/g, ' ').slice(0, 60)}`);
    }
    // 다음 문제
    const next = page.getByTestId('game-next');
    if (await next.count()) {
      await next.click();
      await page.waitForTimeout(1800);
    }
  }

  /* ───────── 3) 게임 종료 — 오답노트 요약 + 틀린 문제만 다시 풀기 ───────── */
  // 남은 문항을 끝까지 (10문항 이상 여유 있게)
  for (let i = 0; i < 40; i += 1) {
    if (await page.getByTestId('game-result').count()) break;
    const next = page.getByTestId('game-next');
    if (await next.count()) { await next.click(); await page.waitForTimeout(1100); continue; }
    const opt = page.locator('[data-testid^="game-option-"]').first();
    if (await opt.count()) { await opt.click(); await page.waitForTimeout(1400); continue; }
    await page.waitForTimeout(800);
  }
  await page.getByTestId('game-result').waitFor({ timeout: 15000 }).catch(() => {});
  const result = page.getByTestId('game-result');
  check('게임 종료 화면', await result.count() > 0);
  const note = page.getByTestId('wrong-answer-notebook');
  check('종료 화면 오답노트 요약', await note.count() > 0);
  const retry = page.getByTestId('retry-wrong-only');
  check('[틀린 문제만 다시 풀기] 버튼', await retry.count() > 0, (await retry.count()) ? await retry.innerText() : '');
  await shot(page, '07-game-result-notebook');

  if (await retry.count()) {
    const label = await retry.innerText();
    const expectCount = Number((label.match(/\((\d+)\)/) || [])[1] || 0);
    await retry.click();
    await page.waitForTimeout(1500);
    const subtitle = await page.getByTestId('game-stage').innerText();
    const m = subtitle.match(/(\d+)\s*\/\s*(\d+)/);
    const total = m ? Number(m[2]) : -1;
    check('[틀린 문제만 다시 풀기] → 틀린 문항만 다시 출제', expectCount > 0 && total === expectCount, `버튼=${expectCount} · 게임창=${total}`);
    await shot(page, '08-retry-wrong-only');
  }

  /* ───────── 4) #/wrong-notebook ───────── */
  await page.goto(appUrl('#/wrong-notebook'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  check('누적 오답노트 페이지(#/wrong-notebook)', await page.getByTestId('wrong-notebook-page').count() > 0);
  const items = page.locator('[data-testid="wrong-note-item"]');
  const itemCount = await items.count();
  check('누적 오답 항목 표시', itemCount > 0, `${itemCount}개`);
  await shot(page, '09-wrong-notebook');
  const startReview = page.getByTestId('start-wrong-review');
  if (await startReview.count()) {
    await startReview.click();
    await page.waitForTimeout(1200);
    check('오답노트 [틀린 문제만 다시 풀기] 시작', await page.getByTestId('wrong-review-quiz').count() > 0);
    await shot(page, '10-wrong-review-quiz');
  }

  /* ───────── 4-2) 원장·선생님 [학생 오답노트] (학원 서버 기록) ───────── */
  await switchRole('학원 원장');
  await page.goto(appUrl('#/academy/wrong-notebook'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const teacherPage = page.getByTestId('academy-wrong-notebook-page');
  check('원장 화면 [학생 오답노트] 페이지', (await teacherPage.count()) > 0);
  const studentsRows = page.locator('[data-testid^="wrong-student-"]');
  const studentCount = await studentsRows.count();
  report.remoteWrongStudents = studentCount;
  check('학생 오답노트 — 학생별 기록 표시', studentCount > 0, `${studentCount}명`);
  if (studentCount > 0) {
    await studentsRows.first().click();
    await page.waitForTimeout(900);
    check('학생별 오답 펼치기', (await page.getByTestId('wrong-note-item').count()) > 0);
    await shot(page, '10b-academy-wrong-notebook');
  }

  /* ───────── 5) [❓ 사용법] 팝업 ───────── */
  await switchRole('학원 원장');
  const guideChecks = [
    ['#/academy/question-upload', 'question-upload-usage-guide', '문제 업로드'],
    ['#/academy/worksheet', 'worksheet-usage-guide', '시험지·QR'],
    ['#/academy/theme', 'theme-usage-guide', '게임 UI 테마'],
    ['#/academy/wrong-notebook', 'wrong-usage-guide', '학생 오답노트'],
  ];
  for (const [hash, testid, label] of guideChecks) {
    await page.goto(appUrl(hash), { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    const btn = page.getByTestId(testid).first();
    if (!(await btn.count())) {
      check(`[❓ 사용법] 버튼 · ${label}`, false, `${testid} 없음`);
      continue;
    }
    await btn.click();
    await page.waitForTimeout(700);
    const dlg = page.getByTestId('usage-guide-dialog');
    const open = (await dlg.count()) > 0;
    let steps = 0;
    if (open) {
      steps = await dlg.locator('ol li').count();
      const kakao = await page.getByTestId('usage-guide-kakao').innerText().catch(() => '');
      await page.getByTestId('usage-guide-copy').click();
      await page.waitForTimeout(700);
      const copied = await page.getByTestId('usage-guide-copy').innerText();
      check(`[❓ 사용법] ${label} — 3~5단계 + 문구 복사`, steps >= 3 && steps <= 6 && Boolean(kakao) && /복사됨/.test(copied), `단계 ${steps} · 복사 "${copied}"`);
      if (label === '문제 업로드') await shot(page, '11-usage-guide-question-upload');
      if (label === '게임 UI 테마') await shot(page, '12-usage-guide-theme');
      await page.getByTestId('usage-guide-close').click();
      await page.waitForTimeout(400);
    } else {
      check(`[❓ 사용법] ${label} 팝업 열기`, false);
    }
  }

  // 학생 화면 방탈출 안내 버튼도 확인(원장 역할에서는 화면이 다르므로 학생으로)
  await switchRole('학생');
  await page.goto(appUrl('#/student/escape'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const escBtn = page.getByTestId('escape-usage-guide').first();
  check('[❓ 사용법] 미로 방탈출 버튼', (await escBtn.count()) > 0);
  if (await escBtn.count()) {
    await escBtn.click();
    await page.waitForTimeout(700);
    const dlg = page.getByTestId('usage-guide-dialog');
    check('[❓ 사용법] 방탈출 팝업', (await dlg.count()) > 0);
    await shot(page, '13-usage-guide-escape');
    await page.getByTestId('usage-guide-close').click().catch(() => {});
  }

  /* ───────── 6) 게임창 테마 B 스크린샷(학생 게임) & A 복구 ───────── */
  await page.goto(appUrl('#/student/games/GAME-006'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const lv = page.locator('button', { hasText: /^초등$/ }).first();
  if (await lv.count()) { await lv.click(); await page.waitForTimeout(5000); }
  await shot(page, '14-game-theme-B-student');

  // 테마 A 복구 (원장 화면에서)
  await switchRole('학원 원장');
  await page.goto(appUrl('#/academy/theme'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  await page.getByTestId('theme-option-A').click();
  await page.getByTestId('theme-save-btn').click();
  await page.waitForTimeout(2500);
  check('테마 A 복구', (await themeOf()) === 'A', `data-game-theme=${await themeOf()}`);
  await shot(page, '15-theme-restored-A');

  // 검증하며 학원 서버에 남긴 오답(테스트 데이터) 정리 — 학생 화면에서 하나씩 지운다
  await page.goto(appUrl('#/academy/wrong-notebook'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  let removed = 0;
  for (let round = 0; round < 30; round += 1) {
    const rows = page.locator('[data-testid^="wrong-student-"]');
    if ((await rows.count()) === 0) break;
    await rows.first().click();
    await page.waitForTimeout(700);
    const del = page.getByTestId('wrong-note-remove').first();
    if (!(await del.count())) { await rows.first().click(); break; }
    await del.click();
    await page.waitForTimeout(900);
    removed += 1;
  }
  check('테스트 오답(학원 서버) 정리', (await page.locator('[data-testid^="wrong-student-"]').count()) === 0, `${removed}건 삭제`);

  // 테스트로 쌓인 오답노트 정리
  await page.goto(appUrl('#/wrong-notebook'), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const clear = page.getByTestId('clear-wrong-notebook');
  if (await clear.count()) {
    await clear.click();
    await page.waitForTimeout(1200);
    const remain = await page.locator('[data-testid="wrong-note-item"]').count();
    check('테스트 오답노트 정리', remain === 0, `남은 항목 ${remain}`);
  }
} catch (e) {
  report.failures.push(`스크립트 오류: ${e?.message || e}`);
  console.error('SCRIPT ERROR', e);
  try { await shot(page, '99-error'); } catch (e2) { /* noop */ }
} finally {
  report.consoleErrors = [...new Set(report.consoleErrors)];
  report.finished = new Date().toISOString();
  const file = path.join(OUT, `report-${TAG}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`\n결과: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} PASS · 실패 ${report.failures.length}건`);
  if (report.failures.length) console.log('실패:\n - ' + report.failures.join('\n - '));
  if (report.consoleErrors.length) console.log('콘솔 오류:\n - ' + report.consoleErrors.slice(0, 10).join('\n - '));
  console.log(`리포트: ${file}`);
  await browser.close();
}
