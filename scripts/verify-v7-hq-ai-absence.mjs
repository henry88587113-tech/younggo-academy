/**
 * verify-v7-hq-ai-absence.mjs — V7 본사 AI 비서 + 학부모 1초 결석 사유 응답 검증
 *
 * 검증 항목
 *  1) 본사(HQ) 헤더에 "AI 비서" 버튼이 있고, 열면 추천 칩 5개가 상시 노출된다.
 *  2) 칩마다 실제 응답이 나온다 — 승인 대기 가맹점 / 개인 도메인 요청 /
 *     전체 학원·학생 요약 / 초중고·수능 문항 현황 / 최근 7일 미접속·비공개 학원.
 *  3) 원장님 출석관리에서 "결석 처리 · 보강 발급"을 하면
 *     학부모 안내 문구에 1초 응답 링크(#/p/absence?code=...)가 자동으로 들어간다.
 *  4) 그 링크를 열면(로그인 없이) "OOO 학생 ○○ 결석 사유" 화면이 뜨고,
 *     🤒 아픔/병원 버튼 한 번으로 저장·완료 안내가 뜬다.
 *  5) 원장님 출석관리 행과 원장님 AI 비서("결석 사유 응답 모아보기")에 사유가 반영된다.
 *  6) 콘솔 에러 0.
 *
 * 실행 (로컬 dist):
 *   BASE=local node scripts/verify-v7-hq-ai-absence.mjs
 * 실행 (라이브):
 *   node scripts/verify-v7-hq-ai-absence.mjs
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
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!urlPath.startsWith('/younggo-academy')) {
      res.writeHead(404);
      res.end('nf');
      return;
    }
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
  await new Promise((r) => server.listen(4197, '127.0.0.1', r));
  BASE_URL = 'http://127.0.0.1:4197/younggo-academy/';
}

const results = [];
const errors = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1360, height: 940 },
  deviceScaleFactor: 1.5,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v1', 'hq');
  } catch (e) {
    /* noop */
  }
});

const page = await context.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 300)}`));

const bodyText = () => page.evaluate(() => document.body.innerText);

/* ─────────────── 0) 본사 공개 홈 — PLAYON 앱 설치 ─────────────── */
await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('[data-testid="playon-app-install"]', { timeout: 60000 });
await page.waitForTimeout(800);
check('본사 홈에 PLAYON 앱 설치 버튼', true);

const manifestInfo = await page.evaluate(() => {
  const link = document.getElementById('playon-dynamic-manifest');
  const apple = document.getElementById('playon-dynamic-apple-icon');
  const theme = document.getElementById('playon-dynamic-theme-color');
  return {
    manifestHref: link ? link.getAttribute('href') : '',
    appleHref: apple ? apple.getAttribute('href') : '',
    theme: theme ? theme.getAttribute('content') : '',
  };
});
check('PLAYON 동적 매니페스트 주입', /^blob:/.test(manifestInfo.manifestHref), manifestInfo.manifestHref.slice(0, 40));
check('apple-touch-icon = PLAYON 아이콘', /playon-icon-192\.png$/.test(manifestInfo.appleHref), manifestInfo.appleHref);
check('테마색 PLAYON 인디고', manifestInfo.theme === '#4F46E5', manifestInfo.theme);

const manifestBody = await page.evaluate(async () => {
  const link = document.getElementById('playon-dynamic-manifest');
  if (!link) return null;
  const res = await fetch(link.getAttribute('href'));
  return res.json();
});
check('매니페스트 name/short_name = PLAYON', !!manifestBody && /PLAYON/.test(manifestBody.name) && manifestBody.short_name === 'PLAYON', manifestBody ? `${manifestBody.name} / ${manifestBody.short_name}` : 'none');
check('매니페스트 아이콘 192·512·maskable', !!manifestBody && manifestBody.icons.length >= 3 && manifestBody.icons.some((i) => i.purpose === 'maskable'));

await page.click('[data-testid="playon-app-install"]');
await page.waitForSelector('[data-testid="playon-app-install-dialog"]', { timeout: 15000 });
await page.waitForTimeout(600);
const installText = await page.locator('[data-testid="playon-app-install-dialog"]').innerText();
check('설치 안내 모달 열림', /PLAYON 앱 설치|앱 설치/.test(installText));
check('설치 정보 표시', /앱 이름/.test(installText) && /PLAYON/.test(installText));
check('안드로이드 설치 단계', /홈 화면에 추가/.test(installText));
await page.getByRole('button', { name: '아이폰' }).first().click();
await page.waitForTimeout(400);
const iosText = await page.locator('[data-testid="playon-app-install-dialog"]').innerText();
check('아이폰 설치 단계', /Safari/.test(iosText) && /공유/.test(iosText));
await page.screenshot({ path: path.join(OUT, 'v7-playon-app-install.png') });
check('캐프처 v7-playon-app-install.png', fs.existsSync(path.join(OUT, 'v7-playon-app-install.png')));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* ─────────────── 1) HQ AI 비서 ─────────────── */
await page.goto(`${BASE_URL}#/hq/dashboard`, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('[data-testid="hq-ai-assistant-trigger"]', { timeout: 60000 });
check('HQ 헤더에 ✨ AI 비서 버튼', true);

await page.click('[data-testid="hq-ai-assistant-trigger"]');
await page.waitForSelector('[data-testid="hq-ai-answers"]', { timeout: 15000 });
await page.waitForTimeout(1200);
let text = await bodyText();
check('AI 비서 드로어 열림', text.includes('본사 AI 비서'), '');
check('과금 0원 표시', text.includes('과금 0원'));

const chips = ['승인 대기 가맹점', '개인 도메인 요청', '전체 학원·학생 요약', '초중고·수능 문항 현황', '최근 7일 미접속·비공개 학원'];
for (const c of chips) {
  const visible = await page.locator(`[data-testid="hq-chip-${c}"]`).count();
  check(`추천 칩 상시 노출: ${c}`, visible > 0);
}

const answerChecks = [
  { chip: '승인 대기 가맹점', expect: ['승인 대기 가맹점', '가맹신청 관리'] },
  { chip: '개인 도메인 요청', expect: ['개인 도메인'] },
  { chip: '전체 학원·학생 요약', expect: ['전체 학원', '오늘 학습률'] },
  { chip: '초중고·수능 문항 현황', expect: ['초등', '수능'] },
  { chip: '최근 7일 미접속·비공개 학원', expect: ['학원'] },
];

const answerTexts = {};

for (const { chip, expect } of answerChecks) {
  const before = await page.locator('[data-testid="hq-ai-answers"]').innerText();
  await page.click(`[data-testid="hq-chip-${chip}"]`);
  await page.waitForTimeout(900);
  const after = await page.locator('[data-testid="hq-ai-answers"]').innerText();
  const last = after.slice(before.length) || after;
  answerTexts[chip] = last.trim();
  const ok = expect.every((e) => last.includes(e));
  check(`응답: ${chip}`, ok, ok ? '' : last.slice(0, 180).replace(/\n/g, ' | '));
  if (chip === '전체 학원·학생 요약') {
    check('학습률 TOP 학원 문구', /에이스 영어학원|TOP 학원/.test(last));
  }
  if (chip === '최근 7일 미접속·비공개 학원') {
    check('주의 학원 목록 문구', /7일간 학습 기록 없음|홈페이지 비공개|주의가 필요한 학원/.test(last));
  }
}

/* 캡처: 전체 학원·학생 요약 답변이 보이는 상태 */
await page.click('[data-testid="hq-chip-전체 학원·학생 요약"]');
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(OUT, 'v7-hq-ai.png') });
check('캡처 v7-hq-ai.png', fs.existsSync(path.join(OUT, 'v7-hq-ai.png')));

/* 드로어 닫기 */
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

/* ─────────────── 2) 원장님 출석관리 → 결석 처리 · 보강 발급 ─────────────── */
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v1', 'owner'));
await page.goto(`${BASE_URL}#/academy/attendance`, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('table tbody tr', { timeout: 60000 });
await page.waitForTimeout(2500);

const allText = await bodyText();
check('출석관리 화면', allText.includes('출석관리'));

const trigger = page.locator('table tbody tr button').first();
const triggerCount = await trigger.count();
check('학생 행 관리 메뉴 존재', triggerCount > 0);

let studentName = '';
let replyLink = '';
if (triggerCount > 0) {
  const rowText = await page.locator('table tbody tr').first().innerText();
  studentName = (rowText.split('\n')[0] || '').trim();
  await trigger.click();
  await page.waitForTimeout(400);
  const makeupItem = page.getByRole('menuitem', { name: /결석 처리 · 보강|보강 미션 발급/ }).first();
  check('메뉴에 결석 처리 · 보강 미션', (await makeupItem.count()) > 0);
  await makeupItem.click();
  await page.waitForTimeout(500);

  const issueBtn = page.getByRole('button', { name: '결석 처리 + 보강 발급' }).first();
  check('보강 발급 다이얼로그', (await issueBtn.count()) > 0);
  await issueBtn.click();
  await page.waitForSelector('[data-testid="absence-reply-link-box"]', { timeout: 20000 });
  await page.waitForTimeout(600);

  const dialogText = await page.locator('[role="dialog"]').innerText();
  check('학부모 안내 문구에 1초 응답 링크 포함', /#\/p\/absence\?code=/.test(dialogText), '');

  replyLink = (await page.locator('[data-testid="absence-reply-link-box"] p.font-mono').first().innerText()).trim();
  check('링크 박스에서 링크 추출', replyLink.includes('#/p/absence?code='), replyLink);

  await page.screenshot({ path: path.join(OUT, 'v7-makeup-parent-link.png') });

  /* 닫기 */
  await page.getByRole('button', { name: '닫기' }).first().click();
  await page.waitForTimeout(700);
}

/* ─────────────── 3) 학부모 1초 응답 링크 (같은 브라우저 저장소 공유) ─────────────── */
check('학부모 링크 확보', !!replyLink);
if (replyLink) {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(replyLink, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('[data-testid="parent-absence-page"]', { timeout: 30000 });
  await page.waitForTimeout(1200);

  const parentText = await bodyText();
  check('학부모 사유 선택 화면', /결석 사유/.test(parentText), parentText.slice(0, 80).replace(/\n/g, ' | '));
  check('학생 이름 표시', studentName ? parentText.includes(studentName) : parentText.includes('학생'));
  check('사유 버튼 3개', (await page.locator('[data-testid^="absence-reason-"]').count()) === 3);

  await page.click('[data-testid="absence-reason-SICK"]');
  await page.waitForSelector('[data-testid="absence-saved"]', { timeout: 20000 });
  await page.waitForTimeout(600);
  const savedText = await page.locator('[data-testid="absence-saved"]').innerText();
  check('아픔/병원 저장 완료 안내', /아픔\/병원/.test(savedText), savedText.slice(0, 90).replace(/\n/g, ' | '));

  /* 선택 메모 추가 저장 */
  await page.fill('[data-testid="absence-memo"]', '38.5도 열이 나서 병원에 다녀왔습니다');
  await page.click('[data-testid="absence-memo-save"]');
  await page.waitForTimeout(1200);
  const savedText2 = await page.locator('[data-testid="absence-saved"]').innerText();
  check('메모 저장 반영', savedText2.includes('38.5도'), savedText2.slice(0, 120).replace(/\n/g, ' | '));

  /* 토스트가 사라진 뒤 캡처 */
  await page.waitForTimeout(4200);
  await page.screenshot({ path: path.join(OUT, 'v7-parent-absence-reply.png') });
  check('캡처 v7-parent-absence-reply.png', fs.existsSync(path.join(OUT, 'v7-parent-absence-reply.png')));
}

/* ─────────────── 4) 원장님 화면에 사유 반영 ─────────────── */
await page.setViewportSize({ width: 1360, height: 940 });
await page.goto(`${BASE_URL}#/academy/attendance`, { waitUntil: 'load', timeout: 120000 });
await page.waitForSelector('table tbody tr', { timeout: 60000 });
await page.waitForTimeout(2500);

const attText = await bodyText();
check('출석관리에 학부모 사유 배너', attText.includes('학부모 1초 결석 사유 응답'), '');
const reasonCell = await page.locator('[data-testid="attendance-parent-reason"]').count();
check('학생 행에 사유 표시', reasonCell > 0, `count=${reasonCell}`);
if (reasonCell > 0) {
  const reasonText = await page.locator('[data-testid="attendance-parent-reason"]').first().innerText();
  check('행 사유 = 아픔/병원', /아픔\/병원/.test(reasonText), reasonText);
}
await page.screenshot({ path: path.join(OUT, 'v7-attendance-parent-reason.png') });

/* 원장님 AI 비서 — 결석 사유 응답 모아보기 */
const academyAiBtn = page.getByRole('button', { name: 'AI 비서' }).first();
check('원장님 AI 비서 버튼', (await academyAiBtn.count()) > 0);
await academyAiBtn.click();
await page.waitForTimeout(1000);
const reasonChip = page.getByRole('button', { name: '결석 사유 응답 모아보기' }).first();
check('원장님 AI 비서 추천 칩', (await reasonChip.count()) > 0);
if ((await reasonChip.count()) > 0) {
  await reasonChip.click();
  await page.waitForTimeout(1500);
  const drawerText = await bodyText();
  check('AI 비서에 사유 응답 반영', /아픔\/병원/.test(drawerText) && /학부모 결석 사유 응답/.test(drawerText), '');
}

const makeupChip = page.getByRole('button', { name: '결석생 보강 현황' }).first();
if ((await makeupChip.count()) > 0) {
  await makeupChip.click();
  await page.waitForTimeout(1500);
  const drawerText2 = await page.locator('[role="dialog"]').innerText();
  check('결석생 보강 현황에 사유 응답 연결', /학부모 사유 응답/.test(drawerText2), drawerText2.slice(-160).replace(/\n/g, ' | '));
}

/* ─────────────── 결과 ─────────────── */
const failed = results.filter((r) => !r.ok);
console.log('\n==== SUMMARY ====');
console.log(`checks: ${results.length} · pass: ${results.length - failed.length} · fail: ${failed.length}`);
console.log(`console errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 8).join('\n'));

fs.writeFileSync(
  path.join(OUT, 'v7-verify-report.json'),
  JSON.stringify({ base: BASE_URL, results, consoleErrors: errors, answers: answerTexts }, null, 2)
);

await browser.close();
if (server) server.close();
process.exit(failed.length === 0 && errors.length === 0 ? 0 : 1);
