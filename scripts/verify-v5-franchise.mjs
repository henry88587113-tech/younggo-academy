/**
 * verify-v5-franchise.mjs — 가맹 신청 → 본사 승인 → 자동 사이트 생성 → 슬러그/도메인 설정 전 과정 실브라우저 검증.
 *
 * 확인 항목
 *  ① 본사 홈페이지 '가맹점 신청' → 학원명·원장님·주소·전화·이메일·희망코드 접수 → 접수번호 안내
 *  ② HQ '가맹신청 관리'에서 ✅ 승인 → 학원 사이트·임시 주소·원장님 계정 자동 생성 + 복사 가능
 *  ③ 생성된 학원 공개 사이트(#/a/{code})가 실제로 열림
 *  ④ 원장님 [홈페이지 관리 > 🌐 사이트 주소 · 도메인 설정]에서 슬러그 변경 → 새 주소 즉시 공개(이전 주소는 닫힘)
 *  ⑤ 개인 도메인 입력 → 본사 접수 상태 + CNAME 안내 / HQ 도메인 요청 목록에 표시
 *  전 구간 콘솔 에러 0 · 캡처 3장 저장
 *
 * 사용:
 *   PLAYWRIGHT_BROWSERS_PATH=/workspace/tools/pwbrowsers \
 *   LD_LIBRARY_PATH=/workspace/tools/browsersysroot/usr/lib/x86_64-linux-gnu:/workspace/tools/browsersysroot/lib/x86_64-linux-gnu \
 *   node scripts/verify-v5-franchise.mjs                     # 로컬 dist
 *   BASE=https://henry88587113-tech.github.io/younggo-academy node scripts/verify-v5-franchise.mjs   # 라이브
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4795);
const LIVE = !!process.env.BASE;
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports/verify-v5-franchise.json';
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/battlelingo/captures/younggo-academy';

fs.mkdirSync('/workspace/reports', { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

/** 실행마다 새 학원이 생기므로 고유 값으로 충돌을 피한다. */
const STAMP = String(Date.now()).slice(-5);
const APPLICANT = {
  academy_name: `가맹검증 영어학원 ${STAMP}`,
  owner_name: '박지훈',
  address: '서울특별시 마포구 월드컵북로 21, 3층',
  phone: '02-330-8811',
  email: `verify.owner.${STAMP}@playon-test.kr`,
  code: `verify-${STAMP}`,
};
const NEW_SLUG = `verify-new-${STAMP}`;
const DOMAIN = `verify-english-${STAMP}.kr`;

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
  viewport: { width: 1440, height: 1000 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try {
    // 첫 진입에서만 본사 역할로 시작한다.
    // (이후 원장님 콘솔 링크로 역할이 바뀌어도 새 문서에서 되돌리지 않는다)
    if (!localStorage.getItem('younggo_academy_demo_role_v1')) {
      localStorage.setItem('younggo_academy_demo_role_v1', 'hq');
    }
  } catch (e) {
    /* noop */
  }
});

const errors = [];
function watch(p, tag) {
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${tag}] ${m.text().slice(0, 300)}`);
  });
  p.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${String(e.message).slice(0, 300)}`));
  p.on('requestfailed', (r) => {
    const u = r.url();
    const reason = r.failure()?.errorText || '';
    // 페이지 전환으로 취소된 요청(ERR_ABORTED)은 오류로 보지 않는다.
    if (/ERR_ABORTED/.test(reason)) return;
    if (!/favicon|manifest|audio|\.ico/.test(u)) errors.push(`[${tag}] requestfailed ${u} (${reason})`);
  });
}

const page = await ctx.newPage();
watch(page, 'main');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function goto(route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(1800);
}

const shot = async (name) => {
  // 다이얼로그 열림 애니메이션이 끝난 뒤에 찍는다 (흐릿한 캡처 방지)
  await page.waitForTimeout(800);
  const p = `${SHOT_DIR}/${name}`;
  await page.screenshot({ path: p, fullPage: false });
  return p;
};

try {
  /* ───────────── ① 본사 홈 · 가맹점 신청 접수 ───────────── */
  await goto('/');
  await page.getByRole('button', { name: '가맹점 신청' }).first().click();
  const dialog = page.getByTestId('franchise-apply-dialog');
  await dialog.waitFor({ state: 'visible', timeout: 15000 });
  check('① 홈페이지 가맹점 신청 창 열림', true);

  await page.fill('#fa_academy_name', APPLICANT.academy_name);
  await page.fill('#fa_owner_name', APPLICANT.owner_name);
  await page.fill('#fa_address', APPLICANT.address);
  await page.fill('#fa_phone', APPLICANT.phone);
  await page.fill('#fa_email', APPLICANT.email);
  await page.fill('#fa_code', APPLICANT.code);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOT_DIR}/v5-apply.png`, fullPage: false });
  await page.getByRole('button', { name: /가맹점 신청 접수/ }).click();

  await dialog.getByText('가맹점 신청이 접수되었습니다').waitFor({ timeout: 20000 });
  const receiptText = await dialog.innerText();
  const receiptNo = (receiptText.match(/FQ-\d{8}-[0-9A-F]{4}/) || [])[0] || '';
  check('① 접수 완료 안내 + 접수번호', !!receiptNo, receiptNo);
  check('① 희망 주소(#/a/…) 안내', receiptText.includes(`#/a/${APPLICANT.code}`));
  await shot('v5-apply-done.png');
  await dialog.getByRole('button', { name: '확인' }).click();
  await page.waitForTimeout(500);

  /* ───────────── ② HQ 가신청 관리 · 승인 ───────────── */
  await goto('/hq/franchise-inquiries');
  await page.getByText('가맹신청 관리', { exact: false }).first().waitFor({ timeout: 20000 });
  await page.getByText(APPLICANT.academy_name).first().waitFor({ timeout: 20000 });
  check('② HQ 가맹신청 관리에 접수 건 표시', true);

  const row = page.locator('[data-testid="franchise-row-NEW"]', { hasText: APPLICANT.academy_name }).first();
  await row.getByTestId('approve-franchise').click();

  const resultDialog = page.getByTestId('franchise-approve-result');
  await resultDialog.waitFor({ state: 'visible', timeout: 30000 });
  const resultText = await resultDialog.innerText();

  const codeMatch = resultText.match(/#\/a\/([a-z0-9-]+)/);
  const approvedCode = codeMatch ? codeMatch[1] : '';
  check('② 승인 → 학원 사이트 자동 생성', resultText.includes('승인 완료'), approvedCode);
  check('② 공개 임시주소 표시', resultText.includes(`#/a/${APPLICANT.code}`), approvedCode);
  check('② 원장님 콘솔 링크 표시', resultText.includes(`#/academy/dashboard?academy=${APPLICANT.code}`));
  check('② 원장님 계정(이메일) 표시', resultText.includes(APPLICANT.email));
  check(
    '② 원클릭 복사 버튼 존재',
    (await resultDialog.getByRole('button', { name: /주소 복사/ }).count()) >= 2 &&
      (await resultDialog.getByRole('button', { name: /전체 복사/ }).count()) >= 1
  );
  await shot('v5-hq-approve.png');

  /* ───────────── ③ 생성된 학원 공개 사이트 ───────────── */
  const publicTab = await Promise.all([
    ctx.waitForEvent('page', { timeout: 20000 }).catch(() => null),
    resultDialog.getByRole('link', { name: /공개 사이트 열기/ }).click(),
  ]).then(([p]) => p);
  if (publicTab) {
    watch(publicTab, 'public');
    await publicTab.waitForLoadState('domcontentloaded');
    await publicTab.waitForTimeout(2500);
    const body = await publicTab.innerText('body');
    check('③ 생성된 공개 사이트 열림', body.includes(APPLICANT.academy_name), publicTab.url());
    check('③ 공개 사이트에 상담/연락 섹션', body.includes('상담'));
    await publicTab.screenshot({ path: `${SHOT_DIR}/v5-public-new.png`, fullPage: false });
    await publicTab.close();
  } else {
    check('③ 생성된 공개 사이트 열림', false, '새 탭이 열리지 않음');
  }

  /* ───────────── ④ 원장님 화면 · 슬러그 변경 ───────────── */
  await resultDialog.getByRole('link', { name: /원장님 화면으로 열기/ }).first().click();
  await page.waitForTimeout(4500); // 데모 역할 전환 → 새로고침
  const consoleBody = await page.innerText('body');
  check('④ 원장님 콘솔 진입(데모 역할 전환)', page.url().includes('/academy/dashboard'), page.url());
  check('④ 콘솔 헤더에 새 학원 이름', consoleBody.includes(APPLICANT.academy_name));

  await goto('/academy/website');
  await page.getByTestId('website-address-settings').waitFor({ timeout: 30000 });
  const addressText = await page.getByTestId('website-address-settings').innerText();
  check('④ 🌐 사이트 주소 · 도메인 설정 섹션', addressText.includes('🌐 사이트 주소 · 도메인 설정'));
  check('④ 현재 주소 표시', addressText.includes(`#/a/${APPLICANT.code}`));

  await page.getByTestId('slug-input').fill(NEW_SLUG);
  await page.getByTestId('slug-save').click();
  await page.waitForTimeout(2500);
  const afterSlug = await page.getByTestId('website-address-settings').innerText();
  check('④ 슬러그 저장 반영', afterSlug.includes(`#/a/${NEW_SLUG}`), NEW_SLUG);

  // 새 주소 공개 / 이전 주소 닫힘
  const newTab = await ctx.newPage();
  watch(newTab, 'new-slug');
  await newTab.goto(`${BASE}/#/a/${NEW_SLUG}`, { waitUntil: 'domcontentloaded' });
  await newTab.waitForTimeout(2500);
  const newBody = await newTab.innerText('body');
  check('④ 새 주소로 공개 사이트 열림', newBody.includes(APPLICANT.academy_name), `#/a/${NEW_SLUG}`);
  await newTab.screenshot({ path: `${SHOT_DIR}/v5-public-new-slug.png`, fullPage: false });

  await newTab.goto(`${BASE}/#/a/${APPLICANT.code}`, { waitUntil: 'domcontentloaded' });
  await newTab.waitForTimeout(2200);
  const oldBody = await newTab.innerText('body');
  check('④ 이전 주소는 더 이상 열리지 않음', oldBody.includes('해당 학원을 찾을 수 없습니다'), `#/a/${APPLICANT.code}`);
  await newTab.close();

  /* ───────────── ⑤ 개인 도메인 접수 ───────────── */
  await page.getByTestId('domain-input').fill(DOMAIN);
  await page.getByTestId('domain-save').click();
  await page.waitForTimeout(2000);
  const afterDomain = await page.getByTestId('website-address-settings').innerText();
  check('⑤ 도메인 접수 상태 표시', afterDomain.includes('본사 확인 중') && afterDomain.includes(DOMAIN));
  check('⑤ CNAME 안내 문구', afterDomain.includes('henry88587113-tech.github.io'));
  await page.getByText('CNAME 연결 안내 보기', { exact: false }).click();
  await page.waitForTimeout(600);
  const guideText = await page.getByTestId('website-address-settings').innerText();
  check('⑤ CNAME 4단계 가이드', guideText.includes('DNS 에 CNAME 추가') && guideText.includes('인증서'));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOT_DIR}/v5-domain-settings.png`, fullPage: false });

  // HQ 목록에서 도메인 요청 확인 (데모 세션을 다시 본사 관리자로)
  await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v1', 'hq'));
  await goto('/hq/franchise-inquiries');
  await page.waitForTimeout(1500);
  const hqBody = await page.innerText('body');
  check('⑤ HQ에 도메인 연결 요청 접수', hqBody.includes(DOMAIN) && hqBody.includes('본사 확인 중'), DOMAIN);

  // 승인된 신청 카드에 생성 정보 표시
  check('② 승인 완료 카드에 학원 주소 표시', hqBody.includes(APPLICANT.academy_name) && hqBody.includes(APPLICANT.code));

  // HQ 학원관리 목록에도 새 학원이 보이고, 슬러그 변경이 반영된다.
  await goto('/hq/academies');
  await page.waitForTimeout(1500);
  const listBody = await page.innerText('body');
  check('④ 학원관리 목록에 새 학원·바뀐 주소', listBody.includes(APPLICANT.academy_name) && listBody.includes(NEW_SLUG));
} catch (e) {
  check('예외 없이 전 과정 완료', false, String(e && e.message).slice(0, 300));
}

/* 콘솔 에러 */
check('콘솔 에러 0', errors.length === 0, errors.slice(0, 5).join(' | '));

const passed = results.filter((r) => r.ok).length;
const report = {
  base: BASE,
  live: LIVE,
  generated_at: new Date().toISOString(),
  applicant: APPLICANT,
  new_slug: NEW_SLUG,
  domain: DOMAIN,
  passed,
  total: results.length,
  results,
  console_errors: errors,
  captures: [
    `${SHOT_DIR}/v5-apply.png`,
    `${SHOT_DIR}/v5-hq-approve.png`,
    `${SHOT_DIR}/v5-domain-settings.png`,
  ],
};
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));

await browser.close();
if (server) server.kill();

console.log(`\n${passed}/${results.length} checks passed · ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
