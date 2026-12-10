/**
 * verify-v4-templates.mjs — 10종 템플릿 · 로고 업로드 · 앱 아이콘 반영 실제 Chromium 검증.
 *
 * 확인 항목
 *  1) 원장 홈페이지 관리: 템플릿 카드 10개, 클릭 한 번으로 적용·저장(토스트)
 *  2) 적용한 테마가 공개 사이트에 실제로 반영 (HUD → 로열 골드)
 *  3) 로고 파일 업로드 → 256px PNG 미리보기 → 저장 → 공개 사이트 헤더 로고/매니페스트 아이콘
 *     + 학생 홈 사이드바 로고 + 학원정보 로고까지 같은 값
 *  4) 전 구간 콘솔 에러 0
 *
 * 사용
 *   PLAYWRIGHT_BROWSERS_PATH=/workspace/tools/pwbrowsers LD_LIBRARY_PATH=... \
 *   node scripts/verify-v4-templates.mjs                 # 로컬 dist
 *   BASE=https://henry88587113-tech.github.io/younggo-academy node scripts/verify-v4-templates.mjs
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4797);
const LIVE = !!process.env.BASE;
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports/v4-verify';
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/battlelingo/captures/younggo-academy';
const LOGO = process.env.LOGO || '/workspace/tmp/ace-logo-test.png';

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
  viewport: { width: 1440, height: 1000 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v1', 'owner'); } catch (e) { /* noop */ }
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 240)}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 240)}`));
page.on('requestfailed', (r) => {
  const u = r.url();
  if (!/favicon|manifest|audio|\.ico/.test(u)) errors.push(`[requestfailed] ${u}`);
});

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function goto(route, wait = 2500) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(wait);
}

async function setRole(role, route) {
  await page.evaluate((r) => localStorage.setItem('younggo_academy_demo_role_v1', r), role);
  await goto(route, 2600);
}

try {
  /* ---------- 1. 템플릿 10종 ---------- */
  await goto('/academy/website', 3200);
  const cards = page.locator('button[data-template]');
  const count = await cards.count();
  check('홈페이지 관리: 템플릿 카드 10개', count === 10, `${count}개`);

  const names = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('data-template')));
  check('템플릿 id 01~10', ['TEMPLATE-01', 'TEMPLATE-02', 'TEMPLATE-03', 'TEMPLATE-04', 'TEMPLATE-05', 'TEMPLATE-06', 'TEMPLATE-07', 'TEMPLATE-08', 'TEMPLATE-09', 'TEMPLATE-10'].every((id) => names.includes(id)), names.join(','));

  // 필수 캡처 1 — 템플릿 10종 갤러리 (제목 + 카드 10개)
  const gallery = page.locator('button[data-template]').first().locator('xpath=..');
  await page.locator('text=홈페이지 템플릿 10종').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  // 화면을 길게 잡아 제목 + 10장이 한 장에 들어오게 촬영
  await page.setViewportSize({ width: 1440, height: 1560 });
  await page.locator('text=홈페이지 템플릿 10종').first().scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    document.querySelectorAll('.sticky').forEach((el) => { el.style.visibility = 'hidden'; });
    const h = document.querySelector('h1');
    if (h) h.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOT_DIR}/v4-templates-10.png` });
  await page.screenshot({ path: `${OUT}/owner-website-top.png` });
  await page.evaluate(() => {
    document.querySelectorAll('.sticky').forEach((el) => { el.style.visibility = ''; });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });

  /* ---------- 2. 클릭 한 번 적용·저장 ---------- */
  await page.locator('button[data-template="TEMPLATE-02"]').click();
  await page.waitForTimeout(1600);
  const hudToast = await page.getByText('다크 전술 HUD 템플릿을 적용했습니다.').count();
  check('클릭 → 다크 전술 HUD 적용 토스트', hudToast > 0);

  await goto('/a/ACE-ENG', 2600);
  check('공개 사이트: HUD 히어로 반영', (await page.getByText('MISSION // ACE-ENG').count()) > 0);

  await goto('/academy/website', 3000);
  await page.locator('button[data-template="TEMPLATE-03"]').click();
  await page.waitForTimeout(1600);
  check('클릭 → 로열 골드 적용 토스트', (await page.getByText('로열 골드 템플릿을 적용했습니다.').count()) > 0);

  await goto('/a/ACE-ENG', 2800);
  check('공개 사이트: 로열 골드 히어로 반영', (await page.getByText('EST. ACADEMY').count()) > 0);

  /* ---------- 3. 로고 업로드 ---------- */
  await goto('/academy/website', 3000);
  const fileInput = page.locator('input[type=file]').first();
  await fileInput.setInputFiles(LOGO);
  await page.waitForTimeout(1800);

  const preview = page.locator('img[alt="학원 로고 (상단) 미리보기"]').first();
  const previewSrc = (await preview.count()) ? await preview.getAttribute('src') : '';
  check('로고 업로드 → 미리보기 표시', String(previewSrc).startsWith('data:image/png'));
  const previewSize = (await preview.count())
    ? await preview.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }))
    : { w: 0, h: 0 };
  check('로고 자동 축소 256×256 PNG', previewSize.w === 256 && previewSize.h === 256, `${previewSize.w}×${previewSize.h}`);

  // 저장
  const saveBtn = page.getByRole('button', { name: '저장', exact: true }).last();
  await saveBtn.click();
  await page.waitForTimeout(1800);
  check('로고 저장 토스트', (await page.getByText('저장되었습니다.').count()) > 0);

  const saved = await page.evaluate(() => {
    // 시드 버전이 올라가도 동작하도록 현재 DB 키를 찾는다.
    const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_academy_demo_db_v'));
    const raw = key ? localStorage.getItem(key) : null;
    if (!raw) return null;
    const db = JSON.parse(raw);
    const cfg = db.AcademySiteConfig.find((c) => c.academy_id === 'acm_ace');
    const acm = db.Academy.find((a) => a.id === 'acm_ace');
    return { cfgLogo: cfg?.logo_url?.slice(0, 30), academyLogo: acm?.logo_url?.slice(0, 30) };
  });
  check('AcademySiteConfig 저장됨', String(saved?.cfgLogo).startsWith('data:image/png'));
  check('Academy 엔티티에도 로고 동기화', String(saved?.academyLogo).startsWith('data:image/png'));

  /* ---------- 4. 반영 확인 ---------- */
  await goto('/a/ACE-ENG', 2800);
  const headerLogo = await page.locator('header img').first().getAttribute('src').catch(() => '');
  check('공개 사이트 헤더 로고 반영', String(headerLogo).startsWith('data:image/png'));

  // 테마 위에서도 체험 모달이 동작하는지 (히어로 CTA · 게임 카드 레벨)
  await page.getByRole('button', { name: /레벨 무료 체험/ }).first().click();
  await page.waitForTimeout(1300);
  check('히어로 레벨 무료 체험 → 진단 모달', (await page.getByRole('dialog').count()) > 0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  if (await page.locator('#games').count()) {
    await page.locator('#games').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.locator('#games button', { hasText: '고등' }).first().click();
    await page.waitForTimeout(1200);
    check('게임 카드 레벨 클릭 → 진단 모달', (await page.getByRole('dialog').count()) > 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // 필수 캡처 2 — 럭셔리 테마(로열 골드) + 업로드 로고가 반영된 공개 사이트
  await page.waitForTimeout(2200); // 토스트가 사라진 뒤 촬영
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOT_DIR}/v4-luxury-theme.png` });

  const manifest = await page.evaluate(async () => {
    const link = document.getElementById('academy-dynamic-manifest');
    if (!link) return null;
    try {
      const res = await fetch(link.getAttribute('href'));
      return await res.json();
    } catch (e) {
      return { error: String(e) };
    }
  });
  check('PWA 매니페스트 생성', !!manifest && !manifest.error, manifest?.error || '');
  check('앱 이름에 학원명', String(manifest?.name || '').includes('에이스 영어학원'), manifest?.name || '');
  check('앱 아이콘 = 업로드 로고', String(manifest?.icons?.[0]?.src || '').startsWith('data:image/png'), manifest?.icons?.[0]?.sizes || '');
  const appleIcon = await page.evaluate(() => document.getElementById('academy-dynamic-apple-icon')?.getAttribute('href') || '');
  check('iOS 홈 화면 아이콘도 같은 로고', String(appleIcon).startsWith('data:image/png'));

  await setRole('student', '/student/home');
  const sidebarLogo = await page.locator('aside img').first().getAttribute('src').catch(() => '');
  check('학생 홈 사이드바 로고 반영', String(sidebarLogo).startsWith('data:image/png'));
  const studentBanner = await page.getByText('우리 학원 앱 설치하기').count();
  check('학생 홈 상단 앱 설치 배너', studentBanner > 0);
  await page.screenshot({ path: `${OUT}/student-home-install.png` });

  await setRole('owner', '/academy/profile');
  const profileLogo = await page.locator('img').first().getAttribute('src').catch(() => '');
  check('학원정보 화면 로고 반영', String(profileLogo).startsWith('data:image/png'));

  await goto('/academy/dashboard', 2800);
  const dashLogo = await page.locator('header img').first().getAttribute('src').catch(() => '');
  check('원장 대시보드 상단 로고 반영', String(dashLogo).startsWith('data:image/png'));

  /* ---------- 5. 초기화 버튼 ---------- */
  await goto('/academy/website', 3000);
  const reset = page.getByRole('button', { name: /기본 이니셜로 초기화/ }).first();
  const hasReset = (await reset.count()) > 0;
  check('초기화 버튼 노출', hasReset);
  if (hasReset) {
    await reset.click();
    await page.waitForTimeout(600);
    const afterReset = await page.locator('img[alt="학원 로고 (상단) 미리보기"]').count();
    check('초기화 → 로고 미리보기 사라짐', afterReset === 0);
    // 원상 복구(로고 다시 업로드 + 저장)
    await page.locator('input[type=file]').first().setInputFiles(LOGO);
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: '저장', exact: true }).last().click();
    await page.waitForTimeout(1600);
    const restored = await page.locator('img[alt="학원 로고 (상단) 미리보기"]').count();
    check('로고 재업로드·저장 복구', restored > 0);
  }
} catch (e) {
  check('예외 없이 검증 완료', false, e.message);
} finally {
  check('콘솔 에러 0', errors.length === 0, errors.slice(0, 4).join(' || '));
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
