/** 라이브 최종 확인 — 가맹점 공개 페이지·원장 게임관리 카탈로그·카드 뒤집기 화면 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy';
const OUT = '/workspace/tmp/shots-20261214';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`${page.url()} :: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`${page.url()} :: PAGEERROR ${e.message}`));
const log = (ok, label, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);

// 1) 가맹점 공개 페이지 (ACE 영어학원)
await page.goto(`${BASE}/#/a/ACE-ENG`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);
const siteText = await page.locator('body').innerText();
await page.screenshot({ path: path.join(OUT, 'academy-site.png'), fullPage: true });
const siteGames = ['카드 뒤집기', '시간 제한 퀴즈', '동의어 찾기', '문맥에 맞는 단어 찾기', '문장 패턴 바꾸기', '문장 패턴 훈련', '문장 늘리기', '모의고사', '따라 말하기', '단어 빠르게 맞추기'];
const missingSite = siteGames.filter((g) => !siteText.includes(g));
log(missingSite.length === 0, '가맹점 공개 페이지에 신규 10종 노출', missingSite.length ? `없음: ${missingSite.join(', ')}` : '10/10');

// 2) 원장 게임관리
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.setItem('younggo_academy_demo_role_v2', 'owner'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.goto(`${BASE}/#/academy/games`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const acadText = await page.locator('body').innerText();
await page.screenshot({ path: path.join(OUT, 'academy-games.png'), fullPage: true });
const missingAcad = siteGames.filter((g) => !acadText.includes(g));
log(missingAcad.length === 0, '원장 게임관리에 신규 10종 카드', missingAcad.length ? `없음: ${missingAcad.join(', ')}` : '10/10');

// 3) 카드 뒤집기 화면 (뒷면 물음표)
await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-testid="public-demo-card-GAME-008"]').waitFor({ timeout: 25000 }).catch(() => {});
await page.locator('[data-testid="public-demo-card-GAME-008"]').click({ force: true }).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const b = [...dlg.querySelectorAll('button')].find((x) => x.getAttribute('data-testid') === 'demo-start');
  if (b) b.click();
});
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'cardflip-live.png') });
log((await page.locator('[data-testid="flip-cards"]').count()) > 0, '카드 뒤집기 화면 표시');

await browser.close();
console.log('console errors', errors.length);
[...new Set(errors)].slice(0, 10).forEach((e) => console.log(e));
