/**
 * verify-v6-ai-tutor.mjs — V6 AI 아바타 영어 튜터 라이브 검증 + 캡처
 *
 * 검증 항목
 *  1) 학생 메뉴(사이드바)에 "AI 아바타 튜터"가 있고, 눌러서 /student/tutor 로 진입한다.
 *  2) 3D 아바타(또는 SVG 폴백)가 실제로 렌더링된다.
 *  3) 문법 오류 문장("I goed to school yesterday.")을 보내면
 *     교정 카드(I went to school yesterday. + 불규칙 동사 설명)와 아바타 응답이 나온다.
 *  4) 모범 가맹점 공개 사이트(/a/ACE-ENG) 체험 섹션의 AI 튜터 카드 → 다이얼로그에서 대화된다.
 *  5) 원장님 게임관리에 프리미엄 ON/OFF 토글 + 미리보기가 있다.
 *  6) 콘솔 에러 0.
 *
 * 실행 (로컬 dist):
 *   BASE=local node scripts/verify-v6-ai-tutor.mjs
 * 실행 (라이브):
 *   node scripts/verify-v6-ai-tutor.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const LOCAL = process.env.BASE === 'local';
fs.mkdirSync(OUT, { recursive: true });

let server = null;
let BASE_URL = LIVE;

if (LOCAL) {
  const root = path.resolve('dist');
  const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json',
  };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith('/younggo-academy')) { res.writeHead(404); res.end('nf'); return; }
    let rel = urlPath.slice('/younggo-academy'.length);
    if (rel === '' || rel === '/') rel = '/index.html';
    const filePath = path.join(root, rel);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(root, '404.html')));
  });
  await new Promise((r) => server.listen(4192, '127.0.0.1', r));
  BASE_URL = 'http://127.0.0.1:4192/younggo-academy/';
}

const results = [];
const errors = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  if (!ok) console.log(`FAIL ${name} ${detail}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1360, height: 960 }, deviceScaleFactor: 1.5, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await context.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v1', 'student');
  } catch (e) { /* noop */ }
});
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));

const bodyText = () => page.evaluate(() => document.body.innerText);

/* 1) 학생 홈 → 사이드바 메뉴로 AI 튜터 진입 */
await page.goto(`${BASE_URL}#/student/home`, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('[data-testid="student-ai-tutor-card"]', { timeout: 60000 });
check('학생 홈에 AI 아바타 튜터 카드', true);

const menu = page.getByRole('link', { name: /AI 아바타 튜터/ }).first();
check('학생 사이드바 메뉴 노출', (await menu.count()) > 0);
await menu.click();
await page.waitForURL(/#\/student\/tutor/, { timeout: 30000 });
await page.waitForSelector('[data-testid="ai-tutor-panel"]', { timeout: 30000 });
await page.waitForTimeout(3500);

/* 2) 아바타 렌더링 */
const avatar = await page.evaluate(() => {
  const host = document.querySelector('[data-avatar-mode]');
  const canvas = document.querySelector('canvas[data-testid="tutor-avatar-canvas"]');
  const svg = document.querySelector('[data-testid="tutor-avatar-svg"]');
  return {
    mode: host?.getAttribute('data-avatar-mode') || 'none',
    canvas: !!canvas,
    canvasSize: canvas ? [canvas.width, canvas.height] : null,
    svg: !!svg,
  };
});
check('아바타 렌더링(3D 또는 SVG 폴백)', avatar.mode === '3d' ? avatar.canvas && avatar.canvasSize?.[0] > 0 : avatar.svg, JSON.stringify(avatar));

await page.screenshot({ path: `${OUT}/v6-ai-tutor.png`, fullPage: false });

/* 2-2) 3D 청크를 막았을 때 SVG 폴백 + 콘솔 에러 0 */
const fbCtx = await browser.newContext({ viewport: { width: 1200, height: 900 }, locale: 'ko-KR' });
await fbCtx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v1', 'student'); } catch (e) { /* noop */ }
});
const fb = await fbCtx.newPage();
const fbErrors = [];
fb.on('console', (m) => { if (m.type() === 'error') fbErrors.push(m.text().slice(0, 200)); });
fb.on('pageerror', (e) => fbErrors.push(`pageerror: ${e.message.slice(0, 200)}`));
await fb.route('**/three.module-*.js', (route) => route.abort());
await fb.goto(`${BASE_URL}#/student/tutor`, { waitUntil: 'load', timeout: 120000 });
await fb.waitForSelector('[data-avatar-mode="svg"]', { timeout: 60000 }).catch(() => {});
await fb.waitForTimeout(1500);
const fbState = await fb.evaluate(() => {
  const host = document.querySelector('[data-avatar-mode]');
  return {
    mode: host?.getAttribute('data-avatar-mode') || 'none',
    svg: !!document.querySelector('[data-testid="tutor-avatar-svg"]'),
    panel: !!document.querySelector('[data-testid="ai-tutor-panel"]'),
  };
});
check('3D 로드 실패 시 SVG 폴백', fbState.mode === 'svg' && fbState.svg && fbState.panel, JSON.stringify(fbState));
// 3D 청크를 일부러 끊었으므로 브라우저의 네트워크 실패 로그는 제외하고, 앱 오류만 본다.
const fbAppErrors = fbErrors.filter((e) => !/Failed to load resource/.test(e));
check('폴백 화면 앱 콘솔 에러 0', fbAppErrors.length === 0, `app=${fbAppErrors.join(' | ')} / net=${fbErrors.filter((e) => /Failed to load resource/.test(e)).length}건(의도적 차단)`);
await fb.screenshot({ path: `${OUT}/v6-ai-tutor-svg-fallback.png` });
await fbCtx.close();

/* 3) 문법 오류 문장 → 교정 카드 + 아바타 응답 */
await page.fill('[data-testid="tutor-input"]', 'I goed to school yesterday.');
await page.click('[data-testid="tutor-send"]');
const sawSpeaking = await page.waitForFunction(() => document.body.innerText.includes('말하는 중'), null, { timeout: 8000 }).then(() => true).catch(() => false);
await page.waitForSelector('[data-testid="correction-card"]', { timeout: 20000 });
await page.waitForTimeout(700);

const correction = await page.evaluate(() => {
  const card = document.querySelector('[data-testid="correction-card"]');
  const panel = document.querySelector('[data-testid="ai-tutor-panel"]');
  return { card: card?.innerText || '', panel: panel?.innerText || '' };
});
check('교정 카드: I went to school yesterday.', correction.card.includes('I went to school yesterday'), correction.card.slice(0, 160));
check('교정 이유 표시(불규칙 동사)', /불규칙 동사/.test(correction.card));
check('튜터 영어 응답 표시', /Nice to meet you|goes|school|Great|Good/.test(correction.panel));
check('아바타 발화 상태 표시(립싱크 동작 중)', sawSpeaking, String(sawSpeaking));

await page.screenshot({ path: `${OUT}/v6-ai-tutor-correction.png`, fullPage: false });

/* 3-2) 원장님이 끈 상태에서 학생이 직접 들어오면 안내 */
await page.evaluate(() => {
  localStorage.setItem('playon_ai_tutor_settings_v1', JSON.stringify({ acm_ace: false }));
});
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(2500);
const offText = await bodyText();
check('OFF 상태 안내 문구', offText.includes('AI 아바타 튜터가 꺼져 있어요'), offText.slice(0, 120));
await page.evaluate(() => {
  localStorage.setItem('playon_ai_tutor_settings_v1', JSON.stringify({ acm_ace: true }));
});
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(2000);

/* 4) 공개 사이트 체험 섹션 */
const pub = await context.newPage();
pub.on('console', (m) => { if (m.type() === 'error') errors.push(`[public] ${m.text().slice(0, 300)}`); });
pub.on('pageerror', (e) => errors.push(`[public pageerror] ${e.message.slice(0, 300)}`));
await pub.goto(`${BASE_URL}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 120000 });
await pub.waitForSelector('[data-testid="public-ai-tutor-card"]', { timeout: 60000 });
check('공개 사이트 체험 섹션에 AI 튜터 카드', true, '');
await pub.locator('[data-testid="public-ai-tutor-card"]').scrollIntoViewIfNeeded();
await pub.waitForTimeout(600);
await pub.locator('[data-testid="public-ai-tutor-card"]').click();
await pub.waitForSelector('[data-testid="ai-tutor-panel"]', { timeout: 20000 });
await pub.waitForTimeout(2500);
check('공개 사이트 AI 튜터 다이얼로그 열림', true);
await pub.fill('[data-testid="tutor-input"]', 'I have 13 years old');
await pub.click('[data-testid="tutor-send"]');
await pub.waitForSelector('[data-testid="correction-card"]', { timeout: 20000 });
const pubCard = await pub.evaluate(() => document.querySelector('[data-testid="correction-card"]')?.innerText || '');
check('공개 사이트에서도 교정 동작(I am 13 years old)', pubCard.includes('I am 13 years old'), pubCard.slice(0, 120));
await pub.waitForTimeout(800);
await pub.screenshot({ path: `${OUT}/v6-ai-tutor-public.png` });

/* 5) 원장님 게임관리 — 프리미엄 토글 + 미리보기 */
const ownerCtx = await browser.newContext({ viewport: { width: 1360, height: 960 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ownerCtx.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v1', 'owner');
  } catch (e) { /* noop */ }
});
const owner = await ownerCtx.newPage();
owner.on('client_credentials', () => {});
owner.on('console', (m) => { if (m.type() === 'error') errors.push(`[owner] ${m.text().slice(0, 300)}`); });
owner.on('pageerror', (e) => errors.push(`[owner pageerror] ${e.message.slice(0, 300)}`));
await owner.goto(`${BASE_URL}#/academy/games`, { waitUntil: 'load', timeout: 120000 });
await owner.waitForSelector('[data-testid="academy-ai-tutor-card"]', { timeout: 60000 });
check('원장님 게임관리에 프리미엄 AI 튜터 카드', true);
const toggle = owner.locator('[data-testid="academy-ai-tutor-card"] [role="switch"]').first();
check('프리미엄 ON/OFF 토글 존재', (await toggle.count()) > 0);
await owner.getByRole('button', { name: /미리보기/ }).first().click();
await owner.waitForSelector('[data-testid="ai-tutor-panel"]', { timeout: 20000 });
await owner.waitForTimeout(2000);
check('원장님 미리보기 다이얼로그', true);
await owner.screenshot({ path: `${OUT}/v6-ai-tutor-admin.png` });

/* 5-2) 토글 OFF → 저장값 false, 다시 ON → true */
await owner.keyboard.press('Escape');
await owner.waitForTimeout(400);
const stored = () => owner.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('playon_ai_tutor_settings_v1') || '{}'); } catch (e) { return {}; }
});
await toggle.first().click();
await owner.waitForTimeout(500);
const afterOff = await stored();
check('토글 OFF 가 저장됨', Object.values(afterOff).includes(false), JSON.stringify(afterOff));
check('토글 OFF 문구 표시', (await owner.evaluate(() => document.body.innerText)).includes('꺼짐'), '');
await toggle.first().click();
await owner.waitForTimeout(500);
const afterOn = await stored();
check('토글 다시 ON', Object.values(afterOn).includes(true), JSON.stringify(afterOn));

/* 5-3) 모바일(390px) 가로 넘침 없음 */
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ko-KR', isMobile: true, hasTouch: true });
await mobileCtx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v1', 'student'); } catch (e) { /* noop */ }
});
const mob = await mobileCtx.newPage();
mob.on('pageerror', (e) => errors.push(`[mobile pageerror] ${e.message.slice(0, 200)}`));
await mob.goto(`${BASE_URL}#/student/tutor`, { waitUntil: 'load', timeout: 120000 });
await mob.waitForSelector('[data-testid="ai-tutor-panel"]', { timeout: 60000 });
await mob.waitForTimeout(2500);
const overflow = await mob.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
}));
check('모바일 390px 가로 넘침 없음', overflow.scrollWidth <= overflow.innerWidth + 1, JSON.stringify(overflow));
await mob.screenshot({ path: `${OUT}/v6-ai-tutor-mobile.png` });
await mobileCtx.close();

/* 6) 콘솔 에러 */
check('콘솔 에러 0', errors.length === 0, errors.join(' | ').slice(0, 400));

const report = {
  base: BASE_URL,
  checked_at: new Date().toISOString(),
  avatar,
  correction_text: correction.card.slice(0, 400),
  passes: results.filter((r) => r.ok).length,
  total: results.length,
  results,
  errors,
  captures: [
    `${OUT}/v6-ai-tutor.png`,
    `${OUT}/v6-ai-tutor-correction.png`,
    `${OUT}/v6-ai-tutor-public.png`,
    `${OUT}/v6-ai-tutor-admin.png`,
    `${OUT}/v6-ai-tutor-svg-fallback.png`,
    `${OUT}/v6-ai-tutor-mobile.png`,
  ],
};
fs.mkdirSync('/workspace/reports', { recursive: true });
fs.writeFileSync('/workspace/reports/verify-v6-ai-tutor.json', JSON.stringify(report, null, 2));

await browser.close();
if (server) server.close();
console.log(JSON.stringify({ passes: report.passes, total: report.total, errors, avatar, failed: results.filter((r) => !r.ok) }, null, 2));
process.exit(report.passes === report.total ? 0 : 1);
