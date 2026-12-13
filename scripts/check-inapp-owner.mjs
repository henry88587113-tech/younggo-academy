import { chromium, devices } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/younggo-academy';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();

// 1) 카카오톡 인앱 브라우저 흉내
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'ko-KR',
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.4.0',
  });
  const page = await ctx.newPage();
  await page.route('**/tutor_usage_logs**', (r) => r.abort());
  await page.goto(BASE + '#/intro/tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('[data-testid="tutor-call-start"]').waitFor({ timeout: 45000 });
  await page.waitForTimeout(1500);
  const hint = await page.locator('[data-testid="tutor-inapp-hint"]').innerText().catch(() => '');
  console.log('kakao inapp hint:', hint ? 'SHOWN — ' + hint.replace(/\s+/g, ' ').slice(0, 90) : 'MISSING');
  await page.screenshot({ path: `${OUT}/fix-tutor-inapp.png` });
  await ctx.close();
}

// 2) 원장님 미리보기 화면 (같은 패널 다른 변형)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 980 }, locale: 'ko-KR' });
  await ctx.addInitScript(() => { try { window.localStorage.setItem('younggo_academy_demo_role_v1', 'owner'); } catch (e) {} });
  const page = await ctx.newPage();
  await page.route('**/tutor_usage_logs**', (r) => r.abort());
  await page.goto(BASE + '#/academy/ai-tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const body = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  console.log('owner ai-tutor:', body.slice(0, 120));
  console.log('voice test btn:', await page.locator('[data-testid="tutor-voice-test"]').count());
  await page.screenshot({ path: `${OUT}/fix-owner-ai-tutor.png` });
  await ctx.close();
}
await browser.close();
