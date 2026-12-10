/**
 * verify-hq-site-link.mjs — 본사 관리자 '학원 홈페이지 보기' 버튼 실브라우저 검증.
 *
 * 확인 항목
 *  1) HQ 대시보드: '학원 공개 홈페이지' 카드 + '학원 홈페이지 보기'(ACE-ENG) → 새 탭 #/a/ACE-ENG
 *  2) HQ 대시보드 '최근 등록 학원' 각 행의 🌐 홈페이지 버튼
 *  3) HQ 학원관리: 행마다 🌐 홈페이지 버튼, 비공개(YG-TEST1)·미설정(YG-TEST2) 뱃지 구분
 *     - ACE-ENG 클릭 → #/a/ACE-ENG 공개 사이트
 *     - YG-TEST1 클릭 → #/a/YG-TEST1 (비공개 안내)
 *  4) HQ 학원 상세: '홈페이지 보기' 버튼 → 새 탭
 *  전 구간 콘솔 에러 0
 *
 * 사용:
 *   PLAYWRIGHT_BROWSERS_PATH=/workspace/tools/pwbrowsers \
 *   LD_LIBRARY_PATH=... node scripts/verify-hq-site-link.mjs            # 로컬 dist
 *   BASE=https://henry88587113-tech.github.io/younggo-academy ...       # 라이브
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4791);
const LIVE = !!process.env.BASE;
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports/hq-site-link';
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/battlelingo/captures/younggo-academy';

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

let server = null;
if (!LIVE) {
  server = spawn('node', ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], {
    cwd: '/workspace/younggo-academy',
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 950 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v1', 'hq');
  } catch (e) {
    /* noop */
  }
});
const page = await ctx.newPage();

const errors = [];
function watch(p, tag) {
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${tag}] ${m.text().slice(0, 240)}`);
  });
  p.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message.slice(0, 240)}`));
  p.on('requestfailed', (r) => {
    const u = r.url();
    if (!/favicon|manifest|audio|\.ico/.test(u)) errors.push(`[${tag}] requestfailed ${u}`);
  });
}
watch(page, 'main');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function goto(route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2200);
}

/** 버튼 클릭 → 새 탭(popup) 열림 확인. 반환: { url, text, closed } */
async function openInNewTab(locator, tag) {
  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 20000 }),
    locator.click(),
  ]);
  watch(popup, tag);
  await popup.waitForLoadState('domcontentloaded', { timeout: 60000 }).catch(() => {});
  await popup.waitForTimeout(2500);
  const url = popup.url();
  const text = await popup.locator('body').innerText().catch(() => '');
  return { popup, url, text };
}

try {
  /* ---------- 1. HQ 대시보드 ---------- */
  await goto('/hq/dashboard');
  const cardTitle = page.getByText('학원 공개 홈페이지', { exact: false }).first();
  check('대시보드: 학원 공개 홈페이지 카드', await cardTitle.count() > 0);

  const modelBtn = page.getByRole('link', { name: /ACE-ENG 학원 홈페이지 보기/ }).first();
  check('대시보드: 모범 가맹점 홈페이지 보기 버튼', (await modelBtn.count()) > 0);

  if (await modelBtn.count()) {
    const { popup, url, text } = await openInNewTab(modelBtn, 'popup-dashboard');
    check('대시보드 버튼 → 새 탭 #/a/ACE-ENG', url.includes('#/a/ACE-ENG'), url);
    check('대시보드 새 탭: 에이스 영어학원 사이트 렌더', /에이스 영어학원|ACE/.test(text), text.slice(0, 60).replace(/\n/g, ' '));
    await popup.close();
  }

  // 최근 등록 학원 행별 버튼
  const rowBtns = page.getByRole('link', { name: /학원 홈페이지 보기 \(새 탭\)/ });
  check('대시보드: 최근 등록 학원 행별 홈페이지 버튼', (await rowBtns.count()) >= 1, `${await rowBtns.count()}개`);

  await page.screenshot({ path: `${OUT}/dashboard-local-${LIVE ? 'live' : 'local'}.png` });

  /* ---------- 2. HQ 학원관리 ---------- */
  await goto('/hq/academies');
  check('학원관리: 홈페이지 컬럼 헤더', (await page.getByRole('columnheader', { name: '홈페이지' }).count()) > 0);

  const aceBtn = page.getByRole('link', { name: /ACE-ENG 학원 홈페이지 보기/ }).first();
  const yg1Btn = page.getByRole('link', { name: /YG-TEST1 학원 홈페이지 보기/ }).first();
  const yg2Btn = page.getByRole('link', { name: /YG-TEST2 학원 홈페이지 보기/ }).first();
  check('학원관리: ACE-ENG 홈페이지 버튼', (await aceBtn.count()) > 0);
  check('학원관리: YG-TEST1 홈페이지 버튼(비공개)', (await yg1Btn.count()) > 0);
  check('학원관리: YG-TEST2 홈페이지 버튼(미설정)', (await yg2Btn.count()) > 0);

  const yg1Row = page.locator('tr', { hasText: 'YG-TEST1' }).first();
  check('학원관리: YG-TEST1 비공개 뱃지', (await yg1Row.getByText('비공개', { exact: true }).count()) > 0);
  const yg2Row = page.locator('tr', { hasText: 'YG-TEST2' }).first();
  check('학원관리: YG-TEST2 미설정 뱃지', (await yg2Row.getByText('미설정', { exact: true }).count()) > 0);

  if (await aceBtn.count()) {
    const { popup, url, text } = await openInNewTab(aceBtn, 'popup-list-ace');
    check('학원관리 ACE-ENG → 새 탭 #/a/ACE-ENG', url.includes('#/a/ACE-ENG'), url);
    const okSite = /에이스 영어학원/.test(text) && !/찾을 수 없습니다/.test(text);
    check('학원관리 새 탭: 공개 사이트 정상 표시', okSite, text.slice(0, 60).replace(/\n/g, ' '));
    await popup.close();
  }

  if (await yg1Btn.count()) {
    const { popup, url, text } = await openInNewTab(yg1Btn, 'popup-list-yg1');
    check('학원관리 YG-TEST1 → 새 탭 #/a/YG-TEST1', url.includes('#/a/YG-TEST1'), url);
    check('학원관리 YG-TEST1 새 탭: 비공개 안내', /공개되지 않은 사이트|찾을 수 없습니다/.test(text), text.slice(0, 60).replace(/\n/g, ' '));
    await popup.close();
  }

  // 필수 캡처 1장 (라이브 학원관리 화면, 홈페이지 컬럼·뱃지 포함)
  await page.screenshot({ path: `${SHOT_DIR}/hq-academy-site-link.png`, fullPage: false });

  /* ---------- 3. HQ 학원 상세 ---------- */
  await goto('/hq/academies/acm_ace');
  const detailBtn = page.getByRole('link', { name: /ACE-ENG 학원 홈페이지 보기/ }).first();
  check('학원 상세: 홈페이지 보기 버튼', (await detailBtn.count()) > 0);
  check('학원 상세: 공개 경로 #/a/ACE-ENG 표기', (await page.getByText('#/a/ACE-ENG', { exact: false }).count()) > 0);

  if (await detailBtn.count()) {
    const { popup, url, text } = await openInNewTab(detailBtn, 'popup-detail');
    check('학원 상세 버튼 → 새 탭 #/a/ACE-ENG', url.includes('#/a/ACE-ENG'), url);
    check('학원 상세 새 탭: 사이트 렌더', /에이스 영어학원/.test(text));
    await popup.close();
  }
} catch (e) {
  check('예외 없이 검증 완료', false, e.message);
} finally {
  check('콘솔 에러 0', errors.length === 0, errors.slice(0, 5).join(' || '));
  const report = {
    base: BASE,
    live: LIVE,
    ranAt: new Date().toISOString(),
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
    consoleErrors: errors,
  };
  fs.writeFileSync(`${OUT}/verify.json`, JSON.stringify(report, null, 2));
  console.log(`\n결과: ${report.passed} pass / ${report.failed} fail · 콘솔에러 ${errors.length}`);
  await browser.close();
  if (server) server.kill();
  if (report.failed > 0) process.exit(1);
}
