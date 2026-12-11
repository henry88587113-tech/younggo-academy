/**
 * verify-public-regression.mjs — 이번 배포로 기존 기능이 깨지지 않았는지 확인
 *  · /demo 페이지가 8종 게임 로컬 체험으로 열린다
 *  · 읽기 쉐도잉(#/reading) 정상 로드
 *  · 본사(#/hq/dashboard)는 PIN/로그인 없이 막힌다 (게스트 기본 역할 유지)
 *  · 벌집 1:1 온라인 모드 UI 유지(방 만들기/코드 입장)
 *  · 로고 노출, 콘솔 에러 0
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures';
const PREFIX = 'playon-public-demo';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const log = (n, ok, d = '') => { results.push({ n, ok, d }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${n}${d ? ' · ' + d : ''}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 160)));

// 1) /demo
await page.goto(`${BASE}#/demo`, { waitUntil: 'load' });
await page.waitForSelector('[data-testid="public-demo-section"]', { timeout: 40000 });
await page.waitForTimeout(500);
log('/demo: 8종 게임 체험 카드', (await page.locator('[data-testid^="public-demo-card-"]').count()) === 8);
await page.screenshot({ path: `${OUT}/${PREFIX}-demo-page.png` });

// 2) 읽기 쉐도잉
await page.goto(`${BASE}#/reading`, { waitUntil: 'load' });
await page.waitForTimeout(3500);
const readingText = await page.locator('body').innerText();
log('읽기 쉐도잉 페이지 유지', /쉐도잉|따라 읽|reading/i.test(readingText), readingText.replace(/\n/g, ' ').slice(0, 70));
await page.screenshot({ path: `${OUT}/${PREFIX}-reading-page.png` });

// 3) 본사 보호
await page.goto(`${BASE}#/hq/dashboard`, { waitUntil: 'load' });
await page.waitForTimeout(3500);
const hqText = await page.locator('body').innerText();
const hqUrls = page.url();
const hqBlocked = /접속 번호|PIN|로그인|권한|관리자/i.test(hqText) && !/대시보드[\s\S]{0,40}전체 학생/.test(hqText);
log('본사 화면 게스트 차단 유지', hqBlocked, hqText.replace(/\n/g, ' ').slice(0, 80));
log('본사 접근 시 URL', true, hqUrls.split('#')[1] || hqUrls);

// 4) 벌집 온라인 1:1 UI
await page.goto(`${BASE}#/honeycomb`, { waitUntil: 'load' });
await page.waitForSelector('[data-testid="honeycomb-game"]', { timeout: 40000 });
await page.waitForTimeout(500);
await page.locator('[data-testid="hc-mode-online"]').click();
await page.waitForTimeout(300);
log('벌집 1:1 온라인 모드 UI 유지', (await page.locator('[data-testid="hc-create-room"]').isVisible()) && (await page.locator('[data-testid="hc-join-code"]').isVisible()));
await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-online-ui.png` });
const logoVisible = await page.locator('header img, header svg').first().isVisible().catch(() => false);
log('새 로고 노출', logoVisible);

log('콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
console.log(failed.length === 0 ? 'ALL_OK' : 'HAS_FAIL');
