/**
 * audit-walk.mjs — 역할별 전 화면 순회 점검 (라이브)
 * 결과: /workspace/battlelingo/captures/audit-playon/walk.json + 화면 캡처
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/audit-playon';
fs.mkdirSync(OUT, { recursive: true });

const ROLE_KEY = 'younggo_academy_demo_role_v1';
const ROUTES = {
  guest: [
    ['home', '/'],
    ['features', '/features'],
    ['intro', '/intro'],
    ['intro-tutor', '/intro/tutor'],
    ['academy-site', '/a/ACE-ENG'],
    ['login', '/login'],
    ['hq-blocked', '/hq/dashboard'],
    ['academy-blocked', '/academy/dashboard'],
    ['payment-lab-blocked', '/hq/payment-lab'],
  ],
  hq: [
    ['hq-dashboard', '/hq/dashboard'],
    ['hq-academies', '/hq/academies'],
    ['hq-franchise', '/hq/franchise-inquiries'],
    ['hq-academies-new', '/hq/academies/new'],
    ['hq-questions', '/hq/questions'],
    ['hq-students', '/hq/students'],
    ['hq-analytics', '/hq/analytics'],
    ['hq-games', '/hq/games'],
    ['hq-ai-tutor', '/hq/ai-tutor'],
    ['hq-logs', '/hq/logs'],
    ['hq-billing', '/hq/billing/plans'],
    ['hq-payment-lab', '/hq/payment-lab'],
    ['hq-csv', '/hq/csv-import'],
  ],
  owner: [
    ['owner-dashboard', '/academy/dashboard'],
    ['owner-profile', '/academy/profile'],
    ['owner-students', '/academy/students'],
    ['owner-teachers', '/academy/teachers'],
    ['owner-classes', '/academy/classes'],
    ['owner-assignments', '/academy/assignments'],
    ['owner-attendance', '/academy/attendance'],
    ['owner-games', '/academy/games'],
    ['owner-ai-tutor', '/academy/ai-tutor'],
    ['owner-website', '/academy/website'],
    ['owner-website-preview', '/academy/website/preview'],
    ['owner-analytics', '/academy/analytics'],
    ['owner-ranking', '/academy/ranking'],
    ['owner-csv', '/academy/csv-import'],
    ['owner-billing', '/academy/billing'],
    ['owner-tuition', '/academy/tuition'],
    ['owner-hq-blocked', '/hq/dashboard'],
    ['owner-payment-lab-blocked', '/hq/payment-lab'],
  ],
  student: [
    ['student-home', '/student/home'],
    ['student-games', '/student/games'],
    ['student-tutor', '/student/tutor'],
    ['student-history', '/student/history'],
    ['student-ranking', '/student/ranking'],
    ['student-hq-blocked', '/hq/dashboard'],
    ['student-payment-lab-blocked', '/hq/payment-lab'],
  ],
};

const results = [];
const browser = await chromium.launch();

for (const [role, routes] of Object.entries(ROUTES)) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(([k, v]) => {
    try { window.localStorage.setItem(k, v); } catch (e) { /* noop */ }
  }, [ROLE_KEY, role]);
  const page = await ctx.newPage();
  const bucket = [];
  page.on('console', (m) => { if (m.type() === 'error') bucket.push('c:' + m.text().slice(0, 160)); });
  page.on('pageerror', (e) => bucket.push('p:' + e.message.slice(0, 160)));
  page.on('requestfailed', (r) => bucket.push('r:' + r.url().slice(-60) + ' ' + (r.failure()?.errorText || '')));

  for (const [name, route] of routes) {
    bucket.length = 0;
    const before = Date.now();
    let navErr = '';
    try {
      await page.goto(BASE + '#' + route, { waitUntil: 'domcontentloaded', timeout: 90000 });
    } catch (e) { navErr = e.message.slice(0, 120); }
    await page.waitForTimeout(role === 'guest' && name === 'home' ? 8000 : 4200);
    const text = await page.locator('body').innerText().catch(() => '');
    const title = await page.title().catch(() => '');
    const bodyLen = text.length;
    const errs = [...new Set(bucket)].filter((x) => !/favicon|status of 404/.test(x));
    results.push({
      role, name, route,
      ms: Date.now() - before,
      title,
      bodyLen,
      head: text.replace(/\s+/g, ' ').slice(0, 500),
      errs,
      navErr,
      screenshot: `walk-${role}-${name}.png`,
    });
    await page.screenshot({ path: path.join(OUT, `walk-${role}-${name}.png`), fullPage: false }).catch(() => {});
    console.log(`${role}/${name} ${bodyLen}c errs=${errs.length} ${errs[0] || ''}`);
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify(results, null, 2));
console.log('done', results.length);
