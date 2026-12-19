/**
 * verify-v10-auto-email.mjs — V10 검증
 *   ① 본사 관리자 접속 번호(본사 PIN, 환경변수 HQ_PIN)로 권한 없는 상태에서 HQ 진입
 *   ② 자동 메일(EmailJS) 설정 패널 · 저장 · 테스트 발송
 *   ③ 가맹 승인 → 원장님 이메일로 승인 안내 메일 자동 발송 (EmailJS REST 는 Mock)
 *   ④ 승인 완료 카드의 '승인 메일 재발송' · 실패 시 Gmail 작성 창 폴백
 *   전 구간 콘솔 에러 0
 *
 * 사용:
 *   node scripts/verify-v10-auto-email.mjs                     # 로컬 dist (PIN·설정 패널·테스트 발송)
 *   BASE=https://henry88587113-tech.github.io/younggo-academy \
 *     node scripts/verify-v10-auto-email.mjs                    # 라이브 (승인→자동 발송 전 과정)
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4796);
const LIVE = !!process.env.BASE;
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || `/workspace/reports/verify-v10-auto-email-${LIVE ? 'live' : 'local'}.json`;
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/battlelingo/captures/younggo-academy';

fs.mkdirSync('/workspace/reports', { recursive: true });
fs.mkdirSync(SHOT_DIR, { recursive: true });

const STAMP = String(Date.now()).slice(-5);
const APPLICANT = {
  academy_name: `메일검증 영어학원 ${STAMP}`,
  owner_name: '한지우',
  address: '서울특별시 송파구 올림픽로 300, 4층',
  phone: '02-420-7788',
  email: `mail.verify.${STAMP}@playon-test.kr`,
  code: `mail-verify-${STAMP}`,
};

/** EmailJS Mock — 실제로는 나가지 않고, 요청 본문만 검사한다. */
const SENT_REQUESTS = [];
let mockStatus = 200;
let mockBody = 'OK';

let server = null;
if (!LIVE) {
  server = spawn('node', ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], {
    cwd: '/workspace/younggo-academy',
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  permissions: ['clipboard-read', 'clipboard-write'],
});

/** 처음엔 본사 권한이 없는 상태(guest)로 시작한다. */
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('younggo_academy_demo_role_v2', 'guest');
  } catch (e) {
    /* noop */
  }
});

const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const fromMock = /api\.emailjs\.com/.test(m.location()?.url || '');
  // 실패 응답(400)을 일부러 받는 검증이므로, Mock 으로 보낸 EmailJS 400 은 콘솔 에러에서 제외한다.
  if (fromMock) return;
  errors.push(`[page] ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => errors.push(`[page] pageerror: ${String(e.message).slice(0, 300)}`));

// EmailJS REST 호출 가로채기 (실제 발송 없음)
await page.route('https://api.emailjs.com/**', async (route) => {
  try {
    SENT_REQUESTS.push(JSON.parse(route.request().postData() || '{}'));
  } catch (e) {
    SENT_REQUESTS.push({ parse_error: String(e) });
  }
  await route.fulfill({
    status: mockStatus,
    contentType: 'text/plain',
    body: mockBody,
  });
});

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function goto(route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(LIVE ? 6000 : 3500);
}

const shot = async (name) => {
  await page.waitForTimeout(700);
  const p = `${SHOT_DIR}/${name}`;
  await page.screenshot({ path: p, fullPage: false });
  return p;
};

const shots = [];

try {
  /* ───────── ① 권한 없는 상태 → PIN 으로 본사 진입 ───────── */
  await goto('/hq/dashboard');
  // 로그인 전(guest)이면 /login 으로, 로그인했지만 HQ 권한이 없으면 '접근 권한이 없습니다' 화면으로 간다.
  // 두 화면 모두 '본사 관리자 접속 번호' 입력칸을 가진다.
  await page.getByTestId('hq-pin-form').waitFor({ state: 'visible', timeout: 30000 });
  const deniedBody = await page.innerText('body');
  check(
    '① 권한 없는 상태에서 본사 관리자 접속 번호 입력칸 표시',
    (await page.getByTestId('hq-pin-input').count()) === 1 &&
      (deniedBody.includes('본사 관리자') || deniedBody.includes('접근 권한이 없습니다')),
    page.url()
  );
  shots.push(await shot('v10-hq-pin.png'));

  await page.getByTestId('hq-pin-input').fill('11112222');
  await page.getByTestId('hq-pin-submit').click();
  await page.waitForTimeout(1200);
  check('① 틀린 번호는 거부', (await page.getByTestId('hq-pin-error').count()) === 1, '11112222');

  await page.getByTestId('hq-pin-input').fill((process.env.HQ_PIN || ''));
  await page.getByTestId('hq-pin-submit').click();
  await page.waitForTimeout(LIVE ? 8000 : 4500);
  const afterPin = await page.innerText('body');
  check('① PIN 입력 → 본사 대시보드 열림', !afterPin.includes('접근 권한이 없습니다') && afterPin.includes('Dashboard'), page.url());

  await goto('/hq/franchise-inquiries');
  const hqBody = await page.innerText('body');
  check('① 가맹신청 관리 페이지 열림', hqBody.includes('가맹신청 관리'));

  /* ───────── ② EmailJS 설정 패널 ───────── */
  check('② 자동 메일 설정 패널 표시', (await page.getByTestId('emailjs-settings-panel').count()) === 1);
  await page.getByTestId('emailjs-toggle').click();
  await page.waitForTimeout(400);
  check(
    '② Service ID · Template ID · Public Key 입력칸',
    (await page.getByTestId('emailjs-service_id').count()) === 1 &&
      (await page.getByTestId('emailjs-template_id').count()) === 1 &&
      (await page.getByTestId('emailjs-public_key').count()) === 1
  );
  const guideText = await page.getByTestId('emailjs-guide').innerText();
  check(
    '② 발급 안내(무료 200통·Gmail 연결·템플릿 변수)',
    guideText.includes('월 200통') && guideText.includes('Gmail') && guideText.includes('{{message}}'),
    guideText.split('\n')[0]
  );

  // 실키 3개가 기본값으로 들어 있어야 한다(화면에서 수정·저장도 가능).
  const EXPECT = { service_id: 'service_playon', template_id: 'template_ppds46d', public_key: 'QHU46Fkq987mj1Tp9' };
  const svc = await page.getByTestId('emailjs-service_id').inputValue();
  const tpl = await page.getByTestId('emailjs-template_id').inputValue();
  const pub = await page.getByTestId('emailjs-public_key').inputValue();
  check(
    '② 실키 3개가 기본값으로 채워짐',
    svc === EXPECT.service_id && tpl === EXPECT.template_id && pub === EXPECT.public_key,
    `${svc} / ${tpl}`
  );

  // 수정 가능 확인 → 원래 값으로 되돌려 저장
  await page.getByTestId('emailjs-service_id').fill('service_edit_check');
  check('② 입력칸 수정 가능', (await page.getByTestId('emailjs-service_id').inputValue()) === 'service_edit_check');
  await page.getByTestId('emailjs-service_id').fill(EXPECT.service_id);
  await page.getByTestId('emailjs-save').click();
  await page.waitForTimeout(LIVE ? 4000 : 2500);
  check('② 설정 저장', (await page.innerText('body')).includes('저장했습니다'));

  const badge = await page.getByTestId('emailjs-status-badge').innerText();
  check('② 설정값이 있으면 준비 완료 상태', badge.includes('준비 완료'), badge);
  const expectService = EXPECT.service_id;
  const expectTemplate = EXPECT.template_id;
  const expectPublic = EXPECT.public_key;

  // 테스트 메일 (Mock 200)
  const testTo = await page.getByTestId('emailjs-test-to').inputValue();
  if (!testTo) await page.getByTestId('emailjs-test-to').fill('hq@playon.kr');
  mockStatus = 200;
  mockBody = 'OK';
  await page.getByTestId('emailjs-test-send').click();
  await page.waitForTimeout(2500);
  const testOk = await page.getByTestId('emailjs-test-result').innerText();
  check('② 테스트 메일 발송 성공 표시', testOk.includes('성공'), testOk.split('\n')[0]);
  const testReq = SENT_REQUESTS[SENT_REQUESTS.length - 1] || {};
  check(
    '② 테스트 요청에 Service/Template/Public Key',
    testReq.service_id === expectService &&
      testReq.template_id === expectTemplate &&
      testReq.user_id === expectPublic,
    `${testReq.service_id} / ${testReq.template_id}`
  );

  // 테스트 메일 (Mock 400 → 실패 사유 + Gmail 폴백)
  mockStatus = 400;
  mockBody = 'The service ID is invalid';
  await page.getByTestId('emailjs-test-send').click();
  await page.waitForTimeout(2500);
  const testFail = await page.getByTestId('emailjs-test-result').innerText();
  check('② 테스트 실패 시 사유 안내', testFail.includes('실패') && testFail.includes('Service ID'), testFail.split('\n')[1] || '');
  check('② 테스트 실패 시 Gmail 폴백', testFail.includes('Gmail 작성 창'));

  /* ───────── ③ 라이브에서만: 가맹 승인 → 자동 메일 ───────── */
  if (LIVE) {
    mockStatus = 200;
    mockBody = 'OK';

    // 공개 홈페이지에서 가맹 신청
    await goto('/');
    await page.getByRole('button', { name: '가맹점 신청' }).first().click();
    const dialog = page.getByTestId('franchise-apply-dialog');
    await dialog.waitFor({ state: 'visible', timeout: 20000 });
    await page.fill('#fa_academy_name', APPLICANT.academy_name);
    await page.fill('#fa_owner_name', APPLICANT.owner_name);
    await page.fill('#fa_address', APPLICANT.address);
    await page.fill('#fa_phone', APPLICANT.phone);
    await page.fill('#fa_email', APPLICANT.email);
    await page.fill('#fa_code', APPLICANT.code);
    await page.getByRole('button', { name: /가맹점 신청 접수/ }).click();
    await dialog.getByText('가맹점 신청이 접수되었습니다').waitFor({ timeout: 30000 });
    check('③ 가맹 신청 접수', true, APPLICANT.code);
    await dialog.getByRole('button', { name: '확인' }).click();
    await page.waitForTimeout(600);

    // 본사 승인
    await goto('/hq/franchise-inquiries');
    await page.getByText(APPLICANT.academy_name).first().waitFor({ timeout: 30000 });
    const row = page.locator('[data-testid="franchise-row-NEW"]', { hasText: APPLICANT.academy_name }).first();
    const before = SENT_REQUESTS.length;
    await row.getByTestId('approve-franchise').click();

    const resultDialog = page.getByTestId('franchise-approve-result');
    await resultDialog.waitFor({ state: 'visible', timeout: 40000 });
    // 자동 발송이 끝날 때까지 기다린다
    await page.waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="franchise-approve-result"]');
        if (!el) return false;
        const box = el.querySelector('[data-testid="approval-mail-section"]');
        return box && !box.innerText.includes('발송하는 중');
      },
      { timeout: 30000 }
    );
    await page.waitForTimeout(500);
    const resultText = await resultDialog.innerText();
    const codeMatch = resultText.match(/#\/a\/([a-z0-9-]+)/);
    const approvedCode = codeMatch ? codeMatch[1] : '';
    check('③ 승인 → 학원 사이트 생성', resultText.includes('승인 완료') && !!approvedCode, approvedCode);
    check('③ 승인 창에 자동 메일 발송 완료 표시', resultText.includes('발송 완료') && resultText.includes(APPLICANT.email));
    shots.push(await shot('v10-auto-email-sent.png'));

    const mailReq = SENT_REQUESTS[before] || {};
    const tp = mailReq.template_params || {};
    const siteUrl = `https://henry88587113-tech.github.io/younggo-academy/#/a/${approvedCode}`;
    const adminUrl = 'https://henry88587113-tech.github.io/younggo-academy/#/academy/dashboard';
    check('③ 승인 시 EmailJS 로 실제 요청 전송', SENT_REQUESTS.length === before + 1 && !!mailReq.service_id);
    check(
      '③ 템플릿 변수 7종 모두 전달',
      ['to_email', 'to_name', 'academy_name', 'site_url', 'admin_url', 'login_email', 'message'].every(
        (k) => typeof tp[k] === 'string' && tp[k].length > 0
      ),
      Object.keys(tp).join(',')
    );
    check('③ 받는 사람 = 신청 이메일', tp.to_email === APPLICANT.email, tp.to_email);
    check('③ 메일 본문에 공개 홈페이지 주소', tp.message?.includes(siteUrl), siteUrl);
    check('③ 메일 본문에 관리자 페이지 주소', tp.message?.includes(adminUrl), adminUrl);
    check('③ 메일 본문에 로그인·비밀번호 안내', /로그인 이메일/.test(tp.message || '') && /(회원가입|Google로 로그인)/.test(tp.message || ''));
    check('③ 학원명 표시', tp.message?.includes(APPLICANT.academy_name));

    // 발송 실패 → Gmail 폴백 / 재발송
    await resultDialog.getByRole('button', { name: /닫기|확인/ }).first().click().catch(() => {});
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);

    const approvedRow = page.locator('[data-testid="franchise-row-APPROVED"]', { hasText: APPLICANT.academy_name }).first();
    await approvedRow.waitFor({ timeout: 20000 });
    const approvedText = await approvedRow.innerText();
    check(
      '④ 승인 완료 카드에 메일 발송 상태 표시',
      /발송됨|발송 완료|승인 안내 메일/.test(approvedText),
      approvedText.slice(-120).replace(/\n/g, ' ')
    );
    check('④ 승인 완료 카드에 승인 메일 재발송 버튼', (await approvedRow.getByTestId('resend-approval-mail').count()) === 1);

    // 실패 응답으로 재발송
    mockStatus = 400;
    mockBody = 'The service ID is invalid';
    await approvedRow.getByTestId('resend-approval-mail').click();
    await page.waitForTimeout(3000);
    const failedText = await approvedRow.innerText();
    check('④ 재발송 실패 시 사유 표시', failedText.includes('발송 실패') && failedText.includes('Service ID'), failedText.slice(-200).replace(/\n/g, ' '));
    const gmailHref = await approvedRow.getByTestId('approval-mail-gmail').getAttribute('href');
    check(
      '④ 실패 시 Gmail 작성 창 폴백',
      !!gmailHref && gmailHref.startsWith('https://mail.google.com/mail/') && decodeURIComponent(gmailHref).includes(APPLICANT.email),
      (gmailHref || '').slice(0, 80)
    );
    shots.push(await shot('v10-auto-email-failed.png'));

    // 다시 성공
    mockStatus = 200;
    mockBody = 'OK';
    await approvedRow.getByTestId('approval-mail-retry').click();
    await page.waitForTimeout(3000);
    check('④ 재시도 성공 시 발송 완료', (await approvedRow.innerText()).includes('발송 완료'));
  }
} catch (e) {
  check('예외 없이 전 과정 완료', false, String(e?.message).slice(0, 300));
}

check('콘솔 에러 0', errors.length === 0, errors.slice(0, 4).join(' | '));

const passed = results.filter((r) => r.ok).length;
const report = {
  base: BASE,
  live: LIVE,
  generated_at: new Date().toISOString(),
  applicant: LIVE ? APPLICANT : null,
  passed,
  total: results.length,
  results,
  emailjs_requests: SENT_REQUESTS.length,
  console_errors: errors,
  captures: shots,
};
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));

await browser.close();
if (server) server.kill();

console.log(`\n${passed}/${results.length} checks passed · ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
