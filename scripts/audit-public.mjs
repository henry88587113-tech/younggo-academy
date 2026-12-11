/**
 * audit-public.mjs — 공개 화면 & AI 아바타 튜터 실제 클릭·입력 검수 (라이브)
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/audit-playon';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('c:' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push('p:' + e.message.slice(0, 200)));
page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`http${r.status()}:${r.url().slice(-70)}`); });

// ---------- 1. 본사 홈 ----------
await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.getByText('외우기 싫어하는 학생들').first().waitFor({ timeout: 60000 });
await page.waitForTimeout(2500);
const homeText = await page.locator('body').innerText();
check('공개 홈 렌더', /게임으로 바꿉니다/.test(homeText));
check('공개 홈: 가맹점 신청 버튼', await page.getByRole('button', { name: /가맹점 신청/ }).count() > 0);

// 가맹점 신청 다이얼로그 열기 & 필수 항목 존재 확인 (제출은 승인 흐름 테스트에서)
await page.getByRole('button', { name: /가맹점 신청/ }).first().click();
const dlg = await page.getByTestId('franchise-apply-dialog').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
check('공개 홈: 가맹점 신청 다이얼로그 열림', dlg);
if (dlg) {
  const ids = ['#fa_academy_name', '#fa_owner_name', '#fa_phone', '#fa_address', '#fa_email'];
  let all = true;
  for (const id of ids) if (!(await page.locator(id).count())) all = false;
  check('가맹점 신청 폼 필수 항목 5개', all);
  await page.screenshot({ path: path.join(OUT, 'public-01-franchise-apply.png'), fullPage: false });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}

// 앱 설치 다이얼로그
const installBtn = page.getByTestId('playon-app-install');
if (await installBtn.count()) {
  await installBtn.first().click();
  const opened = await page.getByTestId('playon-app-install-dialog').waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  check('공개 홈: PLAYON 앱 설치 안내 열림', opened);
  if (opened) { await page.screenshot({ path: path.join(OUT, 'public-02-install.png') }); await page.keyboard.press('Escape'); }
} else {
  check('공개 홈: PLAYON 앱 설치 버튼', false);
}
await page.waitForTimeout(500);

// AI 선생님 대화 CTA
const tand = page.getByTestId('home-tutor-cta');
const heroTand = page.getByTestId('hero-tutor-cta');
const tutorCta = (await tand.count()) ? tand.first() : (await heroTand.count() ? heroTand.first() : null);
if (tutorCta) {
  await tutorCta.click();
  const ok = await page.waitForURL(/#\/intro\/tutor/, { timeout: 15000 }).then(() => true).catch(() => false);
  check('공개 홈: AI 선생님 대화 → 튜터 체험으로 이동', ok, page.url().split('#')[1] || '');
} else {
  check('공개 홈: AI 선생님 대화 버튼', false);
}
// 튜터 패널 로드
await page.getByTestId('ai-tutor-panel').waitFor({ timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);
const engine = await page.getByTestId('ai-tutor-panel').getAttribute('data-tutor-engine').catch(() => null);
check('공개 튜터: 패널 로드(엔진 상태 표시)', !!engine, 'engine=' + engine);

// ---------- 2. 소개서 (#/intro) ----------
await page.goto(BASE + '#/intro', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
const introText = await page.locator('body').innerText();
check('소개서 렌더', /학원 전용 올인원 플랫폼/.test(introText));
check('소개서: 가맹 신청 CTA', /무료 가맹점 신청하기/.test(introText));
check('소개서: 튜터 체험 CTA', /말로 1분 체험/.test(introText));
await page.screenshot({ path: path.join(OUT, 'public-03-intro.png') });

// ---------- 3. 모범 가맹점 (#/a/ACE-ENG) ----------
await page.goto(BASE + '#/a/ACE-ENG', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3000);
const siteText = await page.locator('body').innerText();
check('모범 가맹점 홈 렌더', /에이스 영어학원/.test(siteText) && /게임으로 배우는 진짜 영어/.test(siteText));
check('가맹점 홈: 8종 게임 카드', /영어 단어 타이핑/.test(siteText) && /듣고 정답 선택/.test(siteText));
check('가맹점 홈: 학원 랭킹 섹션', /랭킹/.test(siteText));
await page.screenshot({ path: path.join(OUT, 'public-04-academy-site.png') });

// 레벨 필터 + 바로 체험 (게임 체험)
const trialBtns = page.getByRole('button', { name: /바로 체험|체험하기/ });
const trialCount = await trialBtns.count();
check('가맹점 홈: 게임 바로 체험 버튼', trialCount > 0, `${trialCount}개`);
if (trialCount) {
  await trialBtns.first().click();
  await page.waitForTimeout(2500);
  const t = await page.locator('body').innerText();
  const opened = /문제|체험|정답|나가기|1 \/|1\s*\/\s*\d/.test(t);
  check('가맹점 홈: 게임 체험 시작', opened, t.replace(/\s+/g, ' ').slice(0, 120));
  await page.screenshot({ path: path.join(OUT, 'public-05-game-trial.png') });
}

// ---------- 4. 공개 AI 튜터 5회 제한 + 응답 ----------
await ctx.clearCookies();
await page.goto(BASE + '#/intro/tutor', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.evaluate(() => { try { localStorage.removeItem('playon_ai_tutor_guest_trial_v1'); } catch (e) {} });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.getByTestId('ai-tutor-panel').waitFor({ timeout: 30000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: path.join(OUT, 'public-06-tutor-empty.png') });
const badge0 = await page.getByTestId('tutor-trial-badge').innerText().catch(() => '');
check('공개 튜터: 남은 체험 5회 표시', /5/.test(badge0), badge0.replace(/\s+/g, ' '));

const messages = ['Hello, my name is Seongheon.', 'I go to school yesterday.', 'What is your favorite food?'];
const responses = [];
for (let i = 0; i < 5; i += 1) {
  const input = page.getByTestId('tutor-input');
  const msg = messages[i % messages.length];
  await input.fill(msg);
  await page.getByTestId('tutor-send').click();
  await page.waitForTimeout(3200);
  const thread = await page.getByTestId('tutor-thread').innerText().catch(() => '');
  responses.push(thread.length);
  if (i === 0) await page.screenshot({ path: path.join(OUT, 'public-07-tutor-turn1.png') });
}
const threadText = await page.getByTestId('tutor-thread').innerText();
const tutorBubbles = await page.locator('[data-testid="tutor-thread"] .rounded-2xl, [data-testid="tutor-thread"] p').count().catch(() => 0);
check('공개 튜터: 텍스트 대화 응답 생성', threadText.length > 120 && responses[4] > responses[0], `thread=${threadText.length}자 bubbles=${tutorBubbles}`);
check('공개 튜터: 문법 교정 한국어 피드백', /교정|정답|이렇게|→|문장/.test(threadText));
const trialOver = await page.getByTestId('tutor-trial-over').count();
const trialDone = await page.getByTestId('tutor-trial-done').count();
check('공개 튜터: 5회 소진 후 체험 종료 안내', trialOver + trialDone > 0, `over=${trialOver} done=${trialDone}`);
const inputDisabled = await page.getByTestId('tutor-input').isDisabled().catch(() => null);
check('공개 튜터: 5회 소진 후 입력 잠김', inputDisabled === true || trialDone > 0, `disabled=${inputDisabled}`);
await page.screenshot({ path: path.join(OUT, 'public-08-tutor-limit.png'), fullPage: false });

// 음성(TTS/STT) 지원 여부 — 헤드리스 크롬은 음성 엔진이 없을 수 있어 '지원 여부 표시'만 확인
const voice = await page.evaluate(() => ({
  tts: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined',
  stt: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  voices: typeof window.speechSynthesis !== 'undefined' ? window.speechSynthesis.getVoices().length : 0,
}));
check('공개 튜터: TTS/STT API 지원 감지', voice.tts, JSON.stringify(voice));
const callBtn = page.getByTestId('tutor-call-start');
check('공개 튜터: 실시간 음성 대화(통화) 버튼', await callBtn.count() > 0);

// ---------- 5. 404/콘솔 ----------
const filtered = [...new Set(errs)].filter((e) => !/favicon|googleapis.*identitytoolkit|status of 400|accounts:signUp/.test(e));
check('공개 화면 콘솔/네트워크 에러 없음', filtered.length === 0, filtered.slice(0, 4).join(' | '));

await browser.close();
fs.writeFileSync(path.join(OUT, 'public-report.json'), JSON.stringify({ results, errs: [...new Set(errs)] }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
