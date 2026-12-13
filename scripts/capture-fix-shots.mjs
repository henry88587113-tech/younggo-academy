import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/younggo-academy';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });

for (const [tag, vp] of [['desktop', { width: 1440, height: 980 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'ko-KR', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route('**/tutor_usage_logs**', (r) => r.abort());
  await page.goto(BASE + '#/intro/tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 45000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/fix-tutor-${tag}.png`, fullpage: false });
  const status = await page.locator('[data-testid="tutor-engine-status"]').innerText();
  console.log(tag, '|', status.replace(/\n+/g, ' · '));
  await ctx.close();
}
await browser.close();
