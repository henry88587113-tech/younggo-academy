/**
 * verify-v13-tutor-usage.mjs — V13 추가분 검증 (2026-12-13 정책 반영)
 *   ① 공개 체험(#/intro/tutor) 무료 AI 5회 · `남은 무료 AI 체험 N/5` 배지 · 5회 후 입력/통화 잠금 + 유료 전환 안내 카드
 *   ② 이용 이력(tutor_usage_logs) 기록 → 원장님 #/academy/ai-tutor · 본사 #/hq/ai-tutor 표에 실제로 쌓이는지
 *   ③ 원장님 메뉴(사이드바) · 본사 메뉴(사이드바)에 'AI 튜터' 추가 확인
 *
 * 실행 (로컬 dist):  BASE=local node scripts/verify-v13-tutor-usage.mjs
 * 실행 (라이브):     node scripts/verify-v13-tutor-usage.mjs
 * 캡처: /workspace/battlelingo/captures/younggo-academy/v13-tutor-*.png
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

async function openPage({ width = 1440, height = 900, isMobile = false } = {}) {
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
  page.on('response', (r) => { if (r.status() >= 400) netErrors.push(`${r.status()} ${r.url().slice(0, 110)}`); });
  return { ctx, page, errors, netErrors };
}

const overflow = (page) =>
  page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

const badgeText = async (page) =>
  (await page.locator('[data-testid="tutor-trial-badge"]').first().innerText().catch(() => '')).replace(/\n/g, ' ');

/** 한 턴 보내고 stats.turns 가 늘어날 때까지 기다린다 */
async function sendTurn(page, text, turnNo) {
  await page.locator('[data-testid="tutor-input"]').first().fill(text);
  await page.locator('[data-testid="tutor-send"]').first().click();
  const ok = await page.waitForFunction(
    (n) => document.body.innerText.includes(`${n}턴 · 교정`),
    turnNo,
    { timeout: 90000 }
  ).then(() => true).catch(() => false);
  return ok;
}

/* ───────────── 1) 공개 체험 5회 제한 ───────────── */
{
  const { ctx, page, errors, netErrors } = await openPage();
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="ai-tutor-panel"]').first().waitFor({ timeout: 30000 }).catch(() => {});

  const b0 = await badgeText(page);
  check('공개 체험: 상단 남은 횟수 배지(남은 무료 AI 체험 5/5)', /남은 무료 AI 체험/.test(b0) && /\b5\b/.test(b0) && /\/5/.test(b0), b0);

  const turns = [];
  for (let i = 1; i <= 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const ok = await sendTurn(page, `I like play soccer number ${i}`, i);
    turns.push(ok);
    // eslint-disable-next-line no-await-in-loop
    const b = await badgeText(page);
    if (i < 5) check(`공개 체험: ${i}턴 후 남은 횟수 ${5 - i}회`, new RegExp(`\\b${5 - i}\\b`).test(b), b);
  }
  check('공개 체험: 5턴 모두 답변 도착', turns.every(Boolean), turns.join(','));

  const b5 = await badgeText(page);
  check('공개 체험: 5턴 후 남은 횟수 0회', /\b0\b/.test(b5), b5);

  const doneCard = page.locator('[data-testid="tutor-ai-quota-done"]').first();
  const doneSeen = await doneCard.isVisible().catch(() => false);
  check('공개 체험: 5회 소진 후 유료 전환 안내 카드', doneSeen,
    (await doneCard.innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 110));
  check('공개 체험: 안내 문구(무료 테스트 5회를 모두 사용했습니다)',
    /무료 테스트 5회를 모두 사용했습니다/.test(await doneCard.innerText().catch(() => '')));
  check('공개 체험: 가맹/유료 이용 문의 버튼', await page.locator('[data-testid="tutor-quota-inquiry"]').first().isVisible().catch(() => false));
  check('공개 체험: 학원 찾기 버튼', await page.locator('[data-testid="tutor-trial-academies"]').first().isVisible().catch(() => false));

  const inputGone = await page.locator('[data-testid="tutor-input"]').first().isVisible().catch(() => false);
  check('공개 체험: 입력창 잠금', !inputGone);
  const callDisabled = await page.locator('[data-testid="tutor-call-start"]').first().isDisabled().catch(() => false);
  check('공개 체험: 실시간 음성 대화 시작 버튼 잠금', callDisabled);

  const stored = await page.evaluate(() => window.localStorage.getItem('playon_ai_call_quota_v1'));
  check('공개 체험: 브라우저에 AI 호출 횟수 저장(5)', !!stored && /"used":5/.test(stored), stored || '');

  // 6번째 시도 — 빠른 문장 칩을 눌러도 더 이상 전송되지 않아야 한다
  const beforeLen = (await page.locator('[data-testid="tutor-thread"]').first().innerText()).length;
  const chip = page.locator('[data-testid="tutor-thread"] button').last();
  if (await chip.isVisible().catch(() => false)) await chip.click().catch(() => {});
  await page.waitForTimeout(1500);
  const afterLen = (await page.locator('[data-testid="tutor-thread"]').first().innerText()).length;
  check('공개 체험: 6번째 시도 차단', Math.abs(afterLen - beforeLen) < 10, `${beforeLen} → ${afterLen}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'v13-tutor-limit-done.png') });
  await page.locator('[data-testid="ai-tutor-panel"]').first().screenshot({ path: path.join(OUT, 'v13-tutor-limit-panel.png') }).catch(() => {});

  const w = await overflow(page);
  check('공개 체험: 가로 오버플로 0 (1440)', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('공개 체험: 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log(`     네트워크 오류 ${netErrors.length}건`);
  await ctx.close();
}

/* ───────────── 2) 가맹점 체험 1턴 → 원장님 화면 기록 확인 ───────────── */
let academyRow = null;
{
  const { ctx, page, errors } = await openPage();
  // 가맹점 홈페이지에서 들어온 것과 같은 조건(?academy=&code=)으로 1턴
  await page.goto(`${BASE_URL}#/intro/tutor?academy=${encodeURIComponent('에이스 영어학원')}&code=ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="ai-tutor-panel"]').first().waitFor({ timeout: 30000 }).catch(() => {});
  const ok = await sendTurn(page, 'Hello I am a parent tester', 1);
  check('가맹점 체험: 1턴 대화 기록 시작', ok, await badgeText(page));
  // 기록(Firestore 쓰기)이 끝날 시간을 잠깐 준다
  await page.waitForTimeout(4000);

  // 원장님 역할로 전환 (홈에서 데모 배지 → 학원 원장)
  await page.goto(`${BASE_URL}#/`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('button[title*="데모 역할"]', { timeout: 40000 }).catch(() => {});
  await page.locator('button[title*="데모 역할"]').first().click().catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /학원 원장/ }).first().click().catch(() => {});
  await page.waitForFunction(() => window.location.hash.includes('/academy/dashboard'), null, { timeout: 30000 }).catch(() => {});

  await page.goto(`${BASE_URL}#/academy/ai-tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('[data-testid="tutor-usage-table"]', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const heading = await page.getByRole('heading', { name: /AI 튜터/ }).first().innerText().catch(() => '');
  check('원장님 콘솔: #/academy/ai-tutor 열림', /AI 튜터/.test(heading), heading.replace(/\n/g, ' '));

  const menu = await page.locator('a[href="#/academy/ai-tutor"]').first().isVisible().catch(() => false);
  check('원장님 사이드바: AI 튜터 메뉴 노출', menu);

  const toggle = page.locator('[data-testid="ai-tutor-toggle"]').first();
  check('원장님 화면: AI 튜터 ON/OFF 토글', await toggle.isVisible().catch(() => false),
    await page.locator('[data-testid="ai-tutor-settings-card"]').first().innerText().then((t) => t.replace(/\n+/g, ' | ').slice(0, 80)).catch(() => ''));
  check('원장님 화면: 공개 체험 5회 제한 안내', await page.locator('[data-testid="ai-tutor-trial-notice"]').first().isVisible().catch(() => false));
  check('원장님 화면: 원장님 테스트 패널(제한 없음)',
    await page.locator('[data-testid="ai-tutor-panel"]').first().isVisible().catch(() => false));
  const previewBadge = await page.locator('[data-testid="ai-tutor-panel"] [data-testid="tutor-trial-badge"]').count().catch(() => 0);
  check('원장님 테스트 패널에는 5회 배지 없음', previewBadge === 0);

  // 표에 방금 체험 기록이 있는지
  const tableText = await page.locator('[data-testid="tutor-usage-table"]').first().innerText().catch(() => '');
  check('원장님 화면: 이용 기록 표에 체험 방문자 표시',
    /체험 방문자/.test(tableText) && /가맹점 체험/.test(tableText), tableText.replace(/\n+/g, ' | ').slice(0, 140));
  academyRow = tableText;
  await page.screenshot({ path: path.join(OUT, 'v13-tutor-academy-console.png') });
  const w = await overflow(page);
  check('원장님 화면: 가로 오버플로 0 (1440)', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('원장님 화면: 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

/* ───────────── 3) 본사 이용 현황 ───────────── */
{
  const { ctx, page, errors } = await openPage();
  await page.goto(`${BASE_URL}#/hq/ai-tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('[data-testid="tutor-usage-table"]', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const heading = await page.getByRole('heading', { name: /AI 튜터 이용 현황/ }).first().innerText().catch(() => '');
  check('본사 콘솔: #/hq/ai-tutor 열림', /AI 튜터 이용 현황/.test(heading), heading.replace(/\n/g, ' '));
  const menu = await page.locator('a[href="#/hq/ai-tutor"]').first().isVisible().catch(() => false);
  check('본사 사이드바: AI 튜터 메뉴 노출', menu);

  const summary = await page.locator('[data-testid="hq-tutor-summary"]').first().innerText().catch(() => '');
  check('본사 화면: 요약 카드(총 대화·오늘 이용자·오늘 대화량·참여 학원)',
    /총 대화/.test(summary) && /오늘 이용자/.test(summary) && /오늘 대화량/.test(summary) && /참여 학원/.test(summary),
    summary.replace(/\n+/g, ' | ').slice(0, 160));

  const tableText = await page.locator('[data-testid="tutor-usage-table"]').first().innerText().catch(() => '');
  check('본사 화면: 전체 이용자 표에 체험 기록 표시', /체험 방문자/.test(tableText),
    tableText.replace(/\n+/g, ' | ').slice(0, 160));
  check('본사 화면: 본사 공개체험(hq_guest) 기록 포함', /본사 체험|본사 공개체험/.test(tableText));

  const totalTurns = await page.evaluate(() => {
    const t = document.querySelector('[data-testid="hq-tutor-summary"]')?.innerText || '';
    const m = t.match(/총 대화\(턴\) 수\s*([\d,]+)/);
    return m ? Number(m[1].replace(/,/g, '')) : -1;
  });
  check('본사 화면: 총 대화 수 5회 이상 누적', totalTurns >= 5, `총 ${totalTurns}턴`);
  const filters = await page.locator('[data-testid="hq-tutor-academy-filter"]').first().isVisible().catch(() => false);
  check('본사 화면: 학원별 필터', filters);
  if (filters) {
    await page.selectOption('[data-testid="hq-tutor-academy-filter"]', 'ACE-ENG').catch(() => {});
    await page.waitForTimeout(800);
    const filtered = await page.locator('[data-testid="tutor-usage-table"]').first().innerText().catch(() => '');
    check('본사 화면: 학원 필터(ACE-ENG) 적용 결과', /에이스 영어학원/.test(filtered), filtered.replace(/\n+/g, ' | ').slice(0, 120));
    await page.selectOption('[data-testid="hq-tutor-academy-filter"]', 'ALL').catch(() => {});
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: path.join(OUT, 'v13-tutor-hq-console.png') });
  const w = await overflow(page);
  check('본사 화면: 가로 오버플로 0 (1440)', w.sw <= w.cw + 1, `${w.sw}/${w.cw}`);
  check('본사 화면: 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

/* ───────────── 4) 모바일 390 ───────────── */
{
  const { ctx, page, errors } = await openPage({ width: 390, height: 844, isMobile: true });
  await page.goto(`${BASE_URL}#/intro/tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.locator('[data-testid="ai-tutor-panel"]').first().waitFor({ timeout: 30000 }).catch(() => {});
  const badge = await badgeText(page);
  check('모바일 390: 남은 무료 AI 체험 배지', /남은 무료 AI 체험/.test(badge), badge);
  const w1 = await overflow(page);
  check('모바일 390: 공개 체험 가로 오버플로 0', w1.sw <= w1.cw + 1, `${w1.sw}/${w1.cw}`);
  await page.screenshot({ path: path.join(OUT, 'v13-tutor-limit-mobile.png') });

  await page.goto(`${BASE_URL}#/hq/ai-tutor`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(4500);
  const w2 = await overflow(page);
  check('모바일 390: 본사 현황 가로 오버플로 0', w2.sw <= w2.cw + 1, `${w2.sw}/${w2.cw}`);
  await page.screenshot({ path: path.join(OUT, 'v13-tutor-hq-mobile.png') });
  check('모바일 390: 콘솔 에러 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close();
if (server) await new Promise((r) => server.close(r));

const failed = results.filter((r) => !r.ok);
fs.writeFileSync(
  path.join(OUT, 'v13-tutor-usage-report.json'),
  JSON.stringify({ base: BASE_URL, results, academyRow }, null, 2)
);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  failed.forEach((f) => console.log(` - ${f.name} ${f.detail}`));
  process.exitCode = 1;
}
