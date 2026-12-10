/**
 * capture-v3.mjs — 3단계 라이브 캡처 (battlelingo/captures/younggo-academy/v3-*.png)
 *
 *  1) v3-academy-main.png     모범 가맹점 메인 /a/ACE-ENG (전체 흐름)
 *  2) v3-level-game-play.png  레벨별 게임 플레이 (수능 · 지문/빈칸)
 *  3) v3-academy-ranking.png  학원 자체 실시간 TOP 랭킹 (레벨 탭)
 *  4) v3-admin-menus.png      원장님 관리자 (사이드바 15개 메뉴)
 *
 * 실행: PLAYWRIGHT_BROWSERS_PATH=... LD_LIBRARY_PATH=... node scripts/capture-v3.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const LIVE = process.env.LIVE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = process.env.OUT || '/workspace/battlelingo/captures/younggo-academy';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const errors = [];

async function open(role) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (role) {
    await ctx.addInitScript(([r]) => {
      try { localStorage.setItem('younggo_academy_demo_role_v1', r); } catch (e) { /* noop */ }
    }, [role]);
  }
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 200)}`));
  return { ctx, page };
}

/* 1) 모범 가맹점 메인 */
{
  const { ctx, page } = await open(null);
  await page.goto(`${LIVE}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('#games', { timeout: 60000 });
  await page.waitForSelector('#academy-ranking .border-b', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/v3-academy-main.png`, fullPage: true });
  await ctx.close();
}

/* 2) 레벨별 게임 플레이 (수능 · 지문/빈칸) */
{
  const { ctx, page } = await open('student');
  await page.goto(`${LIVE}#/student/games/GAME-006`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(2200);
  await page.getByRole('button', { name: /^수능/ }).first().click();
  await page.waitForTimeout(2600);
  // 실제 플레이 화면 — 지문(수능 빈칸추론) 문제가 나올 때까지 진행
  for (let i = 0; i < 5; i += 1) {
    const body = await page.evaluate(() => document.body.innerText);
    if (body.includes('지문')) break;
    const option = page.locator('button.rounded-xl.border-2').first();
    if (await option.count()) {
      await option.click();
      await page.waitForTimeout(700);
    }
    const next = page.getByRole('button', { name: /다음 문제/ }).first();
    if (await next.count()) {
      await next.click();
      await page.waitForTimeout(700);
    } else {
      break;
    }
  }
  const option = page.locator('button.rounded-xl.border-2').first();
  if (await option.count()) {
    await option.click();
    await page.waitForTimeout(900);
  }
  await page.screenshot({ path: `${OUT}/v3-level-game-play.png` });
  await ctx.close();
}

/* 3) 학원 자체 랭킹 (초등 탭) */
{
  const { ctx, page } = await open(null);
  await page.goto(`${LIVE}#/a/ACE-ENG`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForSelector('#academy-ranking .border-b', { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.locator('#academy-ranking').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const tab = page.locator('#academy-ranking').getByRole('button', { name: '초등', exact: true }).first();
  if (await tab.count()) {
    await tab.click();
    await page.waitForTimeout(700);
  }
  await page.locator('#academy-ranking').screenshot({ path: `${OUT}/v3-academy-ranking.png` });
  await ctx.close();
}

/* 4) 원장님 관리자 — 사이드바 15개 메뉴 */
{
  const { ctx, page } = await open('owner');
  await page.goto(`${LIVE}#/academy/dashboard`, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/v3-admin-menus.png` });
  // 추가 증거: AI 비서 레벨 문제 추천
  const ai = page.getByRole('button', { name: /AI 비서/ }).first();
  if (await ai.count()) {
    await ai.click();
    await page.waitForTimeout(700);
    const chip = page.getByRole('button', { name: '수능 문제 추천' }).first();
    if (await chip.count()) {
      await chip.click();
      await page.waitForTimeout(1200);
    }
    await page.screenshot({ path: `${OUT}/v3-admin-ai-level.png` });
  }
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify({ live: LIVE, out: OUT, errors }, null, 2));
