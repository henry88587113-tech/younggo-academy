/**
 * smoke-v7.mjs — V7 변경 후 주요 라우트 콘솔 에러/빈 화면 스모크 테스트 (라이브)
 */
import { chromium } from 'playwright';

const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

const routes = [
  { path: '/', role: 'hq' },
  { path: '/features', role: 'hq' },
  { path: '/demo', role: 'hq' },
  { path: '/contact', role: 'hq' },
  { path: `/p/absence?code=ACE-ENG&student=stu_ace_6&date=${today}`, role: 'hq' },
  { path: '/hq/dashboard', role: 'hq' },
  { path: '/hq/franchise-inquiries', role: 'hq' },
  { path: '/academy/dashboard', role: 'owner' },
  { path: '/academy/attendance', role: 'owner' },
  { path: '/academy/students', role: 'owner' },
  { path: '/student/home', role: 'student' },
];

const browser = await chromium.launch();
let bad = 0;

for (const r of routes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript((role) => {
    try { localStorage.setItem('younggo_academy_demo_role_v1', role); } catch (e) { /* noop */ }
  }, r.role);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.goto(`${LIVE}#${r.path}`, { waitUntil: 'load', timeout: 90000 });
  // Firestore 첫 연결·조회를 기다린다 (스플래시 → 앱 렌더)
  await page.waitForTimeout(7000);
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 90);

  let overflow = 'none';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  const width = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  if (width.sw > width.cw + 1) overflow = `${width.sw}>${width.cw}`;

  const ok = errors.length === 0 && text.length > 20 && overflow === 'none';
  if (!ok) bad += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${r.path} (${text.length} chars, mobile overflow: ${overflow}) ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();
}

await browser.close();
console.log(bad === 0 ? 'ALL OK' : `${bad} problem route(s)`);
process.exit(bad === 0 ? 0 : 1);
