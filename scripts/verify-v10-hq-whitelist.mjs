/**
 * verify-v10-hq-whitelist.mjs — 본사 관리자 이메일 화이트리스트 검증 (실로그인 시뮬레이션)
 *
 * 실제 구글 로그인은 자동화할 수 없으므로, 앱의 세션 브리지에
 * '실제 로그인 사용자'를 주입해 HQ 판정 경로(auth_getHQContext → hqAuth.ts)를 그대로 태운다.
 *
 * 확인
 *  ① 로그인 전(guest) → /#/hq/dashboard 는 로그인 화면 + '본사 관리자 전용' 번호 입력칸
 *  ② henry88587113@gmail.com (role 'user' 문서) → 화이트리스트로 HQ 통과 (승격 전에도 열린다)
 *  ③ 화이트리스트가 아닌 계정(원장 이메일) → HQ 차단 화면(접근 권한이 없습니다)
 *
 * 사용: node scripts/verify-v10-hq-whitelist.mjs   (Vite 개발 서버를 스스로 띄운다)
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4798);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports/verify-v10-hq-whitelist.json';
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/battlelingo/captures/younggo-academy';
fs.mkdirSync('/workspace/reports', { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

const dev = spawn('node', ['node_modules/.bin/vite', '--port', String(PORT), '--strictPort'], {
  cwd: '/workspace/younggo-academy',
  stdio: 'ignore',
});

// 개발 서버가 뜰 때까지 기다린다
for (let i = 0; i < 60; i += 1) {
  try {
    const res = await fetch(`${BASE}/`);
    if (res.ok) break;
  } catch (e) {
    /* 아직 준비 중 */
  }
  await new Promise((r) => setTimeout(r, 1000));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v1', 'guest');
  } catch (e) {
    /* noop */
  }
});

const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 240));
});
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 240)}`));

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/** 페이지 새로고침 없이 해시 라우팅만 바꾼다 (주입한 세션 유지). */
async function goHash(route) {
  await page.evaluate((r) => {
    window.location.hash = `#${r}`;
  }, route);
}

/** 실제 로그인 사용자를 주입하고 AuthContext 재조회를 유도한다. */
async function simulateRealUser(user) {
  return page.evaluate(async (u) => {
    // 개발 서버는 base('/younggo-academy/') 아래에서 모듈을 제공한다.
    const base = '/younggo-academy/';
    const sb = await import(`${base}src/api/sessionBridge.js`);
    sb.setRealUser(u);
    const ls = await import(`${base}src/api/localSession.js`);
    ls.setDemoRoleKey('hq'); // 세션 재조회 트리거 (실제 로그인 사용자가 우선한다)
  }, user);
}

try {
  await page.goto(`${BASE}/#/hq/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.getByTestId('hq-pin-form').waitFor({ state: 'visible', timeout: 20000 });
  check('① 로그인 전 HQ → 로그인 화면 + 관리자 번호 입력칸', page.url().includes('/login'), page.url());

  // ② 본사 관리자 이메일 (User 문서는 아직 role 'user' — 승격 전 상태를 흉내낸다)
  await simulateRealUser({
    id: 'u_sim_henry',
    email: 'henry88587113@gmail.com',
    full_name: '성헌',
    role: 'user',
  });
  await goHash('/hq/dashboard');
  await page.waitForTimeout(3500);
  const hqBody = await page.innerText('body');
  check(
    '② henry88587113@gmail.com → HQ 대시보드 통과 (화이트리스트)',
    !hqBody.includes('접근 권한이 없습니다') && !page.url().includes('/login'),
    page.url()
  );
  await page.screenshot({ path: `${SHOT_DIR}/v10-hq-whitelist.png` });

  await goHash('/hq/franchise-inquiries');
  await page.waitForTimeout(3000);
  const fiBody = await page.innerText('body');
  check(
    '② 가맹신청 관리도 열림 (가맹 메일 설정 패널 포함)',
    fiBody.includes('가맹신청 관리') && (await page.getByTestId('emailjs-settings-panel').count()) === 1
  );

  // ③ 화이트리스트가 아닌 계정 → 차단
  await goHash('/');
  await page.waitForTimeout(800);
  await simulateRealUser({
    id: 'u_sim_owner',
    email: 'owner@ace-english.kr',
    full_name: '김서연 원장',
    role: 'user',
  });
  await goHash('/hq/dashboard');
  await page.waitForTimeout(3500);
  const denied = await page.innerText('body');
  check('③ 일반 계정 → HQ 차단 화면', denied.includes('접근 권한이 없습니다'), page.url());
  check('③ 차단 화면에서도 관리자 번호 입력 가능', (await page.getByTestId('hq-pin-input').count()) === 1);
} catch (e) {
  check('예외 없이 전 과정 완료', false, String(e?.message).slice(0, 300));
}

check('콘솔 에러 0', errors.length === 0, errors.slice(0, 4).join(' | '));

const passed = results.filter((r) => r.ok).length;
fs.writeFileSync(
  OUT,
  JSON.stringify({ base: BASE, generated_at: new Date().toISOString(), passed, total: results.length, results, console_errors: errors }, null, 2)
);
await browser.close();
dev.kill('SIGTERM');
console.log(`\n${passed}/${results.length} checks passed · ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
