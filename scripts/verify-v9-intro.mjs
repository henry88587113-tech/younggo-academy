/**
 * verify-v9-intro.mjs — 학원 관계자용 원페이지 소개서(#/intro) 실화면 검증.
 *
 * 검사
 *  1) 데스크톱 1440×900 / 모바일 390×844 렌더 + 가로 오버플로 0 + 콘솔 에러 0
 *  2) 큰 CTA 4종 실제 클릭 이동 (본사 홈 · 모범 가맹점 · 사람 선생님 튜터 · 가맹 신청 창)
 *  3) `/?apply=1` 로 들어와도 가맹 신청 창이 바로 열리는지
 *  4) 카톡 미리보기 OG 태그(제목·이미지 200) 확인
 *  5) 소개서 화면에 DEMO 역할 배지가 뜨지 않는지
 *
 * 실행 (로컬 dist):  BASE=local node scripts/verify-v9-intro.mjs
 * 실행 (라이브):     node scripts/verify-v9-intro.mjs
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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  return { ctx, page, errors };
}

const overflow = (page) =>
  page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));

/* ───────────── 1) 데스크톱 ───────────── */
{
  const { ctx, page, errors } = await openPage({ width: 1440, height: 900 });
  const t0 = Date.now();
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('h1', { hasText: '외우기 싫어하는 학생도' }).first().waitFor({ timeout: 30000 });
  const firstPaint = Date.now() - t0;
  await page.waitForTimeout(600);

  const text = await page.evaluate(() => document.body.innerText);
  check('데스크톱: 소개서 첫 화면 표시 시간', firstPaint < 15000, `${(firstPaint / 1000).toFixed(1)}s`);
  check('데스크톱: 핵심 메시지 노출', text.includes('외우기 싫어하는 학생도') && text.includes('PLAYON'));
  check('데스크톱: 5대 고충 카드 5개', ['결석·보강 지옥 해결', '학부모 소통 · 이탈 방어', '8종 게임 218문항 & 사람 선생님 AI 튜터', '우리 학원만의 홈페이지 · 전용 앱', '원장님 AI 비서 & 수강료 정산'].every((t) => text.includes(t)));
  check('데스크톱: 실서버 배지', text.includes('Cloud Firestore 실서버 가동 중'));
  check('데스크톱: CTA 라벨', ['본사 공식 홈페이지 들어가기', '모범 가맹점(에이스 영어학원) 직접 체험', '사람 선생님 AI 튜터 체험', '게임 2분 체험하기', '무료 가맹점 신청하기'].every((t) => text.includes(t)));
  check('데스크톱: DEMO 배지 숨김', !(await page.locator('text=DEMO').first().isVisible().catch(() => false)));

  const w = await overflow(page);
  check('데스크톱: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('데스크톱: 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));

  await page.screenshot({ path: path.join(OUT, 'v9-intro-desktop.png') });
  await page.screenshot({ path: path.join(OUT, 'v9-intro-desktop-full.png'), fullPage: true });
  await ctx.close();
}

/* ───────────── 2) 모바일 ───────────── */
{
  const { ctx, page, errors } = await openPage({ width: 390, height: 844, isMobile: true });
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('h1', { hasText: '외우기 싫어하는 학생도' }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);

  const w = await overflow(page);
  check('모바일 390: 가로 오버플로 0', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('모바일 390: 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));

  const btn = page.locator('button', { hasText: '무료 가맹점 신청하기' }).first();
  check('모바일 390: 신청 버튼 화면 폭 안', (await btn.boundingBox())?.width <= 390);

  await page.screenshot({ path: path.join(OUT, 'v9-intro-mobile.png') });
  await page.screenshot({ path: path.join(OUT, 'v9-intro-mobile-full.png'), fullPage: true });
  await ctx.close();
}

/* ───────────── 3) CTA 클릭 이동 ───────────── */
{
  const { ctx, page, errors } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(2500);

  // ① 본사 공식 홈페이지
  await page.locator('a', { hasText: '본사 공식 홈페이지 들어가기' }).first().click();
  await page.waitForTimeout(1500);
  check('CTA① 본사 홈 이동', page.url().endsWith('#/'), page.url().split('#')[1]);
  const homeText = await page.evaluate(() => document.body.innerText);
  check('CTA① 본사 홈 내용 렌더', homeText.includes('가맹점 신청') && homeText.length > 200);

  // ② 모범 가맹점
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.locator('a', { hasText: '모범 가맹점(에이스 영어학원) 직접 체험' }).first().click();
  await page.waitForTimeout(4000);
  check('CTA② 모범 가맹점 이동', page.url().includes('#/a/ACE-ENG'), page.url().split('#')[1]);
  const aceText = await page.evaluate(() => document.body.innerText);
  check('CTA② 모범 가맹점 내용 렌더', aceText.includes('에이스') && aceText.length > 300, `${aceText.length}자`);

  // ③ 사람 선생님 AI 튜터
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.locator('a', { hasText: '사람 선생님 AI 튜터 체험' }).first().click();
  await page.waitForTimeout(3500);
  check('CTA③ 사람 선생님 튜터 이동', page.url().includes('#/intro/tutor'), page.url().split('#')[1]);
  const tutorText = await page.evaluate(() => document.body.innerText);
  check('CTA③ 튜터 화면 렌더', tutorText.includes('사람 선생님 AI 튜터'), `${tutorText.length}자`);
  await page.screenshot({ path: path.join(OUT, 'v9-intro-tutor.png') });

  // ④ 무료 가맹점 신청 → 신청 창
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.locator('button', { hasText: '무료 가맹점 신청하기' }).first().click();
  await page.waitForTimeout(900);
  const dialog = page.locator('[role="dialog"]').first();
  check('CTA④ 가맹 신청 창 열림', await dialog.isVisible().catch(() => false));
  const dialogText = await dialog.innerText().catch(() => '');
  check('CTA④ 신청 폼 내용', dialogText.includes('가맹점') && dialogText.includes('학원 정보'), dialogText.slice(0, 40).replace(/\n/g, ' '));
  await page.screenshot({ path: path.join(OUT, 'v9-intro-apply-dialog.png') });
  await page.keyboard.press('Escape').catch(() => {});

  // ⑤ 게임 체험(공개)
  await page.goto(`${BASE_URL}#/intro`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.locator('a', { hasText: '게임 2분 체험하기' }).first().click();
  await page.waitForTimeout(2500);
  check('CTA⑤ 게임 체험 이동', page.url().includes('#/demo'), page.url().split('#')[1]);
  const demoText = await page.evaluate(() => document.body.innerText);
  check('CTA⑤ 게임 체험 내용 렌더', demoText.includes('게임 체험'), `${demoText.length}자`);

  check('CTA 검증 중 콘솔 에러 0', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* ───────────── 4) /?apply=1 바로 열기 ───────────── */
{
  const { ctx, page } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}#/?apply=1`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(4000);
  const dialog = page.locator('[role="dialog"]').first();
  check('본사 홈 /?apply=1 → 신청 창', await dialog.isVisible().catch(() => false));
  await ctx.close();
}

/* ───────────── 5) OG 태그 + 이미지 ───────────── */
{
  const { ctx, page } = await openPage({ width: 1200, height: 800 });
  const res = await page.goto(`${BASE_URL}`, { waitUntil: 'load', timeout: 90000 });
  const html = await res.text();
  check('OG: og:title', /property="og:title"/.test(html));
  check('OG: og:image 절대주소', /property="og:image" content="https:\/\/henry88587113-tech\.github\.io\/younggo-academy\/og-playon-intro\.png"/.test(html));
  const imgRes = await page.goto(`${BASE_URL}og-playon-intro.png`);
  check('OG 이미지 응답 200', imgRes?.status() === 200, `status ${imgRes?.status()}`);
  await ctx.close();
}

await browser.close();
if (server) server.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join(', '));
  process.exit(1);
}
