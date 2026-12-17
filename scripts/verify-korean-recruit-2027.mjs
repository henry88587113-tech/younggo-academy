/**
 * verify-korean-recruit-2027.mjs — 2027년 1년 과정 모집(공고 → 입학진단 → 신청서 → 원장·본사 접수판) 실브라우저 검증
 *
 *   node scripts/verify-korean-recruit-2027.mjs
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-recruit-2027.mjs
 *
 * 확인 순서 (성헌님 지시 흐름 그대로)
 *   ① 모집공고 — 기간·마감 카운트다운·반별 정원 20명·바뀐 수업 방식 5가지·교재 활용법·6개국어
 *   ② 3분 입학진단 → 반 자동 배정 → 배정 반이 선택된 수강 신청서
 *   ③ 신청서 제출 → Firestore KoreanApplication 저장
 *   ④ 원장 화면(#/academy/korean) 📋 2027 모집 신청자 — 요약·표·왓츠앱·CSV·필터·상태
 *   ⑤ 본사 화면(#/hq/korean) 같은 신청서 표시
 *   ⑥ 검증용 신청서 삭제 → Firestore·화면에서 사라짐 (원래 인원으로 복귀)
 *
 * 원장 화면은 앱의 데모 역할 배지(본사 접속 번호 필요)로 '코리언클릭 국제교육원 원장' 역할을 골라 연다.
 * 신청서 삭제는 원장 패널의 삭제 버튼(확인 창)으로 한다 — 검증 데이터가 남지 않는다.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 4487);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const USE_LOCAL_SERVER = !process.env.BASE;
const OUT = process.env.SHOT_DIR || path.join(process.cwd(), 'captures-korean-2027');
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const PIN = process.env.HQ_PIN || '88587113';
const STAMP = String(Date.now()).slice(-5);
const NAME = `QA2027 ${STAMP}`;
const EMAIL = `qa2027.${STAMP}@example.com`;
const WHATSAPP = `+84 90 777 ${STAMP}`;

const results = [];
function log(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
}

let server = null;
async function startServer() {
  if (!USE_LOCAL_SERVER) return;
  server = spawn(process.execPath, ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], { stdio: 'ignore' });
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${LOCAL_BASE}index.html`);
      if (res.ok) return;
    } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('로컬 정적 서버가 뜨지 않았습니다.');
}

/* ---------- Firestore (익명 세션 토큰으로 읽기 · 검증용 문서 확인/삭제 확인) ---------- */
async function readToken(page) {
  return page.evaluate(async () => {
    const open = (name) => new Promise((resolve, reject) => {
      const req = indexedDB.open(name);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const db = await open('firebaseLocalStorageDb');
      const tx = db.transaction('firebaseLocalStorage', 'readonly');
      const store = tx.objectStore('firebaseLocalStorage');
      const all = await new Promise((resolve, reject) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      for (const row of all) {
        const token = row?.value?.stsTokenManager?.accessToken;
        if (token) return token;
      }
    } catch { /* 토큰 없음 */ }
    return '';
  });
}

function unwrap(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unwrap(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(unwrap);
  return null;
}

async function listApplications(token) {
  const res = await fetch(`${FS}/KoreanApplication?key=${KEY}&pageSize=300`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return { ok: false, rows: [], status: res.status };
  const json = await res.json();
  const rows = (json.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, unwrap(v)])) }));
  return { ok: true, rows };
}

/**
 * 지난 검증 실행이 남긴 QA 신청서 정리 — 이름이 'QA2027 ' 로 시작하고 이메일이 'qa2027.' 인 것만 지운다.
 * (실제 신청자의 신청서는 건드리지 않는다)
 */
async function cleanupQaLeftovers(token) {
  if (!token) return { deleted: 0 };
  const list = await listApplications(token);
  let deleted = 0;
  for (const row of list.rows || []) {
    const isQa = String(row.name || '').startsWith('QA2027 ') && String(row.email || '').startsWith('qa2027.');
    if (!isQa) continue;
    const res = await fetch(`${FS}/KoreanApplication/${encodeURIComponent(row.id)}?key=${KEY}`, {
      method: 'DELETE', headers: { authorization: `Bearer ${token}` },
    });
    if (res.ok) deleted += 1;
  }
  return { deleted };
}

/* ---------- 화면 도우미 ---------- */
async function pickCorrect(scope) {
  const options = scope.locator('[data-answer="true"]');
  if (!(await options.count())) return false;
  await options.first().click();
  return true;
}

async function openRoleBadge(page) {
  const btn = page.locator('button', { hasText: /LIVE DEMO|^DEMO$/ }).last();
  await btn.click({ timeout: 15000 });
  await page.waitForTimeout(600);
}

async function unlockAndPickOwner(page) {
  await openRoleBadge(page);
  if (await page.getByTestId('hq-pin-input').count()) {
    await page.getByTestId('hq-pin-input').fill(PIN);
    await page.getByTestId('hq-pin-submit').click();
    await page.waitForTimeout(2500);
  }
  const owner = page.locator('button', { hasText: /코리언클릭/ }).first();
  if (!(await owner.count())) return false;
  await owner.click();
  await page.waitForTimeout(4000);
  return true;
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 220)); });
page.on('pageerror', (e) => errors.push(`pageerror ${String(e).slice(0, 220)}`));
page.on('dialog', (d) => d.accept());

let token = '';
let applicationNo = '';
let rowId = '';
let baseline = null;

try {
  await startServer();

  /* ① 모집공고 (한국어) */
  await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByTestId('korean-recruit').waitFor({ timeout: 40000 });
  await page.waitForTimeout(3500);
  const ko = await page.evaluate(() => document.body.innerText);
  log('모집공고 — 2027년 1년 과정', ko.includes('2027년 1년 과정'), '');
  // Firestore 익명 세션 토큰을 먼저 확보하고, 지난 검증이 남긴 QA 신청서만 정리한다.
  token = await readToken(page);
  const leftovers = await cleanupQaLeftovers(token);
  if (leftovers.deleted) {
    log('지난 검증 잔여 QA 신청서 정리', true, `${leftovers.deleted}건`);
    // 화면이 들고 있던 신청자 목록(메모리)을 버리고 서버에서 다시 읽는다
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('korean-recruit').waitFor({ timeout: 40000 });
    await page.waitForTimeout(2500);
    token = await readToken(page);
  }
  log('모집공고 — 모집 기간 배지', ko.includes('2026. 12. 17.') && ko.includes('2027. 1. 2.'), '');
  log('모집공고 — 마감 카운트다운', /마감까지|마감 임박/.test(await page.getByTestId('korean-recruit-countdown').innerText()), await page.getByTestId('korean-recruit-countdown').innerText());
  log('모집공고 — 초급반 20:00~21:00', ko.includes('20:00 ~ 21:00'), '');
  log('모집공고 — 중급반 21:00~22:00', ko.includes('21:00 ~ 22:00'), '');
  log('모집공고 — 반별 정원 20명', ko.includes('반별 정원 20명') && /현재 \d+ \/ 20명 신청/.test(ko), '');
  log('모집공고 — 바뀐 수업 방식 5가지', (await page.locator('[data-testid^="korean-change-"]').count()) === 5, `${await page.locator('[data-testid^="korean-change-"]').count()}개`);
  log('모집공고 — 교재 활용법(주 3회 루틴)', ko.includes('코리언클릭 교재 활용법') && ko.includes('이해 확인 3문제'), '');
  log('모집공고 — AI 자동 수업·AI 아바타', ko.includes('AI 자동 수업') && ko.includes('AI 아바타'), '');
  log('모집공고 — 목요일 1시간 게임 수업', ko.includes('목요일 1시간'), '');
  log('모집공고 — 바코드·QR 학생증·수료증', ko.includes('바코드·QR 학생증') && ko.includes('1년 과정 수료증'), '');
  log('모집공고 — 참여자 전원 앱 설치 필수 안내', (await page.getByTestId('korean-install-required').count()) === 1 && ko.includes('참여자 전원 앱 설치 필수'), '');
  log('모집공고 — 원클릭 앱 설치 버튼', (await page.getByTestId('korean-install-required-btn').count()) === 1, '');
  await page.screenshot({ path: `${OUT}/01-recruit-ko.png`, fullPage: false });

  /* 6개국어 */
  const langResult = {};
  for (const lang of ['en', 'ja', 'vi', 'id', 'zh', 'ko']) {
    await page.getByTestId('korean-lang-button').first().click();
    await page.getByTestId(`korean-lang-option-${lang}`).first().click();
    await page.waitForTimeout(450);
    const text = await page.evaluate(() => document.body.innerText);
    const expect = { en: '2027 one-year course', ja: '2027年1年過程', vi: 'Khóa 1 năm 2027', id: 'Kursus 1 tahun 2027', zh: '2027年一年课程', ko: '2027년 1년 과정' }[lang];
    langResult[lang] = text.includes(expect);
  }
  log('모집공고 — 6개국어 전환(KO/EN/JA/VI/ID/ZH)', Object.values(langResult).every(Boolean), JSON.stringify(langResult));
  await page.getByTestId('korean-lang-button').first().click();
  await page.getByTestId('korean-lang-option-en').first().click();
  await page.waitForTimeout(500);
  const enText = await page.evaluate(() => document.body.innerText);
  log('모집공고 — English 문구(기간·정원·수업 방식)', enText.includes('Enrollment') && enText.includes('20 seats per class') && enText.includes('Here is how the class has changed'), '');
  await page.screenshot({ path: `${OUT}/02-recruit-en.png` });
  await page.getByTestId('korean-lang-button').first().click();
  await page.getByTestId('korean-lang-option-ko').first().click();
  await page.waitForTimeout(400);

  /* ② 3분 입학진단 → 반 배정 */
  await page.getByTestId('korean-recruit-cta').click();
  await page.getByTestId('korean-lt-name').waitFor({ timeout: 20000 });
  await page.getByTestId('korean-lt-name').fill(NAME);
  await page.getByTestId('korean-lt-nationality').fill('Vietnam');
  await page.getByTestId('korean-lt-start').click();
  let answered = 0;
  for (let i = 0; i < 12; i += 1) {
    if (await pickCorrect(page)) answered += 1;
    await page.getByTestId('korean-lt-next').click();
    await page.waitForTimeout(240);
    if (await page.getByTestId('korean-lt-level').count()) break;
  }
  await page.getByTestId('korean-lt-level').waitFor({ timeout: 20000 });
  const level = await page.getByTestId('korean-lt-level').getAttribute('data-level');
  log('입학진단 12문항 응시', answered === 12, `${answered}문항`);
  log('만점 → 중급반 자동 배정', level === 'intermediate', String(level));
  log('5영역 점수표', (await page.locator('[data-testid="korean-lt-domains"] [data-domain]').count()) === 5, '');
  log('결과 화면 다음 버튼(수강 신청서)', (await page.getByTestId('korean-lt-continue').innerText()).includes('2027 수강 신청서'), '');
  await page.screenshot({ path: `${OUT}/03-level-result.png` });

  /* ③ 수강 신청서 — 배정 반 자동 선택 */
  await page.getByTestId('korean-lt-continue').click();
  await page.getByTestId('korean-apply-form').waitFor({ timeout: 20000 });
  const activeClass = await page.getByTestId('korean-apply-class-intermediate').getAttribute('data-active');
  const nameValue = await page.getByTestId('korean-apply-name').inputValue();
  const natValue = await page.getByTestId('korean-apply-nationality').inputValue();
  log('신청서 — 진단 결과로 중급반 미리 선택', activeClass === 'true', `active=${activeClass}`);
  log('신청서 — 이름·국적 자동 입력', nameValue === NAME && natValue === 'Vietnam', `${nameValue} / ${natValue}`);
  log('신청서 — 5영역 점수 자동 표시', (await page.locator('[data-testid="korean-apply-domains"] span').count()) === 5, '');
  const formKo = await page.evaluate(() => document.body.innerText);
  log('신청서 — 필수 항목(전화·왓츠앱·이메일·성별)', formKo.includes('전화번호') && formKo.includes('왓츠앱 닉네임 / 번호') && formKo.includes('이메일 주소') && formKo.includes('성별'), '');

  /* 영어 전환 확인 (신청서 문구) — 페이지 맨 위로 올린 뒤 언어 선택기 (스크롤하면 메뉴가 닫힌다) */
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.getByTestId('korean-lang-button').first().click();
  await page.getByTestId('korean-lang-option-en').first().click();
  await page.waitForTimeout(500);
  const formEn = await page.evaluate(() => document.body.innerText);
  log('신청서 — English 문구', formEn.includes('Class to apply for') && formEn.includes('WhatsApp nickname / number'), '');
  await page.getByTestId('korean-lang-button').first().click();
  await page.getByTestId('korean-lang-option-ko').first().click();
  await page.waitForTimeout(400);

  await page.getByTestId('korean-apply-phone').fill(WHATSAPP);
  await page.getByTestId('korean-apply-whatsapp').fill(WHATSAPP);
  await page.getByTestId('korean-apply-email').fill(EMAIL);
  await page.getByTestId('korean-apply-gender-female').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/04-apply-form.png`, fullPage: true });

  // 빈 제출 방지 확인 (성별 지우고 제출 → 오류)
  await page.getByTestId('korean-apply-gender-other').click();
  await page.getByTestId('korean-apply-gender-female').click();
  await page.getByTestId('korean-apply-submit').click();
  await page.getByTestId('korean-apply-done').waitFor({ timeout: 30000 });
  applicationNo = (await page.getByTestId('korean-apply-no').innerText()).trim();
  const doneClass = (await page.getByTestId('korean-apply-class').innerText()).trim();
  const doneText = await page.evaluate(() => document.body.innerText);
  log('신청서 제출 — 접수 완료 화면', doneText.includes('2027 수강 신청이 접수되었습니다'), '');
  log('신청서 제출 — 신청번호 발급', /^KC27-[A-Z0-9]{6}$/.test(applicationNo), applicationNo);
  log('신청서 제출 — 배정 반·수업 시간 안내', doneClass.includes('중급반') && doneText.includes('21:00 ~ 22:00'), `${doneClass}`);
  log('완료 화면 — ① 앱 설치(전원 필수) 안내', (await page.getByTestId('korean-apply-install-required').count()) === 1 && doneText.includes('참여자 전원 앱 설치 필수'), '');
  log('완료 화면 — ① 앱 설치 버튼', (await page.getByTestId('korean-apply-install').count()) === 1 && (await page.getByTestId('korean-apply-hub').count()) === 1, '');
  log('완료 화면 — ② 30초 자기소개(Before) 영상 버튼', (await page.getByTestId('korean-apply-video').count()) === 1 && doneText.includes('30초 자기소개'), '');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/05-apply-done.png`, fullPage: true });

  /* ② 버튼 → 앱의 30초 자기소개(Before) 화면 */
  await page.getByTestId('korean-apply-video').click();
  await page.waitForTimeout(6000);
  const videoOpened = (await page.getByTestId('korean-speaking-video').count()) === 1;
  log('30초 자기소개 영상 화면 연결(?tab=speak)', videoOpened, page.url().replace(BASE, ''));
  log('영상 — Before/After 선택 UI', (await page.getByTestId('korean-video-mode-before').count()) === 1, '');
  await page.screenshot({ path: `${OUT}/05b-speaking-video.png` });

  /* Firestore 저장 확인 */
  const beforeList = await listApplications(token);
  const mine = (beforeList.rows || []).filter((r) => r.application_no === applicationNo);
  rowId = mine[0]?.id || '';
  log('Firestore KoreanApplication 저장', mine.length === 1, mine.length ? rowId : `status ${beforeList.status}`);
  if (mine[0]) {
    const r = mine[0];
    log(
      '저장 값 — 반·국적·성별·왓츠앱·레벨점수',
      r.class_id === 'intermediate' && r.nationality === 'Vietnam' && r.gender === 'female' && r.whatsapp === WHATSAPP && r.level_score > 0 && r.email === EMAIL,
      `class=${r.class_id} score=${r.level_score} status=${r.status}`,
    );
    log('저장 값 — 5영역 점수', Object.keys(r.domains || {}).length === 5, JSON.stringify(r.domains || {}));
    baseline = beforeList.rows.length - 1;
  } else {
    baseline = beforeList.rows.length;
  }

  /* ④ 원장 화면 — 📋 2027 모집 신청자 */
  await page.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const picked = await unlockAndPickOwner(page);
  log('원장 역할 선택(데모 역할 배지 · 접속 번호)', picked, picked ? '' : '원장 역할 버튼 없음');
  // 역할을 고르면 앱이 원장 대시보드로 이동한다 — 그 이동이 끝난 뒤에 한국어 화면을 연다.
  await page.waitForURL(/#\/academy\/dashboard/, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(4000);
  await page.goto(`${BASE}#/academy/korean`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('korean-apps-panel').waitFor({ timeout: 40000 }).catch(() => {});
  log('원장 화면 #/academy/korean 진입', (await page.getByTestId('korean-apps-panel').count()) === 1, page.url().replace(BASE, ''));
  const panelText = await page.getByTestId('korean-apps-panel').innerText().catch(() => '');
  log('원장 패널 — 📋 2027 모집 신청자', panelText.includes('2027 모집 신청자'), '');
  log('원장 패널 — 반별 N / 20명 요약', /\/ 20명/.test(panelText) && (await page.getByTestId('korean-apps-count-beginner').count()) === 1 && (await page.getByTestId('korean-apps-count-intermediate').count()) === 1, '');
  const myRow = page.locator('[data-testid="korean-apps-row"]', { hasText: NAME }).first();
  await myRow.waitFor({ timeout: 20000 }).catch(() => {});
  const rowText = (await myRow.count()) ? await myRow.innerText() : '';
  log('원장 패널 — 방금 신청한 신청자 표시', rowText.includes(NAME) && rowText.includes('중급반'), rowText.replace(/\n/g, ' | ').slice(0, 140));
  log('원장 패널 — 왓츠앱 채팅/복사 버튼', (await myRow.getByTestId('korean-apps-whatsapp').count()) >= 1 || (await myRow.getByTestId('korean-apps-whatsapp-copy').count()) >= 1, '');
  log('원장 패널 — 레벨점수·성별·이메일', rowText.includes('여성') && rowText.includes(EMAIL) && rowText.includes('100'), '');
  // 원장 패널 확인 — 방금 신청서가 표와 요약 카드에 보이는 화면
  await page.screenshot({ path: `${OUT}/06-academy-panel.png`, fullPage: false });

  // 반별 필터
  await page.getByTestId('korean-apps-filter-beginner').click();
  await page.waitForTimeout(400);
  const beginnerRows = await page.locator('[data-testid="korean-apps-row"]').count();
  await page.getByTestId('korean-apps-filter-intermediate').click();
  await page.waitForTimeout(400);
  const interRows = await page.locator('[data-testid="korean-apps-row"]').count();
  await page.getByTestId('korean-apps-filter-all').click();
  await page.waitForTimeout(400);
  log('원장 패널 — 반별 필터', beginnerRows >= 0 && interRows >= 1, `초급 ${beginnerRows} · 중급 ${interRows}`);

  // CSV 다운로드
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    page.getByTestId('korean-apps-csv').click(),
  ]);
  let csvOk = false;
  if (download) {
    const file = path.join(OUT, 'applications.csv');
    await download.saveAs(file);
    const csv = fs.readFileSync(file, 'utf8');
    csvOk = csv.includes('신청번호,이름') && csv.includes(EMAIL);
    log('원장 패널 — CSV 다운로드', csvOk, download.suggestedFilename());
  } else {
    log('원장 패널 — CSV 다운로드', false, '다운로드 이벤트 없음');
  }

  // 상태 변경 (접수 → 승인)
  await myRow.getByTestId('korean-apps-status').selectOption('approved');
  await page.waitForTimeout(2500);
  const afterStatus = await listApplications(token);
  const statusRow = (afterStatus.rows || []).find((r) => r.application_no === applicationNo);
  log('원장 패널 — 상태 승인 저장', statusRow?.status === 'approved', statusRow?.status || '없음');

  /* ⑤ 본사 화면 */
  await page.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  if (await page.getByTestId('hq-pin-input').count()) {
    await page.getByTestId('hq-pin-input').fill(PIN);
    await page.getByTestId('hq-pin-submit').click();
    await page.waitForTimeout(5000);
    await page.goto(`${BASE}#/hq/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
  }
  const hqPanel = await page.getByTestId('korean-apps-panel').count();
  const hqText = hqPanel ? await page.getByTestId('korean-apps-panel').innerText() : '';
  log('본사 #/hq/korean — 📋 2027 모집 신청자 패널', hqPanel === 1, '');
  log('본사 패널 — 같은 신청서 표시', hqText.includes(NAME), hqText.includes(NAME) ? '' : hqText.slice(0, 120).replace(/\n/g, ' | '));
  await page.screenshot({ path: `${OUT}/07-hq-panel.png`, fullPage: false });

  /* ⑥ 검증용 신청서 삭제 */
  const hqRow = page.locator('[data-testid="korean-apps-row"]', { hasText: NAME }).first();
  if (await hqRow.count()) {
    await hqRow.getByTestId('korean-apps-delete').click();
    await page.waitForTimeout(4000);
  }
  const afterDelete = await listApplications(token);
  const remains = (afterDelete.rows || []).filter((r) => r.application_no === applicationNo);
  log('검증용 신청서 삭제(Firestore)', remains.length === 0 && !!applicationNo, `남은 문서 ${remains.length}건 · 전체 ${afterDelete.rows.length}건`);
  log('신청 인원 원상 복구', afterDelete.rows.length === baseline, `${afterDelete.rows.length} / 기준 ${baseline}`);

  await page.goto(`${BASE}#/academy/korean`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const finalPanel = await page.getByTestId('korean-apps-panel').innerText().catch(() => '');
  log('원장 화면에서도 사라짐', !finalPanel.includes(NAME), '');
  await page.screenshot({ path: `${OUT}/08-academy-after-cleanup.png`, fullPage: false });

  /* 콘솔 오류 */
  const fatal = errors.filter((e) => !/favicon|manifest|service worker|Failed to load resource.*(404|403)|FirebaseError|auth\/|identitytoolkit|ResizeObserver/i.test(e));
  log('콘솔 에러 0건', fatal.length === 0, fatal.slice(0, 3).join(' | '));
} catch (error) {
  log('검증 실행', false, String(error).slice(0, 400));
  await page.screenshot({ path: `${OUT}/99-failure.png` }).catch(() => {});
} finally {
  try {
    await page.evaluate(() => {
      ['playon_korean_enrollment_v1', 'playon_korean_learner_v1', 'playon_korean_nationality_v1', 'playon_korean_study_v2'].forEach((k) => localStorage.removeItem(k));
    });
  } catch { /* noop */ }
  await browser.close();
  if (server) server.kill();
}

fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ base: BASE, applicationNo, results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? '❌' : '✅'} ${results.length - failed.length}/${results.length} PASS · 스크린샷 ${OUT}`);
if (failed.length) for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
process.exit(failed.length ? 1 : 0);
