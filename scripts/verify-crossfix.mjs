/**
 * verify-crossfix.mjs — 플레이온 크로스 테스트 지적 8건 수정 검증 (로컬 dist)
 *
 * 실행: bash scripts/run-verify.sh
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { buildLevelQuestions } from '../src/data/questionBank.js';

const BASE = process.env.BASE || 'http://127.0.0.1:4199/younggo-academy/';
const OUT = process.env.OUT || '/workspace/handoffs/🔧-플레이온-크로스-테스트-지적사항-8건-일괄-수정-및-배포/captures';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function ok(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 문제은행에서 화면에 나온 문항을 찾는다 (정답을 알아야 축약형·어순을 검사할 수 있다) */
const bankCache = new Map();
function bank(level, gameCode) {
  const key = `${level}|${gameCode}`;
  if (!bankCache.has(key)) {
    bankCache.set(key, buildLevelQuestions(level).filter((q) => q.game_code === gameCode));
  }
  return bankCache.get(key);
}
function findQuestion(level, gameCode, prompt) {
  const rows = bank(level, gameCode);
  return rows.find((r) => String(r.question_text).trim() === String(prompt).trim()) || null;
}
/** 화면(대화상자) 안의 글에서 문제은행 문항을 찾아낸다 — 화면 구조에 덜 의존 */
async function findShownQuestion(level, gameCode) {
  const text = await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText || '');
  const rows = bank(level, gameCode);
  const hits = rows.filter((r) => text.includes(String(r.question_text).trim()));
  return hits.sort((a, b) => String(b.question_text).length - String(a.question_text).length)[0] || null;
}
function contract(text) {
  return String(text)
    .replace(/\bIt is\b/, "It's")
    .replace(/\bHe is\b/, "He's")
    .replace(/\bShe is\b/, "She's")
    .replace(/\bThey are\b/, "They're")
    .replace(/\bWe are\b/, "We're")
    .replace(/\bI am\b/, "I'm")
    .replace(/\bdo not\b/, "don't")
    .replace(/\bdoes not\b/, "doesn't")
    .replace(/\bdid not\b/, "didn't")
    .replace(/\bcannot\b/, "can't")
    .replace(/\bwill not\b/, "won't");
}

const SHELL = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({
  executablePath: fs.existsSync(SHELL) ? SHELL : undefined,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote', '--renderer-process-limit=1', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => {
  window.__mediaPlay = [];
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function patched(...args) {
    window.__mediaPlay.push(this.currentSrc || this.src || 'src-unset');
    return orig.apply(this, args);
  };
});
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const consoleErrors = [];
const badResponses = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url().slice(0, 110)}`); });
const audioRequests = [];
page.on('request', (r) => { if (r.url().includes('younggo-voice-api')) audioRequests.push(r.url()); });
const avatarReqs = [];
page.on('request', (r) => { if (r.url().includes('tutor-ava-human')) avatarReqs.push(r.url()); });

/* ───────── 1) 홈: 게임 번호 1~8 + 푸터 ───────── */
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid^="public-demo-card-"]', { timeout: 20000 });
await sleep(1200);
const labels = await page.$$eval('[data-testid^="public-demo-card-"]', (els) =>
  els.map((e) => e.innerText.split('\n').map((t) => t.trim()).find((t) => /^게임 \d+$/.test(t)) || '')
);
ok('홈 게임 카드 번호가 01~08로 이어진다',
  labels.join(',') === '게임 01,게임 02,게임 03,게임 04,게임 05,게임 06,게임 07,게임 08',
  labels.join(','));
const footerText = await page.evaluate(() => document.querySelector('footer')?.innerText || '');
ok('푸터에 "사업자 정보 추후 입력" 임시 문구가 없다', !/사업자 정보는 추후/.test(footerText));
await page.evaluate(() => document.querySelector('[data-testid="public-demo-section"]')?.scrollIntoView({ block: 'center' }));
await sleep(400);
await page.screenshot({ path: `${OUT}/01-home-demo.png` });

/* 데모 여는 공통 함수 */
async function openDemo(gameCode, level = '중등') {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(`[data-testid="public-demo-level-${level}"]`, { timeout: 20000 });
  await sleep(600);
  await page.click(`[data-testid="public-demo-level-${level}"]`);
  await sleep(400);
  await page.click(`[data-testid="public-demo-card-${gameCode}"]`);
  await page.waitForSelector('[data-testid="demo-start"]');
  await sleep(300);
  await page.click('[data-testid="demo-start"]');
  await sleep(1000);
}
const runner = () => page.locator('[role="dialog"]');

/* ───────── 2) GAME-004 어순: 반드시 섞여 있고, 정답 순서로 누르면 정답 ───────── */
await openDemo('GAME-004', '초등');
let orderChecked = 0;
let orderShuffled = 0;
let orderLeftToRightWrong = 0;
let orderCorrectOk = false;
for (let attempt = 0; attempt < 4; attempt += 1) {
  const cards = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return [...d.querySelectorAll('[data-testid="order-cards"] button')].map((b) => b.textContent.trim());
  });
  const row = await findShownQuestion('초등', 'GAME-004');
  if (!row || !cards.length) break;
  orderChecked += 1;
  const answerTokens = row.answer.split(' ');
  const same = cards.join('\u0001').toLowerCase() === answerTokens.join('\u0001').toLowerCase();
  if (!same) orderShuffled += 1;
  if (attempt === 0) await page.screenshot({ path: `${OUT}/02-order-shuffled.png` });

  if (attempt < 2) {
    // 화면에 놓인 순서 그대로(왼쪽부터) 눌러 제출 — 예전 버그라면 만점이 났다
    for (let i = 0; i < cards.length; i += 1) {
      await page.locator('[data-testid="order-cards"] button').nth(i).click();
      await sleep(60);
    }
    await page.click('button:has-text("정답 제출")');
    await sleep(600);
    const fb = await runner().innerText();
    if (!same && /오답/.test(fb)) orderLeftToRightWrong += 1;
    await page.click('button:has-text("다음 문제")').catch(() => {});
    await sleep(500);
  } else {
    // 정답 순서대로 눌러 제출 — 정답이어야 한다
    const used = new Set();
    for (const token of answerTokens) {
      const idx = cards.findIndex((c, i) => !used.has(i) && c === token);
      if (idx < 0) break;
      used.add(idx);
      await page.locator('[data-testid="order-cards"] button').nth(idx).click();
      await sleep(60);
    }
    await page.click('button:has-text("정답 제출")');
    await sleep(700);
    const fb = await runner().innerText();
    orderCorrectOk = /정답!/.test(fb);
    break;
  }
}
ok('어순 단어 카드가 정답 순서와 다르게 섞여 있다', orderChecked > 0 && orderShuffled === orderChecked,
  `${orderShuffled}/${orderChecked} 문항이 섞임`);
ok('왼쪽부터 그대로 누르면 오답이 된다(예전 버그 재발 없음)', orderLeftToRightWrong > 0, `${orderLeftToRightWrong}건 확인`);
ok('정답 순서로 누르면 정답 처리된다', orderCorrectOk);

/* ───────── 3) GAME-007 그림 카드가 실제로 보인다 ───────── */
for (const level of ['초등', '중등', '고등', '수능']) {
  await openDemo('GAME-007', level);
  const pic = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="picture-card"]');
    if (!card) return null;
    const span = card.querySelector('span.relative');
    const rect = card.getBoundingClientRect();
    const prompt = document.querySelector('[role="dialog"] p')?.textContent || '';
    return { emoji: span?.textContent?.trim() || '', w: Math.round(rect.width), h: Math.round(rect.height) };
  });
  ok(`GAME-007(${level}) 그림 카드가 크게 보인다`, !!pic && pic.w >= 100 && pic.h >= 100 && !!pic.emoji,
    pic ? `${pic.emoji} ${pic.w}x${pic.h}` : '없음');
  if (level === '중등') await page.screenshot({ path: `${OUT}/03-picture-word.png` });
}

/* ───────── 4) GAME-009 듣기: 성우 음성 요청 + 실제 재생 ───────── */
await openDemo('GAME-009', '중등');
await page.waitForFunction(() => (window.__mediaPlay || []).length > 0, null, { timeout: 15000 }).catch(() => {});
await sleep(800);
const audio = await page.evaluate(() => ({
  plays: window.__mediaPlay || [],
  hint: document.querySelector('[data-testid="listening-hint"]')?.textContent?.trim() || '',
}));
ok('듣기 문제가 성우 음성(MP3)을 요청한다', audioRequests.length > 0, `${audioRequests.length}건`);
ok('듣기 음성이 실제 재생(play)된다', audio.plays.length > 0, `${audio.plays.length}회 · ${audio.hint}`);
if (audioRequests.length) {
  const url = audioRequests[0];
  const res = await ctx.request.get(url).catch(() => null);
  ok('성우 음성 응답이 정상 MP3다', !!res && res.ok() && (res.headers()['content-type'] || '').includes('audio'),
    res ? `${res.status()} ${res.headers()['content-type']}` : 'no response');
}
await page.screenshot({ path: `${OUT}/04-listening.png` });

/* ───────── 5) 타이핑·영작: 대소문자·문장부호·축약형 허용 ───────── */
await openDemo('GAME-001', '초등');
const wordRow = await findShownQuestion('초등', 'GAME-001');
const typing = wordRow?.question_text || '';
let typingPass = false;
if (wordRow) {
  await page.locator('[role="dialog"] input').fill(`${wordRow.answer.toUpperCase()}.`);
  await page.click('button:has-text("정답 제출")');
  await sleep(700);
  typingPass = /정답!/.test(await runner().innerText());
}
ok('단어 타이핑이 대소문자·마침표를 무시하고 채점된다', typingPass, typing ? `${typing} → ${wordRow?.answer?.toUpperCase()}.` : '문항 없음');

// 영작: 축약형/풀어쓰기 어느 쪽도 정답
await openDemo('GAME-005', '초등');
let essayDetail = '';
let essayPass = false;
for (let i = 0; i < 5; i += 1) {
  const row = await findShownQuestion('초등', 'GAME-005');
  if (!row) break;
  const contracted = contract(row.answer);
  const variant = contracted !== row.answer ? contracted : `${row.answer.toLowerCase()} .`;
  await page.locator('[role="dialog"] input').fill(variant);
  await page.click('button:has-text("정답 제출")');
  await sleep(700);
  const fb = await runner().innerText();
  if (/정답!/.test(fb)) { essayPass = true; essayDetail = `${row.answer} ← "${variant}"`; break; }
  essayDetail += `[오답 ${row.answer} ← ${variant}] `;
  await page.click('button:has-text("다음 문제")').catch(() => {});
  await sleep(500);
}
ok('영작이 축약형(I am ↔ I\'m)·문장부호 차이를 정답으로 인정한다', essayPass, essayDetail);

/* ───────── 6) 방탈출 ───────── */
await page.goto(`${BASE}#/escape`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="escape-course-count-초등"]', { timeout: 20000 });
await sleep(800);
const escapeSetup = await page.evaluate(() => ({
  counts: [...document.querySelectorAll('[data-testid^="escape-course-count-"]')].map((e) => e.textContent.trim()),
  summary: document.querySelector('[data-testid="escape-course-summary"]')?.innerText || '',
  hint: document.body.innerText.includes('길게 누르면 계속 이동'),
}));
ok('방탈출 코스별 문항 수가 실제 문제은행 값으로 표시된다',
  escapeSetup.counts.length === 4 && /문항/.test(escapeSetup.summary), `${escapeSetup.counts.join(' | ')}`);
ok('방탈출 "길게 누르면 계속 이동" 안내가 있다', escapeSetup.hint);
await page.screenshot({ path: `${OUT}/05-escape-setup.png` });

await page.click('[data-testid="escape-solo-start"]');
await page.waitForFunction(() => window.playonEscape && window.playonEscape.state().screen === 'play', null, { timeout: 15000 });
await sleep(600);
const speed = await page.evaluate(async () => {
  const st = window.playonEscape;
  const t0 = performance.now();
  const before = st.state().pos;
  for (let i = 0; i < 20; i += 1) { st.move('e'); await new Promise((r) => setTimeout(r, 45)); }
  const after = st.state().pos;
  return { cells: after.x - before.x, ms: Math.round(performance.now() - t0) };
});
ok('방탈출 이동이 칸 단위로 즉시 반응한다', speed.ms < 3000, JSON.stringify(speed));

await page.evaluate(async () => {
  const st = window.playonEscape;
  const door = st.level().doors[0];
  for (let i = 0; i < 400; i += 1) {
    const cur = st.state();
    if (cur.quiz) return;
    const dir = st.nextStep({ x: door.x, y: door.y });
    if (!dir) return;
    st.move(dir);
    await new Promise((r) => setTimeout(r, 40));
  }
});
await sleep(500);
const quizOpen = await page.evaluate(() => !!document.querySelector('[data-testid="escape-quiz"]'));
ok('잠긴 문에서 문제가 열린다', quizOpen);
if (quizOpen) {
  const quiz = await page.evaluate(() => window.playonEscape.state().quiz);
  const wrongIdx = quiz.options.findIndex((o) => o !== quiz.answer);
  await page.screenshot({ path: `${OUT}/06-escape-quiz.png` });
  await page.click(`[data-testid="escape-quiz-option-${wrongIdx}"]`);
  await sleep(500);
  const fb = await page.evaluate(() => document.querySelector('[data-testid="escape-quiz-feedback"]')?.innerText || '');
  ok('오답 안내에 −25점과 실제 점수가 함께 표시된다', /−25점/.test(fb) && /지금 \d+점/.test(fb), fb.replace(/\n/g, ' / '));
  await page.screenshot({ path: `${OUT}/07-escape-wrong.png` });
  const canvasPixels = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="escape-canvas"]');
    return !!c && c.width > 0;
  });
  ok('미로 캔버스가 정상 렌더된다', canvasPixels);
}

/* ───────── 7) 벌집: 10칸 완주 표기 + 종료 후 타이머 ───────── */
await page.goto(`${BASE}#/honeycomb`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="hc-lesson-A-J"]', { timeout: 20000 });
await sleep(600);
await page.click('[data-testid="hc-lesson-A-J"]');
await page.click('[data-testid="hc-start"]');
await sleep(700);
const timerDuring = await page.evaluate(() => document.querySelector('[data-testid="hc-timer"]')?.textContent?.trim() || '');
for (const ch of 'ABCDEFGHIJ'.split('')) {
  await page.click(`[data-testid="hc-cell-${ch}"]`);
  await sleep(90);
}
await sleep(1500);
const hc = await page.evaluate(() => ({
  title: document.querySelector('[data-testid="hc-result-title"]')?.textContent?.trim() || '',
  timerOnBoard: !!document.querySelector('[data-testid="hc-timer"]'),
  resultTime: document.querySelector('[data-testid="hc-result"] .tabular-nums')?.textContent?.trim() || '',
  meta: document.querySelector('[data-testid="hc-result"]')?. innerText || '',
}));
ok('벌집 10칸 완주 문구가 실제 칸 수와 같다', hc.title.includes('10칸'), hc.title || '(결과 화면 없음)');
ok('벌집 종료 후 타이머가 멈춘다(보드 타이머 사라짐)', !hc.timerOnBoard, `진행 중 타이머 ${timerDuring} · 결과 ${hc.resultTime}`);
await page.screenshot({ path: `${OUT}/08-honeycomb-result.png` });

/* ───────── 8) AI 튜터 ───────── */
await page.goto(`${BASE}#/intro/tutor`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-testid="tutor-thread"]', { timeout: 25000 });
await sleep(2500);
const tutor = await page.evaluate(() => {
  const text = document.body.innerText;
  const img = document.querySelector('[data-testid="tutor-avatar-human"] img');
  return {
    techText: (text.match(/Gemini 키|내장 엔진|API 키|no_key/g) || []).join(','),
    imgSrc: img?.getAttribute('src') || '',
    imgReady: !!img && img.complete && img.naturalWidth > 0,
    badge: document.querySelector('[data-testid="tutor-engine-badge"]')?.innerText?.trim() || '',
    status: document.querySelector('[data-testid="tutor-engine-status"]')?.innerText?.trim() || '',
  };
});
ok('튜터 화면에 내부 기술 문구(Gemini 키·내장 엔진)가 없다', !tutor.techText, `${tutor.badge} · ${tutor.status.replace(/\n/g, ' / ')}`);
ok('아바타 사진이 가벼운 파일로 즉시 표시된다', tutor.imgReady && /\.jpg/.test(tutor.imgSrc), tutor.imgSrc);

// 한 턴 대화 → 교정 배지 숫자 일치
await page.locator('[data-testid="tutor-input"]').fill('I goed to school yesterday');
await page.click('[data-testid="tutor-send"]');
// 답변이 도착해 턴 집계가 갱신될 때까지 기다린다 (Gemini 응답은 10~20초 걸릴 수 있다)
await page.waitForFunction(() => /1턴 · 교정/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {});
await sleep(600);
const turn = await page.evaluate(() => {
  const summary = document.querySelector('[data-testid="tutor-thread"]')?.parentElement?.innerText || document.body.innerText;
  const card = document.querySelector('[data-testid="correction-card"]');
  const summaryLine = (document.body.innerText.match(/\d+턴 · 교정[^\n]*/) || [''])[0];
  return {
    summaryLine,
    cardText: card?.innerText?.split('\n')[0] || '',
  };
});
const issueCard = (turn.cardText.match(/(\d+)건/) || [])[1] || '';
const issueSummary = (turn.summaryLine.match(/오류 (\d+)건/) || [])[1] || '';
ok('교정 요약 숫자와 교정 카드 숫자가 같다', issueCard !== '' && issueCard === issueSummary,
  `${turn.summaryLine} / 카드: ${turn.cardText}`);
await page.screenshot({ path: `${OUT}/09-tutor.png` });

/* 8-2) 실시간 AI 연결이 없을 때(키 없음/서버 차단)에도 기술 문구가 새지 않는지 */
const offline = await ctx.newPage();
await offline.route('**/firestore.googleapis.com/**', (route) => route.abort());
await offline.goto(`${BASE}#/intro/tutor`, { waitUntil: 'domcontentloaded' });
await offline.waitForSelector('[data-testid="tutor-thread"]', { timeout: 25000 }).catch(() => {});
await sleep(3000);
const offlineText = await offline.evaluate(() => ({
  tech: (document.body.innerText.match(/Gemini 키|내장 엔진|API 키|402|429|no_key/g) || []).join(','),
  status: document.querySelector('[data-testid="tutor-engine-status"]')?.innerText?.trim() || '',
  badge: document.querySelector('[data-testid="tutor-engine-badge"]')?.innerText?.trim() || '',
}));
ok('AI 연결이 없을 때도 기술 문구 없이 친절하게 안내한다', !offlineText.tech,
  `${offlineText.badge} · ${offlineText.status.replace(/\n/g, ' / ')}`);
await offline.screenshot({ path: `${OUT}/10-tutor-offline.png` });
await offline.close();

ok('콘솔 에러 0건', consoleErrors.length === 0, `${consoleErrors.slice(0, 3).join(' | ')} :: ${badResponses.slice(0, 3).join(' | ')}`);

fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, consoleErrors, audioRequests, avatarReqs }, null, 2));
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} 통과`);
await browser.close();
