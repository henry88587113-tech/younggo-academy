import { chromium } from 'playwright';
const BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/audit-playon';
const stamp = Date.now().toString().slice(-5);
const browser = await chromium.launch();

// 읽기 쉐도잉 (데스크톱·모바일)
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const p = await ctx.newPage();
await p.goto(BASE + '#/reading', { waitUntil: 'domcontentloaded' });
await p.getByTestId('reading-player').waitFor({ timeout: 30000 });
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/proof-reading-${stamp}.png` });
await p.locator('[data-line-index="2"]').click();
await p.waitForTimeout(1000);
await p.screenshot({ path: `${OUT}/proof-reading-line3-${stamp}.png` });

// 학생 홈 (새 카드 2종)
const sCtx = await browser.newContext({ viewport: { width: 1280, height: 1100 }, locale: 'ko-KR' });
await sCtx.addInitScript(() => { try { localStorage.setItem('younggo_academy_demo_role_v2', 'student'); } catch (e) {} });
const sp = await sCtx.newPage();
await sp.goto(BASE + '#/student/home', { waitUntil: 'domcontentloaded' });
await sp.waitForTimeout(4500);
await sp.screenshot({ path: `${OUT}/proof-student-home-${stamp}.png`, fullPage: false });

// 본사: PIN → 대시보드 / 결제 테스트실
const hCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' });
const hp = await hCtx.newPage();
await hp.goto(BASE + '#/hq/dashboard', { waitUntil: 'domcontentloaded' });
await hp.getByTestId('hq-pin-input').waitFor({ timeout: 40000 }).catch(() => {});
if (await hp.getByTestId('hq-pin-input').count()) {
  await hp.getByTestId('hq-pin-input').fill((process.env.HQ_PIN || ''));
  await hp.getByTestId('hq-pin-submit').click();
  await hp.waitForTimeout(6000);
}
await hp.screenshot({ path: `${OUT}/proof-hq-dashboard-${stamp}.png` });
await hp.goto(BASE + '#/hq/payment-lab', { waitUntil: 'domcontentloaded' });
await hp.waitForTimeout(4000);
await hp.screenshot({ path: `${OUT}/proof-payment-lab-${stamp}.png` });
await hp.goto(BASE + '#/hq/questions', { waitUntil: 'domcontentloaded' });
await hp.waitForTimeout(4000);
await hp.screenshot({ path: `${OUT}/proof-hq-questions-${stamp}.png` });

// 원장: 수납·출석 (PIN 세션 유지한 채 역할 전환은 불가하므로 새 컨텍스트)
const oCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' });
await oCtx.addInitScript(() => { try { localStorage.setItem('younggo_academy_demo_role_v2', 'owner'); } catch (e) {} });
const op = await oCtx.newPage();
await op.goto(BASE + '#/academy/tuition', { waitUntil: 'domcontentloaded' });
await op.waitForTimeout(4500);
await op.screenshot({ path: `${OUT}/proof-owner-tuition-${stamp}.png` });

await browser.close();
console.log('proof captured', stamp);
