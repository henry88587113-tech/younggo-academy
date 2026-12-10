/**
 * capture-live.mjs — 라이브 URL 실브라우저 검증 + 스크린샷 캡처.
 *
 * 실행: PLAYWRIGHT_BROWSERS_PATH=... node capture-live.mjs
 * 결과: battlelingo/captures/younggo-academy/*.png + 콘솔 에러 리포트
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';

const SHOTS = [
  { file: '01-public-home', route: '/', role: 'hq' },
  { file: '02-hq-dashboard', route: '/hq/dashboard', role: 'hq' },
  { file: '03-academy-dashboard', route: '/academy/dashboard', role: 'owner' },
  { file: '04-academy-website', route: '/academy/website', role: 'owner' },
  { file: '05-student-home', route: '/student/home', role: 'student' },
];

const VIEWPORTS = [
  { key: '', width: 1280, height: 800 },
  { key: '-mobile', width: 390, height: 844 },
];

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const results = [];

for (const vp of VIEWPORTS) {
  for (const shot of SHOTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    await ctx.addInitScript(
      ([role]) => {
        try {
          localStorage.setItem('younggo_academy_demo_role_v1', role);
        } catch (e) {
          /* noop */
        }
      },
      [shot.role]
    );
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 200)}`);
    });
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 200)}`));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`);
    });
    page.on('requestfailed', (r) => errors.push(`[requestfailed] ${r.url()}`));

    const url = `${LIVE}#${shot.route}`;
    await page.goto(url, { waitUntil: 'load', timeout: 60000 }).catch((e) => errors.push(`[goto] ${e.message}`));
    await page.waitForTimeout(3000);

    const overflow = await page.evaluate(() => {
      const de = document.documentElement;
      return { scrollW: de.scrollWidth, clientW: de.clientWidth };
    });
    const text = await page.evaluate(() => document.body.innerText.slice(0, 160).replace(/\n+/g, ' | '));
    const file = path.join(OUT, `${shot.file}${vp.key}.png`);
    await page.screenshot({ path: file });

    results.push({
      viewport: `${vp.width}x${vp.height}`,
      page: shot.file,
      url: page.url(),
      file,
      errors,
      overflowX: overflow.scrollW > overflow.clientW + 1 ? `${overflow.scrollW}>${overflow.clientW}` : 'none',
      text,
    });
    await ctx.close();
  }
}

await browser.close();

const report = JSON.stringify(results, null, 2);
fs.writeFileSync(path.join(OUT, 'verify-report.json'), report);
console.log(report);
