/**
 * sweep-playon.mjs — 플레이온 주요 화면 콘솔 에러 스윕 (읽기 전용 화면만)
 * 실행: BASE=<dist 서버 주소> node scripts/sweep-playon.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:4180/younggo-academy/';
const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy/sweep';
fs.mkdirSync(OUT, { recursive: true });

const ROLE_KEY = 'younggo_academy_demo_role_v1';
const ROUTES = {
  guest: [
    ['home', '/'],
    ['intro', '/intro'],
    ['intro-tutor', '/intro/tutor'],
    ['features', '/features'],
    ['academy-site', '/a/ACE-ENG'],
    ['demo-games', '/demo'],
    ['login', '/login'],
  ],
  student: [
    ['student-home', '/student/home'],
    ['student-games', '/student/games'],
    ['student-tutor', '/student/tutor'],
    ['student-history', '/student/history'],
    ['student-ranking', '/student/ranking'],
  ],
  owner: [
    ['owner-dashboard', '/academy/dashboard'],
    ['owner-students', '/academy/students'],
    ['owner-games', '/academy/games'],
    ['owner-ai-tutor', '/academy/ai-tutor'],
    ['owner-website', '/academy/website'],
    ['owner-ranking', '/academy/ranking'],
  ],
  hq: [
    ['hq-dashboard', '/hq/dashboard'],
    ['hq-academies', '/hq/academies'],
    ['hq-students', '/hq/students'],
    ['hq-analytics', '/hq/analytics'],
    ['hq-games', '/hq/games'],
    ['hq-ai-tutor', '/hq/ai-tutor'],
  ],
};

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const rows = [];
for (const [role, routes] of Object.entries(ROUTES)) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 940 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(([k, v]) => { try { window.localStorage.setItem(k, v); } catch (e) { /* noop */ } }, [ROLE_KEY, role]);
  const page = await ctx.newPage();
  const bucket = [];
  page.on('console', (m) => { if (m.type() === 'error') bucket.push(`c:${m.text().slice(0, 180)}`); });
  page.on('pageerror', (e) => bucket.push(`p:${e.message.slice(0, 180)}`));
  for (const [name, route] of routes) {
    bucket.length = 0;
    let navErr = '';
    try {
      await page.goto(BASE + '#' + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
    } catch (e) { navErr = e.message.slice(0, 120); }
    await page.waitForTimeout(route === '/' ? 7000 : 4200);
    const text = await page.locator('main').innerText().catch(() => '');
    const errs = [...new Set(bucket)].filter((x) => !/favicon/.test(x));
    rows.push({ role, name, route, head: text.replace(/\s+/g, ' ').slice(0, 160), errs, navErr, overflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2) });
    console.log(`${role}/${name} main=${text.length}c errs=${errs.length} ${errs[0] || ''}${navErr ? ` NAVERR ${navErr}` : ''}`);
    if (route === '/intro/tutor' || route === '/student/tutor' || route === '/academy/ai-tutor') {
      await page.screenshot({ path: path.join(OUT, `sweep-${role}-${name}.png`) }).catch(() => {});
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify(rows, null, 2));
const bad = rows.filter((r) => r.errs.length || r.navErr || r.head.length < 40);
console.log(`\n${rows.length - bad.length}/${rows.length} clean`);
if (bad.length) console.log('BAD:', bad.map((b) => `${b.role}/${b.name}(${b.errs.length}err)`).join(' | '));
