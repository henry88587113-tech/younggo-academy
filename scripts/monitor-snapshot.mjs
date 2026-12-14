/**
 * monitor-snapshot.mjs — 관제탑의 "최근 자동 브라우저 점검" 기록(snapshot.json) 생성
 *
 *   node scripts/monitor-snapshot.mjs [출력경로]
 *
 * 실제 브라우저(모바일 크기)로 각 사이트의 핵심 화면을 한 번씩 열어
 *   · 화면이 뜨는지(HTTP 상태·응답 시간)
 *   · 우리가 기대하는 화면인지(제목·본문 표식)
 *   · 콘솔에서 진짜 오류가 났는지
 * 를 확인해 public/monitor/snapshot.json 에 남긴다.
 *
 * 주의: 버튼 클릭·대화 시작 같은 조작은 하지 않는다(운영 데이터를 건드리지 않기 위해).
 */
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] || path.resolve('public/monitor/snapshot.json');
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const BASE = {
  bl: 'https://battlelingo.com',
  learn: 'https://henry88587113-tech.github.io/battlelingo-learn/',
  yg: 'https://henry88587113-tech.github.io/speak-young-go/',
  mc: 'https://henry88587113-tech.github.io/korean-click-flow/',
  po: 'https://henry88587113-tech.github.io/younggo-academy/',
};

const ROUTES = [
  { id: 'bl-home', site: 'battlelingo', label: '배틀링고 홈', url: BASE.bl + '/', marker: '배틀링고', where: 'title' },
  { id: 'bl-1219', site: 'battlelingo', label: '배틀링고 /1219', url: BASE.bl + '/1219', marker: '출전', where: 'both' },
  { id: 'bl-learn', site: 'battlelingo', label: 'battlelingo-learn', url: BASE.learn, marker: 'BattleLingo', where: 'title' },

  { id: 'yg-home', site: 'younggo', label: '영고 홈', url: BASE.yg, marker: '영고', where: 'both' },
  { id: 'yg-tutor', site: 'younggo', label: '영고 AI 아바타', url: BASE.yg + '#/ai-tutor', marker: 'Ava', where: 'both' },
  { id: 'yg-study', site: 'younggo', label: '영고 개인레슨', url: BASE.yg + '#/study', marker: 'YOUNGGO', where: 'both' },

  { id: 'mc-home', site: 'malmun', label: '말문클릭 홈', url: BASE.mc, marker: '말문클릭', where: 'both' },
  { id: 'mc-tutor', site: 'malmun', label: '말문클릭 AI 아바타', url: BASE.mc + '#/ai-tutor', marker: '하늘', where: 'both' },
  { id: 'mc-challenge', site: 'malmun', label: '말문클릭 챌린지', url: BASE.mc + 'challenge/', marker: '티키타카', where: 'title' },

  { id: 'po-home', site: 'playon', label: '플레이온 홈', url: BASE.po, marker: '플레이온', where: 'both' },
  { id: 'po-tutor', site: 'playon', label: '플레이온 AI 튜터', url: BASE.po + '#/intro/tutor', marker: 'Ava', where: 'both' },
  { id: 'po-sales', site: 'playon', label: '통합 영업센터', url: BASE.po + 'sales/', marker: '통합 영업센터', where: 'both' },
];

const IGNORE = [
  /ERR_ABORTED/, /ERR_FAILED/, /net::/, /Failed to fetch/, /Aborted/i,
  /favicon/i, /ResizeObserver/i, /Third-party cookie/i, /status of 4\d\d/i,
];

function isRealError(txt) {
  if (!txt) return false;
  return !IGNORE.some((re) => re.test(txt));
}

function stamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function isoLocal(d) {
  const off = -d.getTimezoneOffset();
  const s = new Date(d.getTime() + off * 60000).toISOString().slice(0, 19);
  return `${s}${off >= 0 ? '+' : '-'}${String(Math.floor(Math.abs(off) / 60)).padStart(2, '0')}:${String(Math.abs(off) % 60).padStart(2, '0')}`;
}

const browser = await pw.chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--mute-audio', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=3072'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-G991N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
});

const routes = [];
for (const r of ROUTES) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => { const t = String(e && e.message); if (isRealError(t)) errs.push(t.slice(0, 200)); });

  const t0 = Date.now();
  let status = null;
  let state = 'green';
  let detail = '';
  let title = '';
  try {
    const res = await page.goto(r.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    status = res ? res.status() : null;
    await page.waitForTimeout(3000);
    title = (await page.title()) || '';
    const body = await page.evaluate(() => (document.body ? document.body.innerText.slice(0, 6000) : ''));
    const hay = r.where === 'title' ? title : (r.where === 'body' ? body : title + '\n' + body);
    if (status && status >= 400) {
      state = 'red'; detail = `HTTP ${status}`;
    } else if (!(hay || '').includes(r.marker)) {
      state = 'red'; detail = `화면에 "${r.marker}" 없음`;
    } else {
      detail = `화면 정상 · ${(title || '').slice(0, 40)}`;
    }
  } catch (e) {
    state = 'red';
    detail = '열리지 않음: ' + String(e.message || e).split('\n')[0].slice(0, 120);
  }
  const ms = Date.now() - t0;
  if (errs.length) {
    const uniq = [...new Set(errs)].slice(0, 2);
    if (state === 'green') { state = 'amber'; detail = `화면은 정상 · 콘솔 경고 ${errs.length}건: ${uniq[0].slice(0, 60)}`; }
    else detail += ` · 콘솔오류 ${errs.length}건`;
  }
  routes.push({ id: r.id, site: r.site, label: r.label, url: r.url, state, ms, title: title.slice(0, 60), detail, consoleErrors: errs.length });
  console.log(`${state.toUpperCase().padEnd(6)} ${String(ms).padStart(5)}ms  ${r.label}  ${detail}`);
  await page.close();
}

await ctx.close();
await browser.close();

const ok = routes.filter((r) => r.state === 'green').length;
const failed = routes.filter((r) => r.state !== 'green').length;
const now = new Date();
const snap = {
  checked_at: isoLocal(now),
  checked_at_label: stamp(now),
  total: routes.length,
  ok,
  failed,
  routes,
  note: '브라우저(모바일 크기)가 12개 화면을 실제로 열어 제목·본문을 확인한 기록입니다. 버튼 클릭·대화 시작 같은 조작은 하지 않습니다.',
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(snap, null, 2), 'utf8');
console.log(`\n=> ${OUT}  (정상 ${ok} / 확인 ${failed})`);
process.exit(failed > 0 ? 0 : 0);
