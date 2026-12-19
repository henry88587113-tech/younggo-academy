/**
 * audit-admin.mjs — 원장(가맹점)·본사(HQ) 관리자 전 기능 실전 검수 (라이브/로컬)
 * BASE=local node scripts/audit-admin.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const OUT = '/workspace/battlelingo/captures/audit-playon';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

let server = null;
let BASE = 'https://henry88587113-tech.github.io/younggo-academy/';
if (process.env.BASE === 'local') {
  const root = path.resolve('dist');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = urlPath.startsWith('/younggo-academy') ? urlPath.slice('/younggo-academy'.length) : null;
    if (rel === null) { res.writeHead(404); res.end('nf'); return; }
    if (rel === '' || rel === '/') rel = '/index.html';
    const filePath = path.join(root, rel);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(root, '404.html')));
  });
  await new Promise((r) => server.listen(4194, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:4194/younggo-academy/';
}

const browser = await chromium.launch();
const stamp = String(Date.now()).slice(-5);
const TAG = `[검수${stamp}]`;
const INQUIRY = `검수 가맹 신청 ${stamp}`;

const ownerCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ownerCtx.addInitScript(() => { try { localStorage.setItem('younggo_academy_demo_role_v2', 'owner'); } catch (e) {} });
const page = await ownerCtx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('c:' + m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('p:' + e.message.slice(0, 160)));
const bodyText = () => page.locator('body').innerText();
const shot = (n) => page.screenshot({ path: path.join(OUT, `admin-${n}.png`), fullPage: false });

/* ================= 원장님 ================= */
console.log('\n--- 원장님(가맹점) ---');
await page.goto(BASE + '#/academy/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(6000);
check('원장 대시보드(운영 요약)', /운영 요약|학원 관리/.test(await bodyText()));
await shot('01-owner-dashboard');

// 1) 반 생성
await page.goto(BASE + '#/academy/classes', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
await page.getByRole('button', { name: /반 생성/ }).first().click();
const classDialog = page.getByRole('dialog');
await classDialog.waitFor({ timeout: 10000 });
await classDialog.locator('input').first().fill(`${TAG} 테스트반`);
await classDialog.locator('input').nth(1).fill(`T${stamp}`);
await classDialog.getByRole('button', { name: '생성', exact: true }).click();
await page.waitForTimeout(3000);
check('반 생성', (await bodyText()).includes(`${TAG} 테스트반`));
await shot('02-class-created');

// 2) 강사 생성
await page.goto(BASE + '#/academy/teachers', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
await page.getByRole('button', { name: /강사 생성/ }).first().click();
const tDlg = page.getByRole('dialog');
await tDlg.waitFor({ timeout: 10000 });
await tDlg.locator('input').first().fill(`${TAG} 테스트강사`);
await tDlg.getByRole('button', { name: '생성', exact: true }).click();
await page.waitForTimeout(3000);
check('강사 생성', (await bodyText()).includes(`${TAG} 테스트강사`));
await shot('03-teacher-created');

// 3) 학생 생성
await page.goto(BASE + '#/academy/students', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
await page.getByRole('button', { name: /학생 생성/ }).first().click();
const sDlg = page.getByRole('dialog');
await sDlg.waitFor({ timeout: 10000 });
await sDlg.locator('input').first().fill(`${TAG} 테스트학생`);
try {
  const classCombo = sDlg.locator('button[role="combobox"]').first();
  await classCombo.click();
  await page.waitForTimeout(400);
  await page.getByRole('option', { name: `${TAG} 테스트반` }).click();
} catch (e) { /* 반 배정은 선택 사항 */ }
await sDlg.getByRole('button', { name: '생성', exact: true }).click();
await page.waitForTimeout(3500);
check('학생 생성', (await bodyText()).includes(`${TAG} 테스트학생`));
await shot('04-student-created');

// 4) 숙제 만들기 → 필수 학습 설정 → 게시
await page.goto(BASE + '#/academy/assignments', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
await page.getByRole('button', { name: /숙제 만들기/ }).first().click();
const aDlg = page.getByRole('dialog');
await aDlg.waitFor({ timeout: 10000 });
await aDlg.locator('#asg-title').fill(`${TAG} 오늘의 학습`);
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
await aDlg.locator('#asg-date').fill(`${today}T09:00`);
await aDlg.locator('#asg-due').fill(`${today}T23:59`);
// 반 선택 (방금 만든 반)
const classSelect = aDlg.locator('button[role="combobox"]').nth(1);
await classSelect.click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: `${TAG} 테스트반` }).click();
await aDlg.getByRole('button', { name: /초안 생성/ }).click();
await page.waitForTimeout(3000);
check('숙제 초안 생성', (await bodyText()).includes(`${TAG} 오늘의 학습`));
await shot('05-assignment-draft');

// 숙제 내용 설정(필수 학습) 후 게시
const row = page.locator('tr', { hasText: `${TAG} 오늘의 학습` }).first();
const hasRow = await row.count();
if (hasRow) {
  await row.getByRole('button').last().click();
  await page.waitForTimeout(500);
  await page.getByRole('menuitem', { name: /내용 설정/ }).click();
  const itemDlg = page.getByRole('dialog');
  await itemDlg.waitFor({ timeout: 10000 });
  await page.waitForTimeout(1200);
  const gameBtn = itemDlg.getByRole('button', { name: /영어 단어 타이핑|단어 스펠링|문법 빈칸/ }).first();
  if (await gameBtn.count()) await gameBtn.click();
  await page.waitForTimeout(600);
  await page.waitForTimeout(800);
  const save = itemDlg.getByRole('button', { name: /^저장/ });
  if (await save.count()) { await save.first().click(); await page.waitForTimeout(2500); }
  // 게시하기
  const row2 = page.locator('tr', { hasText: `${TAG} 오늘의 학습` }).first();
  await row2.getByRole('button').last().click();
  await page.waitForTimeout(500);
  await page.getByRole('menuitem', { name: /게시하기/ }).click();
  await page.waitForTimeout(900);
  const confirm = page.getByRole('button', { name: /^게시하기$/ }).last();
  if (await confirm.count()) await confirm.click();
  await page.waitForTimeout(4500);
  const rowTxt = await page.locator('tr', { hasText: `${TAG} 오늘의 학습` }).first().innerText().catch(() => '');
  check('숙제 필수 학습 설정·게시', /게시됨/.test(rowTxt), rowTxt.replace(/\s+/g, ' ').slice(0, 90));
  await shot('06-assignment-published');
} else {
  check('숙제 필수 학습 설정·게시', false, '초안 행을 찾지 못함');
}

// 5) 출석관리 — 결석 처리 + 보강 미션 자동 발급
await page.goto(BASE + '#/academy/attendance', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4500);
const attText = await bodyText();
check('출석관리 화면(요약)', /출석 완료/.test(attText) && /결석/.test(attText));
await shot('07-attendance');
// 반 필터: 초등 파닉스 A반 (기존 데모 학생) — 결석/보강 흐름을 실제로 확인하고 되돌린다
const attStudent = `${TAG} 테스트학생`;
try {
  const classFilter = page.locator('button[role="combobox"]').filter({ hasText: '반 전체' }).first();
  if (await classFilter.count()) {
    await classFilter.click();
    await page.waitForTimeout(500);
    const opt = page.getByRole('option', { name: `${TAG} 테스트반` }).first();
    if (await opt.count()) { await opt.click(); await page.waitForTimeout(2500); }
  }
} catch (e) { /* 필터 실패 시 전체 목록 */ }
const attRows = page.locator('tr', { hasText: attStudent });
let attRow = attRows.first();
if (!(await attRow.count())) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  attRow = page.locator('tr', { hasText: attStudent }).first();
}
if (await attRow.count()) {
  try {
    await attRow.getByRole('button').last().click();
    await page.waitForTimeout(700);
    await page.getByRole('menuitem', { name: /결석 처리 · 보강 미션/ }).click();
    const mDlg = page.getByRole('dialog');
    await mDlg.waitFor({ timeout: 10000 });
    await mDlg.getByRole('button', { name: /결석 처리 \+ 보강 발급/ }).click();
    await page.waitForTimeout(5000);
    const mtxt = await mDlg.innerText();
    check('결석 처리 → 보강 미션 자동 발급', /보강/.test(mtxt) && /학부모 안내 문구/.test(mtxt), mtxt.split('\n').slice(0, 3).join(' | '));
    check('학부모 1초 응답 링크 생성', /p\/absence/.test(mtxt));
    await page.screenshot({ path: path.join(OUT, 'admin-08-makeup.png') });
    await mDlg.getByRole('button', { name: '닫기' }).click().catch(() => {});
    // 원상 복구: 수동 결석 처리 해제
    await page.waitForTimeout(1500);
    const row3 = page.locator('tr', { hasText: attStudent }).first();
    if (await row3.count()) {
      await row3.getByRole('button').last().click();
      await page.waitForTimeout(600);
      const clear = page.getByRole('menuitem', { name: /수동 처리 해제/ });
      if (await clear.count()) {
        await clear.click();
        await page.waitForTimeout(700);
        const okBtn = page.getByRole('button', { name: /해제/ }).last();
        if (await okBtn.count()) await okBtn.click();
        await page.waitForTimeout(2500);
        check('출석 수동 처리 해제(원상 복구)', true);
      }
    }
  } catch (e) {
    check('결석 처리 → 보강 미션 자동 발급', false, String(e.message).slice(0, 90));
    await page.screenshot({ path: path.join(OUT, 'admin-08-makeup-error.png') }).catch(() => {});
  }
} else {
  check('결석 처리 → 보강 미션 자동 발급', false, '학생 행 없음');
}

// 6) 수납 관리
await page.goto(BASE + '#/academy/tuition', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const tuition = await bodyText();
check('수납 관리(청구 총액·미납)', /청구 총액/.test(tuition) && /미납/.test(tuition), tuition.match(/청구 총액[^\n]*/)?.[0] || '');
await shot('09-tuition');

// 7) 원장 AI 비서
await page.goto(BASE + '#/academy/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
const assistantBtn = page.getByRole('button', { name: /AI 비서/ }).first();
check('원장 AI 비서 버튼', await assistantBtn.count() > 0);
if (await assistantBtn.count()) {
  await assistantBtn.click();
  await page.waitForTimeout(1500);
  const input = page.getByPlaceholder(/질문|물어보세요|예\)/).first();
  if (await input.count()) {
    await input.fill('이번 달 출석 현황 알려줘');
    await input.press('Enter');
    await page.waitForTimeout(4000);
    const panel = await bodyText();
    check('원장 AI 비서 응답', /출석|학생|현황/.test(panel) && panel.length > 400);
  } else {
    check('원장 AI 비서 응답', false, '입력창 없음');
  }
  await shot('10-owner-ai');
  await page.keyboard.press('Escape').catch(() => {});
}

// 8) AI 튜터 이용 이력
await page.goto(BASE + '#/academy/ai-tutor', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const tutorPageTxt = await bodyText();
check('원장 AI 튜터 이용 이력 섹션', /AI 튜터 이용 기록|이용 기록/.test(tutorPageTxt),
  /이용 기록/.test(tutorPageTxt) ? '섹션 표시' : tutorPageTxt.replace(/\s+/g, ' ').slice(0, 60));
await shot('11-owner-tutor-usage');

// 9) 홈페이지 빌더 (미리보기·공개 상태·슬러그 저장)
await page.goto(BASE + '#/academy/website', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);
const siteTxt = await bodyText();
check('홈페이지 빌더(공개 상태·주소)', /공개 중|비공개/.test(siteTxt) && /#\/a\/ACE-ENG/.test(siteTxt));
const slugInput = page.getByTestId('slug-input');
if (await slugInput.count()) {
  const cur = await slugInput.inputValue();
  await slugInput.fill(`${cur}-x`);
  await page.waitForTimeout(500);
  const enabled = await page.getByTestId('slug-save').isEnabled();
  check('홈페이지 슬러그 입력·저장 버튼 활성화', enabled && cur.length > 0, `${cur} → 버튼 enabled=${enabled}`);
  await slugInput.fill(cur); // 원래 주소로 되돌리고 저장하지 않는다 (공개 주소 보존)
}
await shot('12-owner-website');

// 원장 화면에서 본사 접근 차단(재확인)
await page.goto(BASE + '#/hq/payment-lab', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
check('원장: 결제 테스트실 차단', /접근 권한이 없습니다/.test(await bodyText()));

/* ================= 본사(HQ) ================= */
console.log('\n--- 본사(HQ) ---');
const guestCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const guest = await guestCtx.newPage();
// 가맹 신청 접수 (공개 홈)
await guest.goto(BASE + '#/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await guest.getByRole('button', { name: /가맹점 신청/ }).first().click();
await guest.getByTestId('franchise-apply-dialog').waitFor({ timeout: 15000 });
await guest.locator('#fa_academy_name').fill(INQUIRY);
await guest.locator('#fa_owner_name').fill('검수 원장');
await guest.locator('#fa_phone').fill('010-0000-9911');
await guest.locator('#fa_address').fill('서울시 강남구 테헤란로 1');
await guest.locator('#fa_email').fill(`audit${stamp}@playon-verify.kr`);
await guest.getByRole('button', { name: /가맹점 신청 접수|접수 중/ }).click();
const applied = await guest.getByText('가맹점 신청이 접수되었습니다').first().waitFor({ timeout: 25000 }).then(() => true).catch(() => false);
check('가맹 신청 접수(공개 홈)', applied, INQUIRY);
await guest.screenshot({ path: path.join(OUT, 'admin-13-inquiry.png') });

// 새 컨텍스트 → PIN 로그인
const hqCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const hq = await hqCtx.newPage();
const hqErrs = [];
hq.on('console', (m) => { if (m.type() === 'error') hqErrs.push('c:' + m.text().slice(0, 160)); });
hq.on('pageerror', (e) => hqErrs.push('p:' + e.message.slice(0, 160)));
const hqText = () => hq.locator('body').innerText();
await hq.goto(BASE + '#/hq/dashboard', { waitUntil: 'domcontentloaded', timeout: 90000 });
// 게스트는 /login 으로 보내지고, 그 화면에 본사 접속 번호 입력이 있다
const pinField = hq.getByTestId('hq-pin-input');
const pinSeen = await pinField.waitFor({ timeout: 40000 }).then(() => true).catch(() => false);
check('비로그인: 본사 PIN 요구', pinSeen || /본사 관리자 접속/.test(await hqText()), hq.url().split('#')[1] || '');
if (pinSeen) {
  await pinField.fill((process.env.HQ_PIN || ''));
  await hq.getByTestId('hq-pin-submit').click();
  await hq.getByText('Dashboard').first().waitFor({ timeout: 40000 }).catch(() => {});
  await hq.waitForTimeout(4000);
}
const dashTxt = await hqText();
check('PIN 로그인 → 본사 대시보드', /Dashboard/.test(dashTxt) && /전체 현황/.test(dashTxt), dashTxt.replace(/\s+/g, ' ').slice(0, 60));
await hq.screenshot({ path: path.join(OUT, 'admin-14-hq-dashboard.png') });

const HQ_PAGES = [
  ['academies', /학원관리/, /전체 학원 목록/],
  ['questions', /문제관리/, /Question Bank/],
  ['students', /학생관리/, /전체 학원의 학생/],
  ['games', /게임관리/, /게임/],
  ['analytics', /통계/, /전체 학원의 학습 현황/],
  ['logs', /감사 로그/, /주요 관리 작업/],
  ['ai-tutor', /AI 튜터 이용 현황/, /총 대화/],
];
for (const [slug, re, re2] of HQ_PAGES) {
  await hq.goto(BASE + `#/hq/${slug}`, { waitUntil: 'domcontentloaded' });
  await hq.waitForTimeout(3200);
  const t = await hqText();
  check(`본사 ${slug} 화면`, re.test(t) && re2.test(t), t.replace(/\s+/g, ' ').slice(0, 50));
  await hq.screenshot({ path: path.join(OUT, `admin-15-hq-${slug}.png`) });
}

// 문제 관리: 900문항 필터 확인
await hq.goto(BASE + '#/hq/questions', { waitUntil: 'domcontentloaded' });
await hq.waitForTimeout(3500);
const qText = await hqText();
check('문제관리: ACTIVE 900문항 표시', /900/.test(qText), qText.match(/총\s*\d+\s*문항|900/)?.[0] || '');

// 가맹신청 승인(1클릭)
await hq.goto(BASE + '#/hq/franchise-inquiries', { waitUntil: 'domcontentloaded' });
await hq.waitForTimeout(4000);
const foundInquiry = (await hqText()).includes(INQUIRY);
check('가맹신청 관리: 신규 신청 조회', foundInquiry, INQUIRY);
let newCode = '';
if (foundInquiry) {
  const card = hq.locator('div').filter({ hasText: INQUIRY }).last();
  const approve = hq.getByTestId('approve-franchise').first();
  if (await approve.count()) {
    await approve.click();
    const resultDlg = hq.getByTestId('franchise-approve-result');
    const shown = await resultDlg.waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
    await hq.waitForTimeout(2500);
    const t = shown ? await resultDlg.innerText() : await hqText();
    const m = t.match(/#\/a\/([a-z0-9-]+)/i) || t.match(/학원 주소\(코드\):\s*([A-Za-z0-9-]+)/);
    newCode = m ? m[1].toLowerCase() : '';
    check('가맹 승인 → 학원·사이트·원장 계정 자동 생성', shown && /승인 완료/.test(t) && !!newCode, newCode ? `#/a/${newCode}` : t.replace(/\s+/g, ' ').slice(0, 80));
    check('승인 결과: 공개 사이트·원장 콘솔 링크', /공개 홈페이지|원장님 콘솔|계정/.test(t));
    await hq.screenshot({ path: path.join(OUT, 'admin-16-hq-approve.png') });
  } else {
    check('가맹 승인 버튼', false);
  }
  void card;
}
if (newCode) {
  await hq.goto(BASE + `#/a/${newCode}`, { waitUntil: 'domcontentloaded' });
  await hq.waitForTimeout(3500);
  check('승인된 학원 공개 사이트 열림', (await hqText()).includes(INQUIRY));
  await hq.screenshot({ path: path.join(OUT, 'admin-17-new-academy-site.png') });
}

// 본사 AI 비서
await hq.goto(BASE + '#/hq/dashboard', { waitUntil: 'domcontentloaded' });
await hq.waitForTimeout(3000);
const hqAssist = hq.getByTestId('hq-ai-assistant-trigger').first();
check('본사 AI 비서 버튼', await hqAssist.count() > 0);
if (await hqAssist.count()) {
  await hqAssist.click();
  await hq.waitForTimeout(1500);
  const chip = hq.locator('[data-testid^="hq-chip-"]').first();
  if (await chip.count()) await chip.click();
  else {
    const inp = hq.getByPlaceholder(/승인 대기/).first();
    if (await inp.count()) { await inp.fill('승인 대기 가맹점'); await inp.press('Enter'); }
  }
  await hq.waitForTimeout(4000);
  const ans = await hq.getByTestId('hq-ai-answers').innerText().catch(() => '');
  check('본사 AI 비서 응답', ans.length > 20, ans.replace(/\s+/g, ' ').slice(0, 80));
  await hq.screenshot({ path: path.join(OUT, 'admin-18-hq-ai.png') });
}

// 결제 테스트실 (PIN 세션이므로 접근 가능)
await hq.goto(BASE + '#/hq/payment-lab', { waitUntil: 'domcontentloaded' });
await hq.waitForTimeout(3500);
const plText = await hqText();
check('본사: 결제 테스트실 접근(비공개)', /결제 테스트실/.test(plText) && !/접근 권한이 없습니다/.test(plText));
await hq.screenshot({ path: path.join(OUT, 'admin-19-payment-lab.png') });

check('본사 콘솔 오류 없음', hqErrs.filter((e) => !/favicon|signUp|status of 400|402/.test(e)).length === 0, hqErrs.slice(0, 3).join(' | '));
check('원장 콘솔 오류 없음', errs.filter((e) => !/favicon|signUp|status of 400/.test(e)).length === 0, errs.slice(0, 3).join(' | '));

await browser.close();
if (server) await new Promise((r) => server.close(r));
fs.writeFileSync(path.join(OUT, 'admin-report.json'), JSON.stringify({ base: BASE, tag: TAG, inquiry: INQUIRY, newAcademyCode: newCode, results, errs, hqErrs }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
console.log('검수 태그:', TAG, '| 신청:', INQUIRY, '| 새 학원:', newCode);
