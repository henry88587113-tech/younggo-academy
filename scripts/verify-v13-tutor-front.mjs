/**
 * verify-v13-tutor-front.mjs — V13 '👩‍🏫 사람 선생님 AI 실시간 대화' 전면 배치 검증.
 *
 * 검사
 *  1) 본사 홈(/#/) — 히어로 CTA + 히어로 바로 아래 전면 배너 + 사람 선생님 사진 → 클릭 시 #/intro/tutor
 *  2) 소개서(/#/intro) — 히어로 상단(첫 화면)에 튜터 CTA → 클릭 시 #/intro/tutor
 *  3) 가맹점 홈(/#/a/ACE-ENG) — 메인 상단 배너(사진·문구·버튼) → 클릭 시 #/intro/tutor?academy=에이스…
 *  4) 원장님이 #/academy/games 에서 AI 튜터를 끄면 가맹점 메인 배너가 숨는다(다시 켜면 나온다)
 *  5) 데스크톱 1440 · 모바일 390 콘솔 에러 0 · 가로 넘침 0
 *
 * 실행
 *   BASE=local node scripts/verify-v13-tutor-front.mjs   # 로컬 dist
 *   node scripts/verify-v13-tutor-front.mjs              # 라이브 URL
 * 캡처: /workspace/battlelingo/captures/younggo-academy/v13-main-tutor-*.png
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

let server = null;
let BASE_URL = LIVE;
if (LOCAL) {
  const root = path.resolve('dist');
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith('/younggo-academy')) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    let file = path.join(root, urlPath.replace('/younggo-academy', '') || '/index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  BASE_URL = `http://127.0.0.1:${server.address().port}/younggo-academy/`;
}
console.log('base:', BASE_URL);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch();

async function openPage({ width, height, isMobile = false }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    isMobile,
    hasTouch: isMobile,
  });
  const page = await ctx.newPage();
  const errors = [];
  const netErrors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text().slice(0, 240);
    if (/Failed to load resource/i.test(text)) netErrors.push(text);
    else errors.push(text);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 240)}`));
  page.on('response', (r) => {
    if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url().slice(0, 110)}`);
  });
  return { ctx, page, errors, netErrors };
}

const overflow = (page) =>
  page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

const hashHas = (page, part) =>
  page.waitForFunction((p) => window.location.hash.includes(p), part, { timeout: 15000 })
    .then(() => true)
    .catch(() => false);

const photoInfo = (page, selector) =>
  page.evaluate((sel) => {
    const img = document.querySelector(sel);
    if (!img) return null;
    return { src: img.getAttribute('src'), nw: img.naturalWidth, nh: img.naturalHeight, complete: img.complete };
  }, selector);

const networkLog = [];

/* ───────────── 1) 데스크톱: 본사 홈 + 소개서 + 가맹점 ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 1440, height: 900 });

  /* 본사 홈 */
  await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('[data-testid="hero-tutor-cta"]', { timeout: 40000 }).catch(() => {});
  const heroCta = page.locator('[data-testid="hero-tutor-cta"]').first();
  check('본사 홈: 히어로 CTA(AI 선생님 대화) 노출', await heroCta.isVisible().catch(() => false),
    (await heroCta.innerText().catch(() => '')).replace(/\n/g, ' '));

  const spotlight = page.locator('#ai-tutor').first();
  const spotlightSeen = await spotlight.waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  check('본사 홈: 히어로 바로 아래 전면 배너 노출', spotlightSeen);
  const spotText = spotlightSeen ? await spotlight.innerText() : '';
  check('본사 홈: 배너 문구(사람 선생님 AI 실시간 영어 대화)',
    /사람 선생님 AI/.test(spotText) && /실시간/.test(spotText),
    spotText.replace(/\n+/g, ' | ').slice(0, 110));

  await spotlight.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForFunction(() => {
    const img = document.querySelector('#ai-tutor img[alt*="Ava"]');
    return !!img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 20000 }).catch(() => {});
  const spotPhoto = await photoInfo(page, '#ai-tutor img[alt*="Ava"]');
  check('본사 홈: 사람 선생님 사진 로딩(1024×1536)',
    !!spotPhoto && spotPhoto.complete && spotPhoto.nw === 1024 && spotPhoto.nh === 1536,
    spotPhoto ? `${spotPhoto.src} · ${spotPhoto.nw}×${spotPhoto.nh}` : 'img 없음');

  await spotlight.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-home.png') });
  await spotlight.screenshot({ path: path.join(OUT, 'v13-main-tutor-home-banner.png') }).catch(() => {});

  await page.locator('[data-testid="home-tutor-cta"]').first().click();
  check('본사 홈: 배너 버튼 클릭 → #/intro/tutor 이동', await hashHas(page, '/intro/tutor'), page.url().split('#')[1]);
  check('본사 홈: 이동한 체험 화면에 사람 선생님 튜터 패널',
    await page.locator('[data-testid="ai-tutor-panel"]').first().isVisible({ timeout: 15000 }).catch(() => false));

  await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 60000 });
  await page.locator('[data-testid="hero-tutor-cta"]').first().waitFor({ timeout: 20000 }).catch(() => {});
  await page.locator('[data-testid="hero-tutor-cta"]').first().click();
  check('본사 홈: 히어로 CTA 클릭 → #/intro/tutor 이동', await hashHas(page, '/intro/tutor'), page.url().split('#')[1]);

  const wHome = await overflow(page);
  check('본사 홈: 가로 오버플로 0 (1440)', wHome.sw <= wHome.cw + 1, `${wHome.sw}/${wHome.cw}`);

  /* 소개서 */
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load', timeout: 60000 });
  const introCta = page.locator('[data-testid="intro-tutor-cta"]').first();
  const introSeen = await introCta.waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  check('소개서: 히어로 상단 튜터 CTA 노출', introSeen,
    (await introCta.innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 90));
  const introBox = introSeen ? await introCta.boundingBox() : null;
  check('소개서: 튜터 CTA가 첫 화면 안(가맹 신청 바로 아래)', !!introBox && introBox.y < 900,
    introBox ? `y=${Math.round(introBox.y)}` : 'box 없음');
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-intro.png') });
  await introCta.click();
  check('소개서: 튜터 CTA 클릭 → #/intro/tutor 이동', await hashHas(page, '/intro/tutor'), page.url().split('#')[1]);

  /* 가맹점 공개 홈 */
  await page.goto(`${BASE_URL}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
  const academyBanner = page.locator('#ai-tutor').first();
  const academySeen = await academyBanner.waitFor({ timeout: 45000 }).then(() => true).catch(() => false);
  check('가맹점(ACE-ENG): 메인 상단 튜터 배너 노출', academySeen);
  const academyText = academySeen ? await academyBanner.innerText() : '';
  check('가맹점: 배너 문구(원어민 AI 선생님 · 실시간 영어 프리토킹)',
    /원어민 AI 선생님/.test(academyText) && /프리토킹/.test(academyText),
    academyText.replace(/\n+/g, ' | ').slice(0, 120));
  await page.waitForFunction(() => {
    const img = document.querySelector('#ai-tutor img[alt*="Ava"]');
    return !!img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 20000 }).catch(() => {});
  const academyPhoto = await photoInfo(page, '#ai-tutor img[alt*="Ava"]');
  check('가맹점: 사람 선생님 사진 로딩',
    !!academyPhoto && academyPhoto.complete && academyPhoto.nw === 1024,
    academyPhoto ? `${academyPhoto.nw}×${academyPhoto.nh}` : 'img 없음');
  const academyCtaText = await page.locator('[data-testid="academy-tutor-cta"]').first().innerText().catch(() => '');
  check('가맹점: 버튼 문구(📞 지금 말로 대화해 보기)', /지금 말로 대화해 보기/.test(academyCtaText),
    academyCtaText.replace(/\n/g, ' '));
  const navTutor = await page.locator('[data-testid="academy-nav-tutor"]').first().isVisible().catch(() => false);
  check('가맹점: 상단 메뉴에 AI 튜터 링크', navTutor);

  await academyBanner.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-academy.png') });
  await academyBanner.screenshot({ path: path.join(OUT, 'v13-main-tutor-academy-banner.png') }).catch(() => {});

  await page.locator('[data-testid="academy-tutor-cta"]').first().click();
  const movedAcademy = await hashHas(page, '/intro/tutor');
  const urlNow = page.url();
  check('가맹점: 버튼 클릭 → #/intro/tutor 이동', movedAcademy, urlNow.split('#')[1]);
  check('가맹점: 이동 시 학원 이름 전달(?academy=에이스)', /academy=/.test(urlNow) && /%EC%97%90%EC%9D%B4%EC%8A%A4|에이스/.test(urlNow),
    urlNow.split('?')[1] || '');
  const tutorTitle = await page.locator('h1').first().innerText().catch(() => '');
  check('가맹점: 체험 화면 제목에 학원 이름', /에이스/.test(tutorTitle), tutorTitle);

  const wAcademy = await overflow(page);
  check('가맹점: 가로 오버플로 0 (1440)', wAcademy.sw <= wAcademy.cw + 1, `${wAcademy.sw}/${wAcademy.cw}`);

  check('데스크톱: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  networkLog.push(...netErrors);
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 3).join(' | ')}` : ''}`);
  await ctx.close();
}

/* ───────────── 2) 원장님 OFF → 가맹점 배너 숨김 ───────────── */
{
  const { ctx, page, errors } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('button[title*="데모 역할"], button[title="데모 역할"]').first().click().catch(() => {});
  await page.getByRole('button', { name: /학원 원장/ }).first().click().catch(() => {});
  await page.waitForTimeout(2500);

  await page.goto(`${BASE_URL}#/academy/games`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(3500);
  const toggle = page.locator('[aria-label="AI 아바타 튜터 사용 여부"]').first();
  const toggleSeen = await toggle.waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
  check('원장님 콘솔: AI 튜터 ON/OFF 스위치 확인', toggleSeen, page.url().split('#')[1]);

  if (toggleSeen) {
    const wasOn = await toggle.getAttribute('aria-checked').catch(() => null);
    if (wasOn === 'true') await toggle.click();
    await page.waitForTimeout(800);
    const stored = await page.evaluate(() => window.localStorage.getItem('playon_ai_tutor_settings_v1'));
    check('원장님 콘솔: 스위치 OFF 저장', !!stored && /false/.test(stored), (stored || '').slice(0, 80));

    await page.goto(`${BASE_URL}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(5000);
    const hidden = !(await page.locator('#ai-tutor').first().isVisible().catch(() => false));
    check('가맹점: 원장님 OFF → 메인 튜터 배너 숨김', hidden,
      `#/a/ACE-ENG · tutor_section=${hidden ? '없음' : '보임'}`);

    // 원상 복구(다시 ON) 후 배너가 돌아오는지 확인
    await page.goto(`${BASE_URL}#/academy/games`, { waitUntil: 'load', timeout: 90000 });
    await page.waitForTimeout(3000);
    const toggle2 = page.locator('[aria-label="AI 아바타 튜터 사용 여부"]').first();
    if (await toggle2.isVisible().catch(() => false)) await toggle2.click();
    await page.waitForTimeout(600);
    await page.goto(`${BASE_URL}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
    await page.locator('#ai-tutor').first().waitFor({ timeout: 45000 }).catch(() => {});
    const back = await page.locator('#ai-tutor').first().isVisible().catch(() => false);
    check('가맹점: 원장님 다시 ON → 배너 복귀', back);
  }
  check('OFF/ON 흐름 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* ───────────── 3) 모바일 390 ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage({ width: 390, height: 844, isMobile: true });

  await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 90000 });
  const spot = page.locator('#ai-tutor').first();
  const spotSeen = await spot.waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  check('모바일 390: 본사 홈 튜터 배너 노출', spotSeen);
  const heroCtaSeen = await page.locator('[data-testid="hero-tutor-cta"]').first().isVisible().catch(() => false);
  check('모바일 390: 히어로 CTA 노출', heroCtaSeen);
  const w1 = await overflow(page);
  check('모바일 390: 본사 홈 가로 오버플로 0', w1.sw <= w1.cw + 1, `${w1.sw}/${w1.cw}`);
  await spot.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-home-mobile.png') });
  await page.locator('[data-testid="home-tutor-cta"]').first().click();
  check('모바일 390: 배너 버튼 → #/intro/tutor', await hashHas(page, '/intro/tutor'), page.url().split('#')[1]);

  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load', timeout: 60000 });
  const introCta = page.locator('[data-testid="intro-tutor-cta"]').first();
  check('모바일 390: 소개서 튜터 CTA 노출', await introCta.isVisible({ timeout: 20000 }).catch(() => false));
  const w2 = await overflow(page);
  check('모바일 390: 소개서 가로 오버플로 0', w2.sw <= w2.cw + 1, `${w2.sw}/${w2.cw}`);
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-intro-mobile.png') });

  await page.goto(`${BASE_URL}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
  const banner = page.locator('#ai-tutor').first();
  const bannerSeen = await banner.waitFor({ timeout: 45000 }).then(() => true).catch(() => false);
  check('모바일 390: 가맹점 튜터 배너 노출', bannerSeen);
  await banner.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'v13-main-tutor-academy-mobile.png') });
  const w3 = await overflow(page);
  check('모바일 390: 가맹점 가로 오버플로 0', w3.sw <= w3.cw + 1, `${w3.sw}/${w3.cw}`);
  await page.locator('[data-testid="academy-tutor-cta"]').first().click();
  check('모바일 390: 가맹점 버튼 → #/intro/tutor', await hashHas(page, '/intro/tutor'), page.url().split('#')[1]);

  check('모바일 390: 앱 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  networkLog.push(...netErrors);
  console.log(`     네트워크 오류 ${netErrors.length}건${netErrors.length ? ` — ${netErrors.slice(0, 3).join(' | ')}` : ''}`);
  await ctx.close();
}

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(
  path.join(OUT, 'v13-main-tutor-report.json'),
  JSON.stringify({ base: BASE_URL, results, net_errors: networkLog }, null, 2)
);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  failed.forEach((f) => console.log(` - ${f.name} ${f.detail}`));
  process.exitCode = 1;
}
