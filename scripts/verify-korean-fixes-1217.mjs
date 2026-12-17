/**
 * verify-korean-fixes-1217.mjs — 코리언클릭·플레이온 지적 11건 일괄 수정 라이브 검증
 *
 *   node scripts/verify-korean-fixes-1217.mjs
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-korean-fixes-1217.mjs
 *
 * 확인 항목 (성헌님 [ #36857 ][ #36905 ] 지적 그대로)
 *   ① 모집공고  1) '훨씬 빨리 늡니다' 오타  2) 기관명·2027 SEATS 6개국어  3) JA·ZH 문장  4) 우하단 플로팅 버튼 겹침
 *   ② 학습 허브 1) 미리보기 진위확인 노란 배너 먼저  2) 달성 조건 안내 = 실제 규칙
 *              3) 웹진 단원 완료 → 맞춤 숙제 배지 즉시 완료  4) 수료증 분모·바코드 넘침
 *              5) 외국어 모드에 한국어 잔존 0
 *   ③ 플레이온  1) 상단 메뉴 404 없음  2) 'N종' 문구 = 카드 수
 *   + KO/EN/JA/ZH · 모바일 390px · 콘솔 에러 0건 · 스크린샷
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 4433);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || LOCAL_BASE;
const USE_LOCAL_SERVER = !process.env.BASE;
const OUT = process.env.SHOT_DIR || path.join(process.cwd(), 'captures-korean-fixes-1217');
fs.mkdirSync(OUT, { recursive: true });

const PLAYON_CODE = process.env.PLAYON_CODE || 'mail-verify-17074';
const SALT = 'koreanclick-intl-edu-2026';

const results = [];
function log(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
}

let server = null;
async function startServer() {
  if (!USE_LOCAL_SERVER) return;
  server = spawn(process.execPath, ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${LOCAL_BASE}index.html`);
      if (res.ok) return;
    } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('로컬 정적 서버가 뜨지 않았습니다.');
}

/* ---------- 미리보기 문서 서명 (src/lib/koreanCredentials.js 와 같은 FNV-1a 식) ---------- */
function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < String(text).length; i += 1) {
    hash ^= String(text).charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}
function previewDoc() {
  const row = {
    kind: 'card',
    number: 'KCC-2026-QA0001-P',
    name: 'QA Lina',
    nationality: 'Vietnam',
    level: 'beginner',
    levelScore: 72,
    score: 72,
    gameBest: 60,
    studyMinutes: 45,
    unitsDone: 3,
    issuer: '코리언클릭 국제교육원',
    issuer_en: 'KoreanClick International Education Center',
    issuedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    preview: true,
    academy_code: 'koreanclick',
  };
  row.sig = fnv1a([row.number, row.kind, row.name, row.issuedAt, 'P', SALT].join('|')).toString(36);
  return row;
}

/* 방문자 브라우저에 심는 값 — 언어·배정 반·학습 기록 */
function seedScript({ lang = 'ko', withStudy = false, levelScore = 72, units = ['b1', 'b2', 'b3'] }) {
  return `(() => {
    try {
      localStorage.setItem('koreanclick.lang', ${JSON.stringify(lang)});
      const now = new Date();
      const iso = (d) => d.toISOString();
      const day = (offset) => { const d = new Date(now); d.setDate(d.getDate() + offset); return d; };
      const enrollment = {
        learnerId: 'qa-lina-1217',
        name: 'QA Lina',
        nationality: 'Vietnam',
        level: 'beginner',
        levelScore: ${Number(levelScore) || 72},
        domains: { tense: { score: 40, total: 2 }, question: { score: 80, total: 2 }, order: { score: 80, total: 2 }, phrase: { score: 90, total: 2 }, reaction: { score: 90, total: 2 } },
        weak: ['tense'],
        joinedAt: iso(day(-3)),
        testAt: iso(day(-3)),
      };
      localStorage.setItem('playon_korean_enrollment_v1', JSON.stringify({ koreanclick: enrollment }));
      ${withStudy ? `
      const ev = [];
      const units = {};
      ${JSON.stringify(units)}.forEach((id, i) => {
        const at = iso(day(-3 + i));
        units[id] = { prep_at: at, check_score: 100, minutes: 12, attempts: 1, review_at: at };
        ev.push({ at, date: at.slice(0, 10), kind: 'prep', unit_id: id, minutes: 12, score: 100 });
      });
      localStorage.setItem('playon_korean_study_v2', JSON.stringify({ koreanclick: { events: ev, units, games: { verbs: { best: 60, plays: 1, last_at: iso(day(-1)) } }, battles: {}, mistakes: {}, updated_at: iso(now) } }));
      ` : `
      localStorage.setItem('playon_korean_study_v2', JSON.stringify({ koreanclick: { events: [], units: {}, games: {}, battles: {}, mistakes: {} } }));
      `}
      localStorage.removeItem('playon_korean_homework_v1');
    } catch (e) {}
  })();`;
}

const errors = [];
function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`${label} · pageerror · ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/favicon|manifest|net::ERR_|Failed to load resource/i.test(text)) return;
    errors.push(`${label} · console · ${text}`);
  });
}

const hangul = (s) => (String(s || '').match(/[가-힣]+/g) || []);

async function visibleHangul(page, selector = 'body') {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return [];
    return (root.innerText || '').split('\n').map((s) => s.trim()).filter((s) => /[가-힣]/.test(s));
  }, selector);
}

async function rect(page, selector) {
  const el = await page.$(selector);
  if (!el) return null;
  return el.boundingBox();
}
function overlap(a, b) {
  if (!a || !b) return false;
  return !(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1);
}

const browser = await chromium.launch();
let okCount = 0;

try {
  await startServer();

  /* ══════════════════════ ① 모집공고 ══════════════════════ */
  for (const lang of ['ko', 'en', 'ja', 'zh']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, `recruit-${lang}`);
    await page.addInitScript(seedScript({ lang }));
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]', { timeout: 30000 });
    await page.waitForTimeout(1200);
    const h1 = (await page.textContent('h1')) || '';
    const body = await page.evaluate(() => document.body.innerText);

    if (lang === 'ko') {
      const good = /훨씬 빨리 늡니다/.test(body) && !/훨씬 빨리 늘습니다/.test(body);
      log('①-1 오타 "훨씬 빨리 늡니다"', good, good ? '' : '문구를 찾지 못했습니다');
      if (good) okCount += 1;
    }

    if (lang === 'en') {
      const nameOk = /KoreanClick International Education Center/.test(body);
      log('①-2 EN 기관명 번역', nameOk, nameOk ? '' : '히어로/푸터에 영문 기관명 없음');
      if (nameOk) okCount += 1;
      const jaOnly = hangul(body);
      log('①-2/②-5 EN 한국어 잔존', jaOnly.length === 0, jaOnly.slice(0, 6).join(' | '));
      if (!jaOnly.length) okCount += 1;
      const seats = await page.evaluate(() => [...document.querySelectorAll('p')].some((p) => p.textContent.trim() === '2027 SEATS'));
      log('①-2 "2027 SEATS" 영문 유지', seats);
      if (seats) okCount += 1;
      await page.screenshot({ path: path.join(OUT, '01-recruit-en-desktop.png'), fullPage: false });
    }

    if (lang === 'zh') {
      const zhOk = /KoreanClick国际教育学院/.test(body) && /安装学院应用/.test(body);
      log('①-2/③ ZH 번역(기관명·앱 설치)', zhOk, zhOk ? '' : '중문 번역 미적용');
      if (zhOk) okCount += 1;
      const left = hangul(body);
      log('②-5 ZH 한국어 잔존', left.length === 0, left.slice(0, 6).join(' | '));
      if (!left.length) okCount += 1;
      await page.screenshot({ path: path.join(OUT, '02-recruit-zh-desktop.png') });
    }

    if (lang === 'ja') {
      const jaOk = /コリアンクリック国際教育学院/.test(body) && /学院アプリをインストール/.test(body) && /1年課程/.test(body);
      log('①-3 JA 번역(기관명·앱 설치·1年課程)', jaOk, jaOk ? '' : '일본어 번역 미적용');
      if (jaOk) okCount += 1;
      const left = hangul(body);
      log('②-5 JA 한국어 잔존', left.length === 0, left.slice(0, 6).join(' | '));
      if (!left.length) okCount += 1;
      await page.screenshot({ path: path.join(OUT, '03-recruit-ja-desktop.png') });
    }

    log(`① 히어로 제목 번역(${lang})`, lang === 'ko' ? h1.includes('코리언클릭') : !/[가-힣]/.test(h1), h1.replace(/\s+/g, ' ').slice(0, 60));

    /* ④ 우하단 플로팅 버튼 — 겹침 없음 */
    await page.waitForSelector('button:has-text("DEMO")', { timeout: 8000 }).catch(() => {});
    const demo = await rect(page, 'button:has-text("DEMO")');
    const bug = await rect(page, 'button[aria-label="버그 신고"]');
    const ai = await rect(page, '.ahw-fab');
    const vw = page.viewportSize().width;
    const noOverlap = !overlap(demo, bug) && !overlap(demo, ai) && !overlap(bug, ai);
    const demoLeft = demo && demo.x < vw / 2;
    log(`①-4 플로팅 버튼 겹침 없음(${lang})`, noOverlap && demoLeft,
      `demo=${demo ? `${Math.round(demo.x)},${Math.round(demo.y)} ${Math.round(demo.width)}x${Math.round(demo.height)}` : '없음'} bug=${!!bug} ai=${!!ai}`);
    if (noOverlap && demoLeft) okCount += 1;

    await ctx.close();
  }

  /* ══════════════════════ ② 학습 허브 ══════════════════════ */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'hub-en');
    await page.addInitScript(seedScript({ lang: 'en' }));
    await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-study-hub"], header h1, [data-testid="korean-homework"]', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);

    /* 웹진 본문·카드의 한국어는 학습 대상이라 그대로 둔다 — UI 틀(상단·단계·주간표·맞춤 숙제)만 검사 */
    const uiText = await page.evaluate(() => {
      const sels = ['[data-testid="korean-hub-tabs"]', '[data-testid="korean-hub-steps"]', '[data-testid="korean-week-panel"]', '[data-testid="korean-homework"] > div:first-child'];
      const parts = sels.map((sel) => [...document.querySelectorAll(sel)].map((el) => el.innerText).join('\n'));
      // 상단 줄(학원 홈 · 게임 버튼 · 언어 선택)만 따로
      const topLink = [...document.querySelectorAll('a')].find((a) => /Academy home|학원 홈/.test(a.textContent || ''));
      if (topLink && topLink.parentElement) parts.push(topLink.parentElement.innerText);
      return parts.join('\n');
    });
    const left = hangul(uiText);
    log('②-5 학습 허브 EN 한국어 잔존(UI 틀)', left.length === 0, left.slice(0, 8).join(' | '));
    if (!left.length) okCount += 1;

    const gameBtn = await page.evaluate(() => [...document.querySelectorAll('a,button')].some((x) => /Check with a game/.test(x.textContent || '')));
    log('②-5 상단 "게임으로 확인" 번역', gameBtn);
    if (gameBtn) okCount += 1;

    const redBanner = (await page.textContent('[data-testid="korean-red-banner"]').catch(() => '')) || '';
    const ruleOk = /10 minutes|sessions|minutes/i.test(redBanner) && !/one unit/i.test(redBanner);
    log('②-2 달성 조건 안내 일치(EN)', ruleOk, redBanner.replace(/\s+/g, ' ').slice(0, 110));
    if (ruleOk) okCount += 1;

    await page.screenshot({ path: path.join(OUT, '04-hub-en-desktop.png') });
    await ctx.close();
  }

  /* ②-5 JA · ZH 학습 허브 — 요일 표기·상단 버튼에 한국어가 남지 않는지 */
  for (const lang of ['ja', 'zh']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, `hub-${lang}`);
    await page.addInitScript(seedScript({ lang }));
    await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    const uiText = await page.evaluate(() => ['[data-testid="korean-hub-tabs"]', '[data-testid="korean-hub-steps"]', '[data-testid="korean-week-panel"]', '[data-testid="korean-homework"] > div:first-child']
      .map((sel) => [...document.querySelectorAll(sel)].map((el) => el.innerText).join('\n'))
      .join('\n'));
    const left = hangul(uiText);
    log(`②-5 학습 허브 ${lang.toUpperCase()} 요일·버튼 한국어 잔존`, left.length === 0, left.slice(0, 6).join(' | '));
    if (!left.length) okCount += 1;
    await page.screenshot({ path: path.join(OUT, `04b-hub-${lang}.png`) });
    await ctx.close();
  }

  /* ②-3 웹진 단원 완료 → 맞춤 숙제 배지 즉시 갱신 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'homework');
    await page.addInitScript(seedScript({ lang: 'ko', withStudy: true, units: ['b1'] }));
    await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-homework"]', { timeout: 30000 });
    await page.waitForTimeout(1200);

    const unitTask = await page.$('[data-testid^="korean-homework-task-unit-"]');
    const unitDoneBefore = unitTask ? await unitTask.getAttribute('data-done') : null;
    const testid = unitTask ? await unitTask.getAttribute('data-testid') : '';
    const unitId = testid.replace('korean-homework-task-unit-', '');
    log('②-3 숙제 웹진 항목 찾음', !!unitTask, `${testid} done=${unitDoneBefore}`);

    if (unitTask) {
      await page.click(`[data-testid="korean-homework-start-${testid.replace('korean-homework-task-', '')}"]`);
      await page.waitForSelector('[data-testid="korean-unit-read"], [data-testid="korean-unit-check"]', { timeout: 20000 });
      if (!(await page.$('[data-testid="korean-unit-check"]'))) {
        await page.click('[data-testid="korean-unit-check-start"]');
        await page.waitForSelector('[data-testid="korean-unit-check"]');
      }
      // 정답 보기를 눌러 3문제 통과
      const answers = await page.$$('[data-testid="korean-check-option"][data-answer="true"]');
      for (const a of answers) await a.click();
      await page.click('[data-testid="korean-check-submit"]');
      await page.waitForFunction(() => {
        const el = document.querySelector('[data-testid="korean-check-result"]');
        return el && el.getAttribute('data-passed') === 'true';
      }, { timeout: 15000 });
      const passed = await page.evaluate(() => document.querySelector('[data-testid="korean-check-result"]')?.getAttribute('data-passed'));
      await page.waitForTimeout(600);
      const doneAfter = await page.evaluate((id) => document.querySelector(`[data-testid="korean-homework-task-unit-${id}"]`)?.getAttribute('data-done'), unitId);
      const badge = await page.evaluate((id) => {
        const li = document.querySelector(`[data-testid="korean-homework-task-unit-${id}"]`);
        return li ? li.innerText.replace(/\s+/g, ' ') : '';
      }, unitId);
      const ok = passed === 'true' && doneAfter === 'true';
      log('②-3 단원 완료 → 숙제 배지 즉시 완료', ok, `unit=${unitId} passed=${passed} before=${unitDoneBefore} after=${doneAfter} | ${badge.slice(0, 60)}`);
      if (ok) okCount += 1;

      const weekTag = (await page.textContent('[data-testid="korean-week-days"]').catch(() => '')) || '';
      const minTag = (await page.textContent('[data-testid="korean-week-minutes"]').catch(() => '')) || '';
      log('②-2 이번 주 달성 표시 갱신', /[1-9]/.test(weekTag + minTag), `${weekTag} ${minTag}`);
      await page.screenshot({ path: path.join(OUT, '05-hub-homework-done.png') });
    }
    await ctx.close();
  }

  /* ②-4 수료증 분모 · 바코드 넘침 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await ctx.newPage();
    watch(page, 'card-mobile');
    await page.addInitScript(seedScript({ lang: 'ko', withStudy: true }));
    await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-hub-tab-card"]', { timeout: 30000 });
    await page.click('[data-testid="korean-hub-tab-card"]');
    await page.waitForSelector('[data-testid="korean-student-card"]');
    await page.waitForTimeout(800);

    // 학생증 미리보기 발급 (실발급 기준 전이어도 화면 확인)
    if (await page.$('[data-testid="korean-card-preview"]')) {
      await page.click('[data-testid="korean-card-preview"]');
      await page.waitForSelector('[data-testid="korean-card-visual"]', { timeout: 15000 });
    }
    await page.waitForTimeout(500);

    const bar = await page.evaluate(() => {
      const host = document.querySelector('[data-testid="korean-barcode"]');
      if (!host) return null;
      const svg = host.querySelector('svg');
      const box = host.getBoundingClientRect();
      const parent = host.parentElement.getBoundingClientRect();
      return { boxLeft: box.left, boxRight: box.right, parentLeft: parent.left, parentRight: parent.right, svgWidth: svg ? svg.getBoundingClientRect().width : 0, parentWidth: parent.width };
    });
    const fits = bar && bar.boxRight <= bar.parentRight + 1 && bar.boxLeft >= bar.parentLeft - 1;
    log('②-4 바코드가 흰 박스 밖으로 넘치지 않음(390px)', fits, bar ? `barcode=${Math.round(bar.boxLeft)}~${Math.round(bar.boxRight)} svg=${Math.round(bar.svgWidth)} parent=${Math.round(bar.parentLeft)}~${Math.round(bar.parentRight)}` : '바코드 없음');
    if (fits) okCount += 1;

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    log('②-4 가로 스크롤 없음(390px)', overflowX <= 2, `scrollWidth-inner=${overflowX}`);

    const certText = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[data-testid="korean-cert-criteria"] div[data-met]')];
      return el.map((x) => x.innerText.replace(/\s+/g, ' '));
    });
    const unitsRow = certText.find((x) => /모두 예습/.test(x)) || certText.find((x) => /단원/.test(x)) || '';
    const denomOk = /\d+\s*\/\s*\d+단원/.test(unitsRow);
    log('②-4 수료증 분모 숫자 표시', denomOk, unitsRow.slice(0, 80));
    if (denomOk) okCount += 1;

    await page.screenshot({ path: path.join(OUT, '06-student-card-390.png'), fullPage: true });
    await ctx.close();
  }

  /* ②-1 미리보기 진위확인 배너 */
  {
    const ctx = await browser.newContext({ viewport: { width: 480, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'verify-preview');
    const doc = previewDoc();
    await page.addInitScript(`(() => { try {
      localStorage.setItem('koreanclick.lang', 'ko');
      localStorage.setItem('playon_korean_docs_v1', JSON.stringify(${JSON.stringify({ [doc.number]: doc })}));
    } catch (e) {} })();`);
    await page.goto(`${BASE}#/verify/korean/${doc.number}?s=${doc.sig}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-verify"]', { timeout: 30000 });
    await page.waitForTimeout(1200);

    const status = await page.getAttribute('[data-testid="korean-verify"]', 'data-status');
    const banner = await page.$('[data-testid="korean-verify-preview-banner"]');
    const bannerText = banner ? (await banner.innerText()).replace(/\s+/g, ' ') : '';
    const headText = (await page.textContent('[data-testid="korean-verify-status"]').catch(() => '')) || '';
    const green = await page.evaluate(() => !!document.querySelector('.bg-emerald-600'));
    const bannerOnTop = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="korean-verify-preview-banner"]');
      const s = document.querySelector('[data-testid="korean-verify-status"]');
      if (!b || !s) return false;
      const br = b.getBoundingClientRect();
      const sr = s.getBoundingClientRect();
      return br.top < sr.top;
    });
    const ok = status === 'preview' && !!banner && /미리보기/.test(bannerText) && /미리보기/.test(headText) && !green && bannerOnTop;
    log('②-1 미리보기 문서 — 노란 배너 먼저 · 초록 표시 없음', ok, `status=${status} banner="${bannerText.slice(0, 50)}" head="${headText.replace(/\s+/g, ' ').slice(0, 40)}" green=${green}`);
    if (ok) okCount += 1;
    await page.screenshot({ path: path.join(OUT, '07-verify-preview.png'), fullPage: true });
    await ctx.close();
  }

  /* ══════════════════════ ⑤ 코리언클릭 다국어 마무리 ══════════════════════ */
  /* ⑤-1 Beginner Beginner 중복 제거 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'dup-label');
    await page.addInitScript(seedScript({ lang: 'en' }));
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]');
    await page.waitForTimeout(1200);
    const heads = await page.evaluate(() => [...document.querySelectorAll('[data-testid="korean-class-beginner"] h3, [data-testid="korean-class-intermediate"] h3')].map((h) => h.innerText.replace(/\s+/g, ' ').trim()));
    const dupOk = heads.length >= 2 && !heads.some((h) => /(\b(\w+)\b)\s+\1/i.test(h));
    log('⑤-1 Beginner Beginner 중복 없음(EN)', dupOk, heads.join(' / '));
    if (dupOk) okCount += 1;
    await ctx.close();
  }

  /* ⑤-2 VI · ID 문장 다듬기 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'vi-id');
    await page.addInitScript(seedScript({ lang: 'vi' }));
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]');
    await page.waitForTimeout(1200);
    const vi = await page.evaluate(() => document.body.innerText);
    const viOk = /chỉ ra/.test(vi) && !/chỉ chỉ ra/.test(vi) && /lĩnh vực yếu nhất/.test(vi) && !/khu vực yếu nhất/.test(vi) && /vượt qua \[3 câu/.test(vi);
    log('⑤-2 VI 문장(chỉ ra · lĩnh vực yếu nhất · vượt qua)', viOk,
      `chỉ chỉ=${/chỉ chỉ ra/.test(vi)} khu vực=${/khu vực yếu nhất/.test(vi)} vượt=${/vượt qua \[3 câu/.test(vi)}`);
    if (viOk) okCount += 1;

    const idCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const idPage = await idCtx.newPage();
    watch(idPage, 'id');
    await idPage.addInitScript(seedScript({ lang: 'id' }));
    await idPage.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await idPage.waitForSelector('[data-testid="korean-recruit"]', { timeout: 30000 });
    await idPage.waitForTimeout(1500);
    const id = await idPage.evaluate(() => document.body.innerText);
    await idCtx.close();
    const idOk = !/\btenses\b/.test(id) && /kala/.test(id) && /Pembelajaran saya/.test(id) && !/Belajar saya/.test(id);
    log('⑤-2 ID 문장(kala · Pembelajaran saya)', idOk, `tenses=${/\btenses\b/.test(id)} Belajar saya=${/Belajar saya/.test(id)}`);
    if (idOk) okCount += 1;
    await ctx.close();
  }

  /* ⑤-3 신청서의 '점' 단위 · AI 입력창 안내문 — 5개 외국어 */
  for (const [lang, expectScore, expectPh] of [
    ['en', '100 pts', 'Ask anything about this site'],
    ['ja', '100点', '気になることを入力してください'],
    ['vi', '100 điểm', 'Nhập câu hỏi của bạn'],
    ['id', '100 poin', 'Tulis pertanyaan Anda'],
    ['zh', '100分', '请输入您想了解的问题'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, `apply-${lang}`);
    await page.addInitScript(seedScript({ lang, levelScore: 100 }));
    await page.goto(`${BASE}#/a/koreanclick/recruit?apply=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-apply-auto"]', { timeout: 30000 });
    await page.waitForTimeout(1200);
    const auto = (await page.textContent('[data-testid="korean-apply-auto"]')) || '';
    const scoreOk = auto.includes(expectScore);
    log(`⑤-3 신청서 점수 단위 번역(${lang})`, scoreOk, auto.replace(/\s+/g, ' ').slice(0, 70));
    if (scoreOk) okCount += 1;
    const ph = await page.evaluate(() => document.querySelector('[data-ahw="input"]')?.placeholder || '');
    log(`⑤-3 AI 입력창 안내문 번역(${lang})`, ph === expectPh, `placeholder="${ph}"`);
    if (ph === expectPh) okCount += 1;
    const leftHangul = (await visibleHangul(page)).filter((s) => !/한국어/.test(s));
    log(`⑤-3 신청서 한국어 잔존(${lang})`, leftHangul.length === 0, leftHangul.slice(0, 5).join(' | '));
    if (leftHangul.length === 0) okCount += 1;
    if (lang === 'en') await page.screenshot({ path: path.join(OUT, '11-apply-en.png'), fullPage: true });
    await ctx.close();
  }

  /* ⑤-4 한국어 게임 상단 배지 · 학습 허브 게임 버튼 번역 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, 'games-badge');
    await page.addInitScript(seedScript({ lang: 'ko' }));
    await page.goto(`${BASE}#/a/koreanclick/korean-games`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-games-badge"]', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const body = await page.evaluate(() => document.body.innerText);
    const badgeText = await page.textContent('[data-testid="korean-games-badge"]').catch(() => '');
    const badgeOk = /코리언클릭 검증 한국어 문항/.test(badgeText) && !/말문클릭에서 검수한/.test(body);
    log('⑤-4 한국어 게임 배지 문구 정리', badgeOk, badgeOk ? '' : '말문클릭 문구가 남아 있음');
    if (badgeOk) okCount += 1;
    await page.screenshot({ path: path.join(OUT, '12-korean-games-badge.png') });

    const zhCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const zhPage = await zhCtx.newPage();
    watch(zhPage, 'hub-zh');
    await zhPage.addInitScript(seedScript({ lang: 'zh' }));
    await zhPage.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
    await zhPage.waitForSelector('[data-testid="korean-games-link"]', { timeout: 30000 }).catch(() => {});
    await zhPage.waitForTimeout(1500);
    const btn = await zhPage.evaluate(() => [...document.querySelectorAll('a,button')].map((x) => (x.textContent || '').trim()).find((x) => x.includes('用游戏检验')) || '');
    log('⑤-4 학습 허브 게임 버튼 번역(ZH)', /用游戏检验/.test(btn), btn);
    if (/用游戏检验/.test(btn)) okCount += 1;
    await zhCtx.close();
    await ctx.close();
  }

  /* ══════════════════════ ③ 플레이온 영어 가맹점 ══════════════════════ */
  for (const vp of [{ width: 1440, height: 900, tag: 'desktop' }, { width: 390, height: 844, tag: '390' }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.tag === '390' });
    const page = await ctx.newPage();
    watch(page, `playon-${vp.tag}`);
    await page.goto(`${BASE}#/a/${PLAYON_CODE}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('header nav', { timeout: 40000 }).catch(() => {});
    await page.waitForTimeout(2500);

    const notLoaded = await page.evaluate(() => /해당 학원을 찾을 수 없습니다|Site not found|학원 코드를 확인/.test(document.body.innerText));
    if (notLoaded) {
      console.log(`SKIP · ③-1/③-2 학원 사이트 데이터 없음(${vp.tag}) — Firestore 읽기가 막힌 환경(로컬)이라 라이브에서 확인`);
      await ctx.close();
      continue;
    }

    const navTexts = await page.evaluate(() => [...document.querySelectorAll('header nav a')].map((a) => a.textContent.trim()));
    const startHash = await page.evaluate(() => location.hash);
    let navOk = true;
    let detail = [];
    if (vp.tag === 'desktop') {
      for (const label of navTexts) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const link = await page.$(`header nav a:has-text("${label}")`);
        if (!link) continue;
        const beforeY = await page.evaluate(() => window.scrollY);
        await link.click();
        await page.waitForTimeout(700);
        const hash = await page.evaluate(() => location.hash);
        const body = await page.evaluate(() => document.body.innerText);
        const notFound = /Page Not Found|페이지를 찾을 수 없습니다|404/i.test(body);
        const afterY = await page.evaluate(() => window.scrollY);
        const routeKept = hash === startHash;
        if (!routeKept || notFound) navOk = false;
        detail.push(`${label}:${routeKept ? 'route' : 'route✗'}${notFound ? '/404✗' : ''}${afterY !== beforeY ? '/scroll' : ''}`);
      }
      log('③-1 상단 메뉴 404 없음', navOk, detail.join(' '));
      if (navOk) okCount += 1;

      // 푸터 링크도 확인
      let footOk = true;
      const footLabels = await page.evaluate(() => [...document.querySelectorAll('footer a')].map((a) => a.textContent.trim()).filter((x) => ['게임 학습', '랭킹', '상담'].includes(x)));
      for (const label of footLabels) {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        const link = await page.$(`footer a:has-text("${label}")`);
        await link.click();
        await page.waitForTimeout(500);
        const hash = await page.evaluate(() => location.hash);
        const body = await page.evaluate(() => document.body.innerText);
        if (hash !== startHash || /Page Not Found/i.test(body)) footOk = false;
      }
      log('③-1 푸터 메뉴 404 없음', footOk, footLabels.join(','));
      if (footOk) okCount += 1;
    }

    const cards = await page.evaluate(() => document.querySelectorAll('[data-testid^="academy-demo-GAME-"]').length);
    const desc = (await page.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find((x) => /게임으로 배우는 영어/.test(x.textContent));
      const sec = h ? h.closest('section') : null;
      return sec ? sec.innerText.slice(0, 400) : '';
    })) || '';
    const countOk = cards > 0 && desc.includes(`${cards}종`);
    log(`③-2 게임 종 수 = 카드 수(${vp.tag})`, countOk, `cards=${cards} desc=${desc.replace(/\s+/g, ' ').slice(0, 70)}`);
    if (countOk) okCount += 1;

    /* 모바일 — 플로팅 버튼이 하단 설치 바를 가리지 않는지 */
    if (vp.tag === '390') {
      const demo = await rect(page, 'button:has-text("DEMO")');
      const install = await page.evaluate(() => {
        const el = [...document.querySelectorAll('div')].find((d) => /앱$/.test(d.textContent || '') === false && d.className && typeof d.className === 'string' && d.className.includes('fixed inset-x-0 bottom-0'));
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      const bug = await rect(page, 'button[aria-label="버그 신고"]');
      const ai = await rect(page, '.ahw-fab');
      const noOverlap = !overlap(demo, bug) && !overlap(demo, ai);
      const demoClearOfBar = !overlap(demo, install);
      log('①-4/③ 모바일 플로팅 버튼 겹침·설치 바 가림 없음', noOverlap && demoClearOfBar,
        `demo=${demo ? `${Math.round(demo.x)},${Math.round(demo.y)}` : '없음'} install=${install ? `y${Math.round(install.y)}` : '없음'}`);
      if (noOverlap && demoClearOfBar) okCount += 1;
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      log('③ 모바일 가로 스크롤 없음(390px)', overflowX <= 2, `scrollWidth-inner=${overflowX}`);
      await page.screenshot({ path: path.join(OUT, '08-playon-390.png'), fullPage: true });
    } else {
      await page.screenshot({ path: path.join(OUT, '09-playon-desktop.png') });
    }
    await ctx.close();
  }

  /* 모집공고 모바일 390 스크린샷 + 넘침 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await ctx.newPage();
    watch(page, 'recruit-390');
    await page.addInitScript(seedScript({ lang: 'en' }));
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]');
    await page.waitForTimeout(1500);
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    log('① 모집공고 모바일 가로 넘침 없음(390px)', overflowX <= 2, `scrollWidth-inner=${overflowX}`);
    if (overflowX <= 2) okCount += 1;
    const demo = await rect(page, 'button:has-text("DEMO")');
    const bug = await rect(page, 'button[aria-label="버그 신고"]');
    const ai = await rect(page, '.ahw-fab');
    log('①-4 모집공고 모바일 플로팅 겹침 없음', !overlap(demo, bug) && !overlap(demo, ai) && !overlap(bug, ai), `demo=${demo ? `${Math.round(demo.x)},${Math.round(demo.y)}` : '없음'}`);
    await page.screenshot({ path: path.join(OUT, '10-recruit-390.png'), fullPage: true });
    await ctx.close();
  }

  /* 콘솔 에러 */
  log('콘솔·페이지 에러 0건', errors.length === 0, errors.slice(0, 5).join(' | '));
  if (!errors.length) okCount += 1;
} catch (error) {
  log('검증 실행', false, error?.message || String(error));
} finally {
  await browser.close();
  if (server) server.kill();
}

const total = results.length;
const passed = results.filter((r) => r.ok).length;
console.log(`\n결과: ${passed}/${total} PASS${passed === total ? ' ✅' : ' ❌'}`);
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ passed, total, results, errors }, null, 2));
console.log(`스크린샷: ${OUT}`);
if (passed !== total) process.exitCode = 1;
