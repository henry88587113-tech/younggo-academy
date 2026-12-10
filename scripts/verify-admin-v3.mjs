/**
 * verify-admin-v3.mjs — 원장님 관리자 전 메뉴 실제 Chromium 클릭 검증.
 *
 * 사이드바 15개 메뉴(Dashboard, 학원정보, 학생관리, 강사관리, 반관리, 숙제관리,
 * 출석관리, 게임관리, 홈페이지 관리, 학습통계, 랭킹, CSV 업로드, 원생 수납관리,
 * 구독 관리, 배틀링고 대회)를 하나씩 열어
 *  - 콘솔 에러 0
 *  - 빈 화면 0
 *  - 주요 버튼(생성/수정/필터/저장) 정상 동작
 * 을 확인하고 리포트를 남긴다.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4789);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports/admin-v3';
const LOCAL = !process.env.BASE;

let server = null;
if (LOCAL) {
  server = spawn('node', ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], {
    cwd: '/workspace/younggo-academy',
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v1', 'owner'); } catch (e) { /* noop */ }
});
const page = await ctx.newPage();
let errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 240)}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 240)}`));
page.on('requestfailed', (r) => {
  const u = r.url();
  if (!/favicon|manifest|audio/.test(u)) errors.push(`[requestfailed] ${u}`);
});

const results = [];

async function goto(route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1800);
}

async function dismiss() {
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(250);
}

async function clickSidebar(label, route) {
  // 실제 사이드바 링크를 클릭한다. (외부 링크는 새 탭이 열린다)
  const link = page.getByRole('link', { name: label, exact: true }).first();
  if (await link.count()) {
    if (label === '배틀링고 대회') {
      const popupPromise = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
      await link.click();
      const popup = await popupPromise;
      const popupUrl = popup ? popup.url() : null;
      if (popup) await popup.close().catch(() => {});
      await page.waitForTimeout(600);
      return { clicked: true, popupUrl, href: await link.getAttribute('href') };
    }
    await link.click();
    await page.waitForTimeout(1800);
    return { clicked: true };
  }
  await goto(route);
  return { clicked: false, fallbackUrl: true };
}

async function runMenu({ label, route, action }) {
  errors = [];
  const item = { label, route, url: '', textLength: 0, heading: '', empty: false, action: null, errors: [] };
  try {
    if (label === 'Dashboard') {
      await goto(route);
    } else {
      item.nav = await clickSidebar(label, route);
    }
    item.url = page.url().replace(BASE, '');
    const text = await page.evaluate(() => document.body.innerText);
    item.textLength = text.length;
    item.heading = text.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 3).join(' | ').slice(0, 120);
    item.empty = text.trim().length < 120 || /페이지를 찾을 수 없습니다/.test(text);
    if (action) item.action = await action();
    await page.screenshot({ path: `${OUT}/${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}.png` });
  } catch (e) {
    item.action = { error: e.message.slice(0, 300) };
  }
  item.errors = errors;
  results.push(item);
  console.log(`${label}: empty=${item.empty} errors=${errors.length} action=${JSON.stringify(item.action)}`);
  await dismiss();
}

async function clickButton(re) {
  const btn = page.getByRole('button', { name: re }).first();
  if (!(await btn.count())) return { clicked: false };
  await btn.click({ timeout: 5000 });
  await page.waitForTimeout(900);
  return { clicked: true };
}

/* ---------------- 1. Dashboard + AI 비서 ---------------- */
await runMenu({
  label: 'Dashboard',
  route: '/academy/dashboard',
  action: async () => {
    const out = {};
    out.aiOpened = (await clickButton(/AI 비서/)).clicked;
    await page.waitForTimeout(600);
    const chip = page.getByRole('button', { name: '초등 문제 추천' }).first();
    out.chipClicked = await chip.count() > 0;
    if (out.chipClicked) {
      await chip.click();
      await page.waitForTimeout(1200);
    }
    const text = await page.evaluate(() => document.body.innerText);
    out.reply = text.includes('초등 레벨 문제');
    await page.screenshot({ path: `${OUT}/dashboard-ai-assistant.png` });
    await dismiss();
    return out;
  },
});

/* ---------------- 2. 학원정보 (수정 → 저장) ---------------- */
await runMenu({
  label: '학원정보',
  route: '/academy/profile',
  action: async () => {
    const edit = await clickButton(/브랜드 수정/);
    const save = await clickButton(/^저장/);
    const text = await page.evaluate(() => document.body.innerText);
    return { edit: edit.clicked, save: save.clicked, saved: /수정되었|저장되었|저장 완료/.test(text) };
  },
});

/* ---------------- 3. 학생관리 (생성 다이얼로그 + 상태 필터) ---------------- */
await runMenu({
  label: '학생관리',
  route: '/academy/students',
  action: async () => {
    const created = await clickButton(/학생 생성/);
    const dialog = (await page.getByRole('dialog').count()) > 0;
    await dismiss();
    // 필터 Select 열기
    const trigger = page.getByRole('combobox').first();
    const filterOpen = await trigger.count() > 0;
    if (filterOpen) {
      await trigger.click();
      await page.waitForTimeout(400);
      const opt = page.getByRole('option').nth(1);
      if (await opt.count()) await opt.click();
      await page.waitForTimeout(700);
    }
    return { createClicked: created.clicked, dialog, filterOpen };
  },
});

/* ---------------- 4. 강사관리 ---------------- */
await runMenu({
  label: '강사관리',
  route: '/academy/teachers',
  action: async () => {
    const created = await clickButton(/강사 생성/);
    const dialog = (await page.getByRole('dialog').count()) > 0;
    await dismiss();
    return { createClicked: created.clicked, dialog };
  },
});

/* ---------------- 5. 반관리 ---------------- */
await runMenu({
  label: '반관리',
  route: '/academy/classes',
  action: async () => {
    const created = await clickButton(/반 생성/);
    const dialog = (await page.getByRole('dialog').count()) > 0;
    await dismiss();
    return { createClicked: created.clicked, dialog };
  },
});

/* ---------------- 6. 숙제관리 ---------------- */
await runMenu({
  label: '숙제관리',
  route: '/academy/assignments',
  action: async () => {
    const created = await clickButton(/숙제 만들기/);
    const dialog = (await page.getByRole('dialog').count()) > 0;
    await dismiss();
    return { createClicked: created.clicked, dialog };
  },
});

/* ---------------- 7. 출석관리 (반 필터) ---------------- */
await runMenu({
  label: '출석관리',
  route: '/academy/attendance',
  action: async () => {
    const trigger = page.getByRole('combobox').first();
    if (!(await trigger.count())) return { filterOpen: false };
    await trigger.click();
    await page.waitForTimeout(400);
    const opts = page.getByRole('option');
    const count = await opts.count();
    if (count > 1) await opts.nth(1).click();
    await page.waitForTimeout(900);
    const text = await page.evaluate(() => document.body.innerText);
    return { filterOpen: true, options: count, hasTable: /출석|학생/.test(text) };
  },
});

/* ---------------- 8. 게임관리 (토글 + 문제 다이얼로그 + 실행 버튼) ---------------- */
await runMenu({
  label: '게임관리',
  route: '/academy/games',
  action: async () => {
    const sw = page.getByRole('switch').first();
    const hasSwitch = await sw.count() > 0;
    if (hasSwitch) {
      await sw.click();
      await page.waitForTimeout(700);
      await sw.click();
      await page.waitForTimeout(500);
    }
    const playButtons = await page.getByRole('button', { name: /실행/ }).count();
    const qBtn = page.getByRole('button', { name: /문제/ }).first();
    let dialog = false;
    if (await qBtn.count()) {
      await qBtn.click();
      await page.waitForTimeout(800);
      dialog = /문제 관리|문제 목록|문제 등록/.test(await page.evaluate(() => document.body.innerText));
      await dismiss();
    }
    return { hasSwitch, playButtons, dialog };
  },
});

/* ---------------- 9. 홈페이지 관리 (저장) ---------------- */
await runMenu({
  label: '홈페이지 관리',
  route: '/academy/website',
  action: async () => {
    const saved = await clickButton(/^저장$/);
    await page.waitForTimeout(1200);
    const text = await page.evaluate(() => document.body.innerText);
    return { saveClicked: saved.clicked, toast: /저장되었|저장 완료|저장했습니다/.test(text) };
  },
});

/* ---------------- 10. 학습통계 ---------------- */
await runMenu({
  label: '학습통계',
  route: '/academy/analytics',
  action: async () => {
    const triggers = await page.getByRole('combobox').count();
    let opened = false;
    if (triggers) {
      await page.getByRole('combobox').first().click();
      await page.waitForTimeout(400);
      const opts = page.getByRole('option');
      if (await opts.count() > 1) { await opts.nth(1).click(); opened = true; }
      await page.waitForTimeout(900);
    }
    const text = await page.evaluate(() => document.body.innerText);
    return { selectCount: triggers, filterChanged: opened, hasChart: text.length > 300 };
  },
});

/* ---------------- 11. 랭킹 (기간/범위 전환) ---------------- */
await runMenu({
  label: '랭킹',
  route: '/academy/ranking',
  action: async () => {
    const byClass = await clickButton(/^반별$/);
    await page.waitForTimeout(700);
    // 기간 Select (주간)
    const periodTrigger = page.getByRole('combobox').first();
    if (await periodTrigger.count()) {
      await periodTrigger.click();
      await page.waitForTimeout(350);
      const opt = page.getByRole('option', { name: '주간' }).first();
      if (await opt.count()) await opt.click();
      await page.waitForTimeout(700);
    }
    // 반 Select
    const combos = await page.getByRole('combobox').count();
    if (combos > 1) {
      await page.getByRole('combobox').nth(1).click();
      await page.waitForTimeout(400);
      const classOpt = page.getByRole('option').nth(1);
      if (await classOpt.count()) await classOpt.click();
      await page.waitForTimeout(1200);
    }
    const text = await page.evaluate(() => document.body.innerText);
    return { byClass: byClass.clicked, combos, rows: /랭킹|정확도|점수|참여/.test(text) && !/랭킹 데이터가 없습니다/.test(text) };
  },
});

/* ---------------- 12. CSV 업로드 ---------------- */
await runMenu({
  label: 'CSV 업로드',
  route: '/academy/csv-import',
  action: async () => {
    const text = await page.evaluate(() => document.body.innerText);
    return { hasWizard: /CSV|업로드|템플릿|미리보기/.test(text), textLength: text.length };
  },
});

/* ---------------- 13. 원생 수납관리 (필터) ---------------- */
await runMenu({
  label: '원생 수납관리',
  route: '/academy/tuition',
  action: async () => {
    const unpaid = await clickButton(/^미납만$/);
    await page.waitForTimeout(700);
    const paid = await clickButton(/^완납만$/);
    await page.waitForTimeout(700);
    await clickButton(/^전체$/);
    const text = await page.evaluate(() => document.body.innerText);
    return { unpaid: unpaid.clicked, paid: paid.clicked, hasRows: /원생|수강료|미납/.test(text) };
  },
});

/* ---------------- 14. 구독 관리 ---------------- */
await runMenu({
  label: '구독 관리',
  route: '/academy/billing',
  action: async () => {
    const text = await page.evaluate(() => document.body.innerText);
    return { hasPlan: /플랜|구독|결제/.test(text), purchaseButtons: (text.match(/구독 시작/g) || []).length };
  },
});

/* ---------------- 15. 배틀링고 대회 (외부 링크) ---------------- */
await runMenu({
  label: '배틀링고 대회',
  route: '/academy/dashboard',
  action: async () => {
    const link = page.locator('a[href*="battlelingo.com/tournament"]').first();
    const href = await link.count() ? await link.getAttribute('href') : null;
    const text = await page.evaluate(() => document.body.innerText);
    return { linkFound: !!href, href: href ? href.slice(0, 160) : null, labelVisible: text.includes('배틀링고 대회') };
  },
});

/* ---------------- 사이드바 15개 메뉴 존재 확인 ---------------- */
await goto('/academy/dashboard');
const sidebarText = await page.evaluate(() => document.body.innerText);
const MENU_LABELS = ['Dashboard', '학원정보', '학생관리', '강사관리', '반관리', '숙제관리', '출석관리', '게임관리', '홈페이지 관리', '학습통계', '랭킹', 'CSV 업로드', '원생 수납관리', '구독 관리', '배틀링고 대회'];
const missing = MENU_LABELS.filter((m) => !sidebarText.includes(m));

const summary = {
  base: BASE,
  menusChecked: results.length,
  emptyScreens: results.filter((r) => r.empty).map((r) => r.label),
  menusWithErrors: results.filter((r) => r.errors.length).map((r) => ({ label: r.label, errors: r.errors })),
  totalConsoleErrors: results.reduce((n, r) => n + r.errors.length, 0),
  sidebarMenus: MENU_LABELS.length,
  sidebarMissing: missing,
  results,
};

fs.writeFileSync(`${OUT}/verify-admin-v3.json`, JSON.stringify(summary, null, 2));
fs.mkdirSync('/workspace/reports', { recursive: true });
fs.copyFileSync(`${OUT}/verify-admin-v3.json`, '/workspace/reports/verify-admin-v3.json');
console.log('\n=== SUMMARY ===');
console.log(JSON.stringify({ ...summary, results: undefined }, null, 2));

await browser.close();
if (server) server.kill('SIGKILL');
