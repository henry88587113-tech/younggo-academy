/**
 * verify-v14-homework-growth.mjs — 게임 숙제 이력 분석·알림·관리자 연동 + 학습 효과 상승 그래프 검수
 *
 *   node scripts/verify-v14-homework-growth.mjs            (dist 정적 서버 + 실제 Firestore)
 *   BASE=live node scripts/verify-v14-homework-growth.mjs  (라이브 사이트)
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const OUT = '/workspace/battlelingo/captures/homework-growth';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (process.env.BASE !== 'live') {
  const root = path.resolve('dist');
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
  };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = urlPath.startsWith('/younggo-academy') ? urlPath.slice('/younggo-academy'.length) : null;
    if (rel === null) {
      res.writeHead(404);
      res.end('nf');
      return;
    }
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
  await new Promise((r) => server.listen(4296, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4296/younggo-academy/';
}

const BUST = process.env.BASE === 'live' ? `?v=${Date.now()}` : '';
const url = (hashPath) => `${BASE}${BUST}#${hashPath}`;
const browser = await chromium.launch();
const errors = [];

const ctxFor = async (role, viewport = { width: 1440, height: 1000 }) => {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript((r) => {
    try {
      localStorage.setItem('younggo_academy_demo_role_v1', r);
    } catch (e) {}
  }, role);
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${role}:c:${m.text().slice(0, 180)}`);
  });
  page.on('pageerror', (e) => errors.push(`${role}:p:${e.message.slice(0, 180)}`));
  return page;
};

const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });

/* ================= 1. 원장님 대시보드 ================= */
console.log('\n--- 원장님 대시보드 ---');
const owner = await ctxFor('owner');
await owner.goto(url('/academy/dashboard'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await owner.getByTestId('homework-incomplete-panel').waitFor({ timeout: 60000 });
await owner.waitForTimeout(3500);
let panelText = await owner.getByTestId('homework-incomplete-panel').innerText();
check('대시보드 게임 숙제 미완료 패널 표시', /게임 숙제 미완료자 현황/.test(panelText));
const countText = await owner.getByTestId('homework-incomplete-count').innerText().catch(() => '');
check('미완료 학생 수 표시', /\/\s*\d+명/.test(countText.replace(/\n/g, ' ')), countText.replace(/\n/g, ' '));
const hasRows = /빠진 게임:/.test(panelText);
check('미완료 학생 명단(빠진 게임명 포함)', hasRows || /미완료 게임 숙제가 있는 학생이 없습니다/.test(panelText), hasRows ? '명단 있음' : '미완료 없음');
await shot(owner, '01-owner-dashboard-homework');

// 필터 (지연)
const overdueChip = owner.getByRole('button', { name: '지연', exact: true }).first();
if (await overdueChip.count()) {
  await overdueChip.click();
  await owner.waitForTimeout(1200);
  const filtered = await owner.getByTestId('homework-incomplete-panel').innerText();
  check('지연 필터 동작', /지연/.test(filtered));
  await owner.getByRole('button', { name: '전체', exact: true }).first().click();
  await owner.waitForTimeout(600);
}

// 문구 복사 버튼(클립보드 권한)
await owner.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
const copyBtn = owner.getByRole('button', { name: /^문구$/ }).first();
if (await copyBtn.count()) {
  await copyBtn.click();
  await owner.waitForTimeout(1200);
  const clip = await owner.evaluate(() => navigator.clipboard.readText().catch(() => '')).catch(() => '');
  check('안내 문구 복사', /게임 숙제 안내/.test(clip), clip.split('\n')[0] || 'clipboard empty');
}

/* ================= 2. 숙제 현황 페이지 + 알림 등록 ================= */
console.log('\n--- 게임 숙제 현황 페이지 ---');
await owner.goto(url('/academy/homework'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await owner.getByTestId('homework-incomplete-panel').waitFor({ timeout: 60000 });
await owner.waitForTimeout(3000);
let pageText = await owner.getByTestId('homework-incomplete-panel').innerText();
check('숙제 현황 페이지(필터·검색)', /게임 숙제 미완료자 현황/.test(pageText) && /전체 반/.test(pageText));
await shot(owner, '02-owner-homework-page');

let reminderStudent = '';
const remindBtn = owner.getByRole('button', { name: /^알림$/ }).first();
if (await remindBtn.count()) {
  const row = remindBtn.locator('xpath=ancestor::div[contains(@class,"divide-y")]/div[1]');
  reminderStudent = (await row.innerText().catch(() => '')).split('\n')[0] || '';
  await remindBtn.click();
  await owner.waitForTimeout(2500);
  const after = await owner.getByTestId('homework-incomplete-panel').innerText();
  check('학생 앱 알림 등록', /등록됨/.test(after), reminderStudent);
  await shot(owner, '03-owner-reminder-sent');
} else {
  check('학년 앱 알림 등록', false, '미완료 학생이 없어 버튼 없음');
}

/* ================= 3. 학생 알림창 ================= */
console.log('\n--- 학생 알림창 ---');
const student = await ctxFor('student', { width: 390, height: 844 });
await student.goto(url('/student/home'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await student.getByTestId('student-homework-bell').waitFor({ timeout: 60000 });
await student.waitForTimeout(2500);
const bellBadge = await student.getByTestId('student-homework-bell').innerText().catch(() => '');
await student.getByTestId('student-homework-bell').click();
await student.getByTestId('student-homework-headline').waitFor({ timeout: 15000 });
await student.waitForTimeout(1200);
const headline = await student.getByTestId('student-homework-headline').innerText();
check('학생 알림창 "미완료 게임 숙제 N건"', /미완료 게임 숙제 \d+건이 있습니다|미완료 게임 숙제가 없습니다/.test(headline), headline);
await shot(student, '04-student-bell');

const popover = student.locator('[data-radix-popper-content-wrapper]');
const popText = await popover.innerText().catch(() => '');
check('선생님 알림 표시', /선생님 알림/.test(popText) || !reminderStudent, reminderStudent ? '알림 섹션 확인' : '알림 없음(생략)');

const gameItem = popover.locator('button').filter({ hasText: /지연|오늘 마감|진행중|시작 전/ }).first();
if (await gameItem.count()) {
  await gameItem.click();
  await student.waitForTimeout(2500);
  const nowUrl = student.url();
  check('숙제 클릭 → 해당 게임 이동', /#\/student\/games\//.test(nowUrl), nowUrl.split('#')[1] || nowUrl);
  await shot(student, '05-student-game-jump');
} else {
  check('숙제 클릭 → 해당 게임 이동', /미완료 게임 숙제가 없습니다/.test(headline), '미완료 없음');
}

/* ================= 4. 학습 효과 상승 그래프 ================= */
console.log('\n--- 학습 효과 상승 그래프 ---');
await owner.goto(url('/academy/growth'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await owner.getByTestId('learning-growth').waitFor({ timeout: 60000 });
await owner.waitForTimeout(4000);
const growthText = await owner.getByTestId('learning-growth').innerText();
check('성장 그래프 페이지 로드', /학습 효과 상승 그래프/.test(growthText) && /평균 정답률/.test(growthText));
const svgCount = await owner.getByTestId('learning-growth').locator('svg.recharts-surface').count();
check('차트 렌더링(주간·반별·회차)', svgCount >= 3, `recharts ${svgCount}개`);
check('개인별 성장 요약 표', /첫 정답률/.test(growthText) && /성장폭/.test(growthText));
await shot(owner, '06-owner-growth');

// 기간 필터 8주
await owner.getByRole('combobox').first().click();
await owner.waitForTimeout(400);
const opt8 = owner.getByRole('option', { name: '최근 8주' });
if (await opt8.count()) {
  await opt8.click();
  await owner.waitForTimeout(4000);
  const t8 = await owner.getByTestId('learning-growth').innerText();
  check('기간 필터(8주) 동작', /최근 8주|8주/.test(t8));
  await shot(owner, '07-owner-growth-8w');
}

/* ================= 5. 본사 관리 화면 ================= */
console.log('\n--- 본사(HQ) ---');
const hq = await ctxFor('hq');
await hq.goto(url('/hq/dashboard'), { waitUntil: 'domcontentloaded', timeout: 90000 });
await hq.getByTestId('hq-learning-ops').waitFor({ timeout: 60000 });
await hq.waitForTimeout(3000);
const hqText = await hq.getByTestId('hq-learning-ops').innerText();
check('본사 숙제 미완료 현황', /게임 숙제 미완료/.test(hqText) && /미완료 학생/.test(hqText));
await shot(hq, '08-hq-homework');
await hq.getByRole('button', { name: '학습 성장', exact: true }).click();
await hq.waitForTimeout(1500);
const hqGrowth = await hq.getByTestId('hq-learning-ops').innerText();
check('본사 학습 성장 탭', /상승 학원/.test(hqGrowth) && /분석 세션/.test(hqGrowth));
await shot(hq, '09-hq-growth');

/* ================= 결과 ================= */
const realErrors = errors.filter((e) => !/favicon|manifest|net::ERR_ABORTED/i.test(e));
check('콘솔 에러 0건', realErrors.length === 0, realErrors.slice(0, 3).join(' | '));

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} PASS · 캡처 ${OUT}`);
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ results, errors: realErrors }, null, 2));

await browser.close();
if (server) server.close();
process.exit(passed === results.length ? 0 : 1);
