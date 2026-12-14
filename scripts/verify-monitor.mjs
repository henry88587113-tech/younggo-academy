/**
 * verify-monitor.mjs — 관제탑 3단계 검증 (정상 → 모의 고장 → 복구/모바일·설치 안내)
 *
 *   node scripts/verify-monitor.mjs <관제탑 URL> <스크린샷 폴더>
 *   예) node scripts/verify-monitor.mjs http://localhost:4199/monitor/ reports/monitor
 *
 * 확인 항목
 *   1) 전체 🟢 정상 + 캡처 01-monitor-all-green.png
 *   2) 모의 고장 → 상단 🔴 경보·해당 카드 🔴·원인 문구 + 캡처 02-monitor-red-alert.png
 *   3) 복구 → 다시 🟢, 모바일 폭 + [앱 설치] 안내 창 + 캡처 03-monitor-mobile.png
 *   · 콘솔 에러 0건 / PWA(manifest·sw·아이콘) 응답 확인
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const URL_ARG = (process.argv[2] || 'http://localhost:4199/monitor/');
const SHOTS = path.resolve(process.argv[3] || 'reports/monitor');
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
}

const browser = await pw.chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--mute-audio', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=3072'],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 13; SM-G991N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
});
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300));
});
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + String(e && e.message).slice(0, 300)));

/* ── 0) 진입 ─────────────────────────────── */
const nav = await page.goto(URL_ARG, { waitUntil: 'domcontentloaded', timeout: 45000 });
check('관제탑 페이지 응답', !!nav && nav.status() === 200, nav ? `HTTP ${nav.status()}` : 'no response');

/* ── 1) 전체 정상(🟢) ───────────────────── */
await page.waitForFunction(
  () => {
    const b = document.getElementById('banner');
    return b && b.getAttribute('data-state') !== 'pending' && !document.querySelector('#checkBtn[disabled]');
  },
  null,
  { timeout: 90000 },
);
await page.waitForTimeout(1200);

const banner = await page.evaluate(() => ({
  state: document.getElementById('banner').getAttribute('data-state'),
  title: document.getElementById('bannerTitle').textContent.trim(),
  sub: document.getElementById('bannerSub').textContent.trim(),
  pill: [...document.querySelectorAll('.pill')].map((p) => p.textContent.trim()),
  rows: [...document.querySelectorAll('li.row')].map((li) => ({
    state: li.getAttribute('data-state'),
    text: li.querySelector('.r-main small').textContent.trim(),
    label: li.querySelector('.r-main b').textContent.trim(),
  })),
  alerts: document.querySelectorAll('#alertList .alert').length,
}));
check('상단 배너가 🟢 정상', banner.state === 'green' && /정상 작동/.test(banner.title), banner.title);
check('오류 알림 없음', banner.alerts === 0, `alert ${banner.alerts}개`);
const redRows = banner.rows.filter((r) => r.state === 'red');
check('빨간불 항목 없음', redRows.length === 0, redRows.map((r) => r.label + ': ' + r.text).join(' | '));
const greenRows = banner.rows.filter((r) => r.state === 'green').length;
check('초록불 항목 15개 이상', greenRows >= 15, `${greenRows}/${banner.rows.length}개 초록`);
const amberRows = banner.rows.filter((r) => r.state === 'amber');
check('노랑(주의) 항목 없음', amberRows.length === 0, amberRows.map((r) => r.label).join(', '));
const grayRows = banner.rows.filter((r) => r.state === 'gray');
if (grayRows.length) console.log('   확인불가(⚪):', grayRows.map((r) => r.label + ' — ' + r.text).join(' | '));
console.log('   항목:', banner.rows.map((r) => `${r.state[0]}:${r.label.replace(/\s/g, '')}`).join(' '));
await page.screenshot({ path: path.join(SHOTS, '01-monitor-all-green.png'), fullPage: true });

/* ── 2) 모의 고장 → 🔴 ───────────────────── */
await page.click('#faultBtn');
await page.waitForSelector('#faultSheet:not(.hidden)', { timeout: 8000 });
const optCount = await page.$$eval('[data-fault]', (n) => n.length);
check('모의 고장 선택지 표시', optCount >= 5, `${optCount}개`);
await page.click('[data-fault="tts-audio"]');
await page.waitForTimeout(3200);   // 토스트가 사라진 뒤 캡처

const red = await page.evaluate(() => ({
  state: document.getElementById('banner').getAttribute('data-state'),
  title: document.getElementById('bannerTitle').textContent.trim(),
  faults: document.getElementById('faultBar').classList.contains('hidden') ? 0 : 1,
  alerts: [...document.querySelectorAll('#alertList .alert')].map((a) => a.innerText.replace(/\s+/g, ' ').trim()),
  engineCard: (() => {
    const cards = [...document.querySelectorAll('#cards .card')];
    const c = cards.find((x) => /엔진/.test(x.innerText));
    return c ? { state: c.getAttribute('data-state'), text: c.innerText.replace(/\s+/g, ' ').slice(0, 260) } : null;
  })(),
}));
check('상단 배너가 🔴 경보', red.state === 'red' && /감지/.test(red.title), red.title);
check('모의 고장 표시줄 노출', red.faults === 1);
check('상단 알림 카드에 대상 표시', red.alerts.some((a) => /성우 음성/.test(a)), red.alerts[0] || '없음');
check('엔진 카드가 🔴', !!red.engineCard && red.engineCard.state === 'red', red.engineCard ? red.engineCard.text.slice(0, 120) : 'no card');
await page.screenshot({ path: path.join(SHOTS, '02-monitor-red-alert.png'), fullPage: true });

/* ── 3) 복구 → 🟢 · 모바일 · 설치 안내 ──── */
await page.click('#faultRecover');
await page.waitForTimeout(3200);   // 토스트가 사라진 뒤
await page.waitForFunction(
  () => {
    const b = document.getElementById('banner');
    return b.getAttribute('data-state') === 'green';
  },
  null,
  { timeout: 90000 },
);
const after = await page.evaluate(() => ({
  state: document.getElementById('banner').getAttribute('data-state'),
  title: document.getElementById('bannerTitle').textContent.trim(),
  faultBar: !document.getElementById('faultBar').classList.contains('hidden'),
}));
check('복구 후 다시 🟢', after.state === 'green', after.title);
check('모의 고장 표시줄 사라짐', after.faultBar === false);

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const installVisible = await page.isVisible('#installBtnTop');
check('[📲 앱 설치] 버튼 보임', installVisible);
if (installVisible) {
  await page.click('#installBtnTop');
  await page.waitForSelector('#installHelp:not(.hidden)', { timeout: 8000 });
  const help = await page.evaluate(() => ({
    title: document.getElementById('ihTitle').textContent.trim(),
    steps: document.getElementById('ihSteps').innerText.replace(/\s+/g, ' ').trim(),
  }));
  check('앱 설치 안내 창 열림', !!help.title, help.title + ' / ' + help.steps.slice(0, 80));
}
await page.screenshot({ path: path.join(SHOTS, '03-monitor-mobile.png'), fullPage: false });
await page.click('#ihOk').catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(SHOTS, '03b-monitor-mobile-full.png'), fullPage: true });

/* ── 4) PWA 요건 ────────────────────────── */
const base = URL_ARG.replace(/\/?$/, '/').replace('localhost', '127.0.0.1');
const man = await ctx.request.get(base + 'manifest.json');
const manJson = man.ok() ? await man.json() : null;
check('manifest.json 응답', man.ok(), `HTTP ${man.status()}`);
if (manJson) {
  check('start_url·scope 독립', manJson.start_url === '/younggo-academy/monitor/' && manJson.scope === '/younggo-academy/monitor/', `${manJson.start_url} / ${manJson.scope}`);
  check('아이콘 192·512', (manJson.icons || []).length >= 3, (manJson.icons || []).map((i) => i.sizes).join(','));
}
const swRes = await ctx.request.get(base + 'sw.js');
check('sw.js 응답', swRes.ok(), `HTTP ${swRes.status()}`);
const swState = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? (reg.active ? 'active' : reg.installing ? 'installing' : 'registered') : 'none';
});
check('서비스워커 등록·활성', swState === 'active' || swState === 'installing' || swState === 'registered', swState);
const scope = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.scope : '';
});
check('서비스워커 범위 /monitor/', /\/monitor\/$/.test(scope), scope);

const snapPill = await page.evaluate(() => document.getElementById('snapPill').textContent.trim());
check('자동 점검(스냅샷) 카드 표시', snapPill !== '불러오는 중', snapPill);

/* ── 5) 콘솔 ────────────────────────────── */
const errs = consoleErrors.filter((t) => !/favicon|ResizeObserver/i.test(t));
const probeLogs = errs.filter((t) => /Failed to load resource/i.test(t));
const appErrs = errs.filter((t) => !/Failed to load resource/i.test(t));
check('앱 JS 오류 0건', appErrs.length === 0, appErrs.slice(0, 4).join(' || '));
if (probeLogs.length) {
  console.log(`   참고: 점검 요청의 실패 응답이 브라우저 콘솔에 자동 기록됨 ${probeLogs.length}건 (앱 오류 아님)`);
  console.log('   ' + probeLogs.slice(0, 3).join(' || '));
}
check('콘솔 에러 0건(실패 응답 자동기록 제외)', appErrs.length === 0, `전체 ${errs.length}건 중 앱오류 ${appErrs.length}건`);

await browser.close();

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} 통과`);
console.log('스크린샷:', SHOTS);
process.exit(passed === results.length ? 0 : 1);
