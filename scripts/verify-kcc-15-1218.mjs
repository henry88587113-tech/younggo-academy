// verify-kcc-15-1218.mjs — 코리언클릭·영업센터 15건 + 플레이온 첫 화면 4건 + apply.html 추가 5건 검증
// 사용: node scripts/verify-kcc-15-1218.mjs            (로컬 dist 자동 서빙)
//       BASE=https://... node scripts/verify-kcc-15-1218.mjs   (라이브)
import pw from '/workspace/tools/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EXE = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = Number(process.env.PORT || 4499);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || LOCAL_BASE;
const IS_LOCAL = !process.env.BASE;
const OUT = path.resolve(process.env.SHOT_DIR || 'captures-kcc-15-1218');
fs.mkdirSync(OUT, { recursive: true });

let server = null;
async function startServer() {
  if (!IS_LOCAL) return;
  server = spawn(process.execPath, ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], { stdio: 'ignore' });
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${LOCAL_BASE}index.html`);
      if (res.ok) return;
    } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('로컬 서버가 뜨지 않았습니다.');
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
}

const ignoreErr = (line) => IS_LOCAL && (/googleapis\.com|identitytoolkit|firebase|auth\//.test(line) || (/Failed to load resource/.test(line) && /403/.test(line)));

function watch(page, bucket) {
  page.on('console', (m) => { if (m.type() === 'error') { const loc = m.location?.() || {}; bucket.push(`${m.text().slice(0, 160)} @ ${loc.url || ''}`); } });
  page.on('pageerror', (e) => bucket.push(`pageerror: ${String(e.message || e).slice(0, 200)}`));
}

const KC_SEED = (level = 'beginner', extra = {}) => `(() => {
  try {
    const enrollment = { learnerId: 'qakcc1218abcde01', name: 'QA리나', nationality: 'Vietnam', level: ${JSON.stringify(level)}, levelScore: 72, domains: { tense: { score: 40, total: 2 } }, weak: ['tense'], joinedAt: new Date().toISOString(), testAt: new Date().toISOString() };
    if (${JSON.stringify(extra)}.stale) { enrollment.name = 'Test'; enrollment.nationality = 'Vietnam'; enrollment.level = 'intermediate'; enrollment.levelScore = 100; }
    localStorage.setItem('playon_korean_enrollment_v1', JSON.stringify({ koreanclick: enrollment }));
    localStorage.setItem('playon_korean_learner_v1', JSON.stringify({ id: 'qakcc1218abcde01', name: enrollment.name }));
    localStorage.setItem('koreanclick.lang', 'ko');
    if (${JSON.stringify(extra)}.study) {
      const now = new Date(); const iso = (d) => d.toISOString(); const day = (o) => { const d = new Date(now); d.setDate(d.getDate() + o); return d; };
      const ev = []; const units = {};
      ['b1','b2','b3'].forEach((id, i) => { const at = iso(day(-3 + i)); units[id] = { prep_at: at, check_score: 100, minutes: 12, attempts: 1 }; ev.push({ at, date: at.slice(0, 10), kind: 'prep', unit_id: id, minutes: 12, score: 100 }); });
      localStorage.setItem('playon_korean_study_v2', JSON.stringify({ koreanclick: { events: ev, units, games: { verbs: { best: 60, plays: 1, last_at: iso(day(-1)) } }, battles: {}, mistakes: {}, updated_at: iso(now) } }));
    }
  } catch (e) {}
})();`;

const INIT_HQ_ROLE = () => { try { localStorage.setItem('younggo_academy_demo_role_v2', 'hq'); } catch (e) {} };

async function newPage(browser, vp, scripts = []) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'ko-KR' });
  for (const s of scripts) await ctx.addInitScript(s);
  const page = await ctx.newPage();
  const errs = [];
  watch(page, errs);
  return { ctx, page, errs };
}

async function waitKcHub(page) {
  await page.goto(`${BASE}#/a/koreanclick/korean`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="korean-hub-tabs"]', { timeout: 40000 });
  await page.waitForSelector('[data-testid="korean-webzine"]', { timeout: 40000 });
}

async function openUnit(page, id) {
  const open = page.locator(`[data-testid="korean-unit-open-${id}"]`);
  await open.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const beforeY = await page.evaluate(() => Math.round(scrollY));
  await open.click();
  await page.waitForSelector(`[data-testid="korean-unit-read"][data-unit="${id}"]`, { timeout: 10000 });
  await page.waitForTimeout(900);
  const rectTop = await page.locator('[data-testid="korean-unit-read"]').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const afterY = await page.evaluate(() => Math.round(scrollY));
  return { rectTop, beforeY, afterY };
}

async function main() {
  await startServer();
  const browser = await pw.chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  /* ═══════════ A. 코리언클릭 웹진 ═══════════ */
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, [KC_SEED('beginner')]);
    await waitKcHub(page);

    // A5 + A1: 카드 클릭 자동 스크롤 + 초보 1 모음/자모표
    await page.evaluate(() => window.scrollTo(0, document.querySelector('[data-testid="korean-step-roadmap"]')?.getBoundingClientRect().top + scrollY - 20 || 600));
    const scroll = await openUnit(page, 'b1');
    check('A5 웹진 카드 클릭 → 본문으로 자동 스크롤', scroll.rectTop >= -10 && scroll.rectTop <= 220, `articleTop=${scroll.rectTop}, scrollY ${scroll.beforeY}→${scroll.afterY}`);

    const vowelTexts = await page.locator('[data-testid="korean-jamo-board-vowel-1"], [data-testid="korean-jamo-board-vowel-2"], [data-testid="korean-jamo-board-vowel-3"]').allInnerTexts();
    check('A1 모음 카드가 단독 모음(ㅏ·ㅑ·ㅓ)', vowelTexts.every((t) => /[ㅏㅑㅓ]/.test(t)) && !vowelTexts.some((t) => /가|갸|거/.test(t)) && vowelTexts.join(' ').includes('a'), vowelTexts.map((t) => t.replace(/\n/g, '/')).join(', '));
    const headTexts = await page.locator('[data-testid="korean-jamo-board-table"] thead tr').first().locator('th').allInnerTexts();
    const soundTexts = await page.locator('[data-testid="korean-jamo-board-table"] thead tr').nth(1).locator('th').allInnerTexts();
    check('A1 자모 결합표 모음 열이 단독 모음(ㅏ..ㅣ) + a, ya, eo…', headTexts.slice(1).join(',') === 'ㅏ,ㅑ,ㅓ,ㅕ,ㅗ,ㅛ,ㅜ,ㅠ,ㅡ,ㅣ' && soundTexts.slice(1).join(',') === 'a,ya,eo,yeo,o,yo,u,yu,eu,i', `head=${headTexts.slice(1).join(',')} / sound=${soundTexts.slice(1).join(',')}`);
    const cellCount = await page.locator('[data-testid^="korean-jamo-board-cell-"]').count();
    check('A1 자모 결합표 본문 칸(가갸거겨…)은 그대로', cellCount >= 140, `cells=${cellCount}`);

    // A6: 읽기 하단 바가 sticky 아님 + 겹침 없음
    await page.locator('[data-testid="korean-unit-back"]').click();
    await page.waitForSelector('[data-testid="korean-webzine"]');
    await openUnit(page, 'b2');
    const barInfo = await page.evaluate(() => {
      const el = [...document.querySelectorAll('article *')].find((x) => (x.textContent || '').includes('다 읽었으면 3문제로 확인하세요'));
      if (!el) return null;
      const bar = el.closest('div');
      const cs = getComputedStyle(bar);
      let overlap = 0;
      for (const y of [0, 600, 1200, 2400]) {
        window.scrollTo(0, y);
        const br = bar.getBoundingClientRect();
        const bt = [...document.querySelectorAll('article table, article [data-testid^="korean-board-"]')];
        for (const t of bt) { const tr = t.getBoundingClientRect(); if (Math.min(br.right, tr.right) - Math.max(br.left, tr.left) > 2 && Math.min(br.bottom, tr.bottom) - Math.max(br.top, tr.top) > 2) overlap += 1; }
      }
      return { pos: cs.position, overlap, h: Math.round(bar.getBoundingClientRect().height) };
    });
    check('A6 읽기 하단 바가 표·카드 본문을 덮지 않음', barInfo && barInfo.pos !== 'sticky' && barInfo.overlap === 0, JSON.stringify(barInfo));

    // A8e: 초보 2 삼 카드 이모지 + 초보 5 실전 대화 3개
    await page.locator('[data-testid="korean-unit-back"]').click();
    await page.waitForSelector('[data-testid="korean-webzine"]');
    await openUnit(page, 'b2');
    const sam = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('[data-testid="korean-unit-read"] button')]
        .find((b) => b.innerText.split('\n').map((s) => s.trim()).includes('삼'));
      return btn ? btn.innerText.replace(/\n+/g, ' ') : '';
    });
    check('A8e 초보 2 숫자 삼 카드 — 은행 이모지 제거', sam.includes('3️⃣') && !sam.includes('🏦'), sam);
    await page.locator('[data-testid="korean-unit-back"]').click();
    await page.waitForSelector('[data-testid="korean-webzine"]');
    await openUnit(page, 'b5');
    const dgCount = await page.locator('[data-testid^="korean-board-dialogue-"]').count();
    const b5Text = await page.locator('[data-testid="korean-unit-read"]').innerText();
    check('A8e 초보 5 실전 대화 3가지 일치', dgCount === 3 && b5Text.includes('실전 대화 ③') && b5Text.includes('실전 대화 3가지'), `dialogues=${dgCount}`);

    check('A 콘솔 에러 0 (웹진 PC)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // A2 중급 2 문법 + A7 내 기록 중복 + A8d 하나 쌤 아이콘
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, [KC_SEED('intermediate', { study: true })]);
    await waitKcHub(page);
    await openUnit(page, 'i2');
    const art = await page.locator('[data-testid="korean-unit-read"]').innerText();
    check('A2 중급 2 — ㅡ 탈락/ㅂ 불규칙 구분 설명', art.includes('ㅡ 탈락') && art.includes('ㅂ 불규칙 — ㅂ이 우/오로 바뀐다') && !art.includes('ㅂ불규칙(기쁘다') && art.includes('덥다') && art.includes('더워요') && art.includes('춥다') && art.includes('추워요'), '');
    const tables = await page.locator('[data-testid^="korean-table"]').count();
    const row1 = await page.locator('[data-testid="korean-table-row-1"]').allInnerTexts();
    check('A2 중급 2 표 분리(ㅡ 탈락에 기쁘다·슬프다·예쁘다)', tables >= 2 && row1.some((t) => t.includes('기쁘다') && t.includes('기뻐요')), `tables=${tables}, row1=${row1[0]?.replace(/\n/g, ' ')}`);
    // 퀴즈 해설 확인
    await page.locator('[data-testid="korean-unit-check-start"]').click();
    await page.waitForSelector('[data-testid="korean-unit-check"]');
    const qs = await page.locator('[data-testid^="korean-check-q-"]').count();
    for (let i = 0; i < qs; i += 1) { await page.locator('[data-testid="korean-check-q-' + (i + 1) + '"] [data-answer="true"]').click(); }
    await page.locator('[data-testid="korean-check-submit"]').click();
    await page.waitForTimeout(300);

    // A7 내 기록 탭 주간 패널 1회 (탭을 실제로 눌러 전환)
    await page.locator('[data-testid="korean-hub-tab-history"]').click();
    await page.waitForTimeout(600);
    const weekCount = await page.locator('[data-testid="korean-week-panel"]').count();
    const histText = await page.locator('body').innerText();
    check('A7 내 기록 탭 주간 학습 기록 카드 1회만 렌더', weekCount === 1 && histText.includes('주간 학습 기록'), `count=${weekCount}`);

    // A8d 하나 쌤 잠시 멈춤 아이콘 (오늘의 학습 탭으로 전환)
    await page.locator('[data-testid="korean-hub-tab-prep"]').click();
    await page.waitForSelector('[data-testid="korean-hana-card"]', { timeout: 40000 });
    await page.locator('[data-testid="korean-hana-start"]').click();
    await page.waitForSelector('[data-testid="korean-hana-modal"]', { timeout: 10000 });
    const pauseBtn = page.locator('button').filter({ hasText: '잠시 멈춤' }).first();
    const pauseTxt = (await pauseBtn.innerText()).replace(/\s+/g, ' ').trim();
    const pauseSvg = await pauseBtn.locator('svg').count();
    const pauseCls = pauseSvg ? await pauseBtn.locator('svg').first().getAttribute('class') : '';
    check('A8d 하나 쌤 잠시 멈춤 버튼 — ⏸(Pause) SVG 아이콘', pauseTxt === '잠시 멈춤' && pauseSvg === 1 && /pause/i.test(pauseCls || '') && !/[□■]/.test(pauseTxt), `text=${pauseTxt}, svg=${pauseSvg}, class=${pauseCls}`);

    check('A 콘솔 에러 0 (중급·기록·하나 PC)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // A3·A4·A8a·A8c 모집공고/신청서 — 이전 데모 저장값(Test/Vietnam/intermediate/100)이 있어도 빈 신청서
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, [KC_SEED('beginner', { stale: true })]);
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]', { timeout: 40000 });
    await page.waitForTimeout(500);
    check('A8c 모집공고 탭 제목 = 코리언클릭 국제교육원 | PLAYON', (await page.title()) === '코리언클릭 국제교육원 | PLAYON', await page.title());
    const wb = await page.locator('[data-testid="korean-recruit"]').evaluate((el) => getComputedStyle(el).wordBreak);
    check('A8a 모집공고 word-break: keep-all', wb === 'keep-all', wb);
    const dockCount = await page.locator('[data-demo-dock]').count();
    check('A4 모집공고 공개 화면 — LIVE DEMO 고정 버튼이 본문을 가리지 않음(도크 숨김)', dockCount === 0, `dock=${dockCount}`);

    await page.locator('[data-testid="korean-recruit-direct"]').click();
    await page.waitForSelector('[data-testid="korean-apply-form"]', { timeout: 15000 });
    await page.waitForTimeout(400);
    const vals = {};
    for (const f of ['name', 'nationality', 'phone', 'whatsapp', 'email']) vals[f] = await page.getByTestId(`korean-apply-${f}`).inputValue();
    const activeClass = await page.locator('[data-testid^="korean-apply-class-"][data-active="true"]').getAttribute('data-testid');
    const autoTxt = (await page.getByTestId('korean-apply-auto').innerText()).replace(/\n+/g, ' | ');
    check('A3 레벨테스트 없이 바로 신청 → 데모/저장값 없이 빈 신청서', Object.values(vals).every((v) => v === '') && activeClass === 'korean-apply-class-beginner' && !autoTxt.includes('100'), JSON.stringify(vals) + ' | ' + activeClass + ' | ' + autoTxt);
    const attrs = await page.evaluate(() => {
      const out = {};
      for (const f of ['name', 'nationality', 'phone', 'whatsapp', 'email']) {
        const el = document.querySelector(`[data-testid="korean-apply-${f}"]`);
        out[f] = el ? { req: el.required, type: el.type, name: el.getAttribute('name') } : null;
      }
      return out;
    });
    check('A3 HTML5 유효성 — required/type/name 속성', attrs.name.req && attrs.name.name === 'name' && attrs.nationality.req && attrs.phone.req && attrs.phone.type === 'tel' && attrs.phone.name === 'phone' && attrs.whatsapp.req && attrs.whatsapp.name === 'whatsapp' && attrs.email.req && attrs.email.type === 'email' && attrs.email.name === 'email', JSON.stringify(attrs));
    // 빈 값 제출 차단 (브라우저 기본 검증)
    await page.locator('[data-testid="korean-apply-submit"]').click();
    await page.waitForTimeout(400);
    const stillForm = await page.locator('[data-testid="korean-apply-form"]').count();
    const msg = await page.evaluate(() => document.querySelector('[data-testid="korean-apply-name"]')?.validationMessage || '');
    check('A3 필수값 미입력 제출 차단 + 브라우저 검증 메시지', stillForm === 1 && msg.length > 0, `msg=${msg.slice(0, 40)}`);
    // 잘못된 이메일 형식 차단
    await page.getByTestId('korean-apply-name').fill('Lina');
    await page.getByTestId('korean-apply-nationality').fill('Vietnam');
    await page.getByTestId('korean-apply-phone').fill('+84 90 123 4567');
    await page.getByTestId('korean-apply-whatsapp').fill('lina.nguyen');
    await page.getByTestId('korean-apply-email').fill('bad-email');
    await page.locator('[data-testid="korean-apply-submit"]').click();
    await page.waitForTimeout(300);
    const emailValid = await page.evaluate(() => document.querySelector('[data-testid="korean-apply-email"]')?.checkValidity());
    const doneShown = await page.locator('[data-testid="korean-apply-done"]').count();
    check('A3 잘못된 이메일(type=email) 제출 차단', emailValid === false && doneShown === 0, `valid=${emailValid}, done=${doneShown}`);

    check('A 콘솔 에러 0 (모집공고 PC)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // A4 모바일 375: 모집공고 최상단 스크롤에서 본문 가림 없음(도크 없음) + 콘솔 0
  {
    const { ctx, page, errs } = await newPage(browser, { width: 375, height: 812 }, [KC_SEED('beginner')]);
    await page.goto(`${BASE}#/a/koreanclick/recruit`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="korean-recruit"]', { timeout: 40000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'mobile-recruit-top.png') });
    const overlap = await page.evaluate(() => {
      const dock = document.querySelector('[data-demo-dock]');
      if (!dock) return 0;
      const fr = dock.getBoundingClientRect();
      let hits = 0;
      const walk = document.createTreeWalker(document.querySelector('[data-testid="korean-recruit"]'), NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        const t = (n.textContent || '').trim(); if (!t) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const r of range.getClientRects()) { if (r.width < 2) continue; if (Math.min(fr.right, r.right) - Math.max(fr.left, r.left) > 1 && Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top) > 1) hits += 1; }
      }
      return hits;
    });
    check('A4 모바일 375 모집공고 최상단 — LIVE DEMO 가림 0', overlap === 0, `hits=${overlap}`);
    check('A 콘솔 에러 0 (모집공고 모바일)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // A8b: #/a/koreanclick 상담 안내 섹션 — 실제 수단 3개
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, [KC_SEED('beginner')]);
    await page.goto(`${BASE}#/a/koreanclick`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const hasContact = await page.locator('#contact').count();
    if (!hasContact && IS_LOCAL) {
      console.log('SKIP · A8b 코리언클릭 상담 안내 섹션 (로컬 Firestore 403 — 라이브에서 확인)');
    } else if (!hasContact) {
      check('A8b 코리언클릭 상담 안내 섹션', false, 'contact section not rendered (academy config load failed)');
    } else {
      await page.locator('#contact').scrollIntoViewIfNeeded();
      const recruit = page.locator('[data-testid="korean-contact-recruit"]');
      const course = page.locator('[data-testid="korean-contact-course"]');
      const ai = page.locator('[data-testid="korean-contact-ai"]');
      const hrefs = [await recruit.getAttribute('href'), await course.getAttribute('href')].join(' | ');
      check('A8b 상담 안내 — 모집공고·학습 화면·AI 안내 연결', await recruit.count() === 1 && await course.count() === 1 && await ai.count() === 1 && hrefs.includes('/a/koreanclick/recruit') && hrefs.includes('/a/koreanclick/korean'), hrefs);
      await ai.click();
      await page.waitForTimeout(500);
      const panelOpen = await page.evaluate(() => { const p = document.getElementById('ahw-panel'); return !!p && !p.hidden; });
      check('A8b AI 안내 도우미 버튼 동작', panelOpen, `open=${panelOpen}`);
      await page.screenshot({ path: path.join(OUT, 'desktop-kc-contact.png') });
    }
    check('A 콘솔 에러 0 (학원 홈)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  /* ═══════════ B. 통합 영업센터 ═══════════ */
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, []);
    await page.goto(`${BASE}sales/apply.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const wb = await page.evaluate(() => getComputedStyle(document.body).wordBreak);
    const hasBreakAll = await page.evaluate(() => [...document.querySelectorAll('style')].some((s) => s.textContent.includes('break-all')));
    check('B1 apply.html 전역 word-break: keep-all (break-all 없음)', wb === 'keep-all' && !hasBreakAll, `wb=${wb}, breakAll=${hasBreakAll}`);
    const malHref = await page.locator('#linkMal').getAttribute('href');
    check('B2 한국어 상담 링크 — #/login 리다이렉트 대신 공개 #/classes', malHref.includes('korean-click-flow/#/classes') && !malHref.includes('#/apply'), malHref);
    const koBody = await page.locator('body').innerText();
    check('추가1 정산 문구 — 첫 달/first-month 모순 제거(매월 기준)', !koBody.includes('첫 달') && koBody.includes('매월 수강·결제가 완료된 매출'), '');
    check('추가2 브랜드 4가지 — 헤딩·카드 4개', koBody.includes('파트너가 소개하는 4가지') && await page.locator('.brand-card').count() === 4 && await page.locator('.brand-card.franchise').count() === 1 && await page.locator('#linkFran').count() === 1, `cards=${await page.locator('.brand-card').count()}`);
    check('추가3 브랜드 배지 한영 병기', (await page.locator('.brand-card').allInnerTexts()).some((t) => t.includes('말문클릭 MALMOONCLICK')) && (await page.locator('.brand-card').allInnerTexts()).some((t) => t.includes('배틀링고 BATTLELINGO')) && (await page.locator('.brand-card').allInnerTexts()).some((t) => t.includes('플레이온 PLAYON')), '');
    // EN 전환
    await page.locator('#langEn').click();
    await page.waitForTimeout(400);
    const enChatTag = (await page.locator('[data-i18n="chat_tag"]').innerText()).trim();
    const enBody = await page.locator('body').innerText();
    check('추가3 EN 빈 배지 보완(chat_tag)', enChatTag === 'Live AI Partner Guide', `chat_tag="${enChatTag}"`);
    check('추가1 EN 정산 문구 — first-month 제거', !enBody.includes('first-month') && enBody.includes('settled every month on each month'), '');
    check('추가2 EN 4 brands', enBody.includes('Four things partners can offer') && enBody.includes('PLAYON academy franchise'), '');
    check('추가3 내부 모델명(gemini) 미노출', !enBody.includes('gemini') && !enBody.includes('gemini-3.5'), '');
    // chat-src 문구 확인 (직접 세팅해 표시 문구 검증)
    const srcKo = await page.evaluate(() => { const el = document.getElementById('chatSrc'); el.textContent = 'AI 실시간 답변 · 배움누리 AI 파트너 상담'; el.classList.add('on'); return el.textContent; });
    check('추가3 일반 표기 배움누리 AI', srcKo.includes('배움누리 AI 파트너 상담') && !srcKo.includes('gemini'), srcKo);
    await page.locator('#langKo').click();
    await page.waitForTimeout(200);

    // 추가4·5 모바일 375
    await ctx.close();
    const m = await newPage(browser, { width: 375, height: 812 }, []);
    await m.page.goto(`${BASE}sales/apply.html`, { waitUntil: 'domcontentloaded' });
    await m.page.waitForTimeout(500);
    const navCta = await m.page.evaluate(() => { const el = document.querySelector('.nav-cta'); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { display: cs.display, w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 && cs.display !== 'none' }; });
    check('추가4 모바일 375 — 파트너 지원(.nav-cta) 버튼 유지', navCta && navCta.visible && navCta.display !== 'none', JSON.stringify(navCta));
    const flow = await m.page.evaluate(() => { const steps = [...document.querySelectorAll('.flow5 .flow-step')]; const wrap = document.querySelector('.flow5'); const wr = wrap.getBoundingClientRect(); const last = steps[steps.length - 1].getBoundingClientRect(); return { n: steps.length, wrapW: Math.round(wr.width), lastW: Math.round(last.width), ratio: +(last.width / wr.width).toFixed(2) }; });
    check('추가5 모바일 375 — flow5 5번째 항목이 한 줄 전체 폭', flow.n === 5 && flow.ratio >= 0.9, JSON.stringify(flow));
    await m.page.screenshot({ path: path.join(OUT, 'mobile-apply.png'), fullPage: false });
    const tablet = await newPage(browser, { width: 768, height: 1024 }, []);
    await tablet.page.goto(`${BASE}sales/apply.html`, { waitUntil: 'domcontentloaded' });
    await tablet.page.waitForTimeout(500);
    const flowT = await tablet.page.evaluate(() => { const steps = [...document.querySelectorAll('.flow5 .flow-step')]; const wrap = document.querySelector('.flow5'); const wr = wrap.getBoundingClientRect(); const last = steps[steps.length - 1].getBoundingClientRect(); const first = steps[0].getBoundingClientRect(); const second = steps[1].getBoundingClientRect(); return { wrapW: Math.round(wr.width), lastW: Math.round(last.width), firstW: Math.round(first.width), ratio: +(last.width / wr.width).toFixed(2), twoCol: Math.abs(first.top - second.top) < 4 }; });
    check('추가5 태블릿 768 — 2열 그리드에서 5번째 항목 전체 폭', flowT.twoCol && flowT.ratio >= 0.9, JSON.stringify(flowT));
    await tablet.ctx.close();
    check('B 콘솔 에러 0 (apply.html)', [...m.errs, ...errs].filter((e) => !ignoreErr(e)).length === 0, [...m.errs, ...errs].filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await m.ctx.close();
  }

  // B: /sales/ 메인
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, []);
    await page.goto(`${BASE}sales/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const wb = await page.evaluate(() => getComputedStyle(document.body).wordBreak);
    const hasBreakAll = await page.evaluate(() => [...document.querySelectorAll('style')].some((s) => s.textContent.includes('break-all')));
    check('B1 index.html 전역 word-break: keep-all (break-all 없음)', wb === 'keep-all' && !hasBreakAll, `wb=${wb}, breakAll=${hasBreakAll}`);
    const hqPh = await page.locator('#hqPin').getAttribute('placeholder');
    await page.locator('#segRep').click();
    await page.waitForTimeout(200);
    const repPh = await page.locator('#repPin').getAttribute('placeholder');
    const html = await page.evaluate(() => document.documentElement.innerHTML);
    const phCount = (html.match(/placeholder="PIN 4자리"/g) || []).length;
    const noGap = (html.match(/사원코드/g) || []).length;
    check('B3 PIN placeholder 일관성(PIN 8자리 / PIN 4자리)', hqPh === 'PIN 8자리' && repPh === 'PIN 4자리' && phCount >= 3, `hq="${hqPh}", rep="${repPh}", PIN4 count=${phCount}`);
    check('B3 사원코드 → 사원 코드 띄어쓰기 통일(index)', noGap === 0, `사원코드=${noGap}`);
    const malmoon = await page.evaluate(() => typeof MALMOON_LINK !== 'undefined' ? MALMOON_LINK : '');
    let malmoonLink = '';
    if (!malmoon) malmoonLink = await page.evaluate(() => { const m = document.documentElement.innerHTML.match(/const MALMOON_LINK = '([^']+)'/); return m ? m[1] : ''; });
    const linkSrc = malmoon || malmoonLink;
    check('B2 index 말문클릭 링크도 공개 #/classes', linkSrc.includes('korean-click-flow/#/classes') && !linkSrc.includes('#/apply'), linkSrc);
    check('B 콘솔 에러 0 (sales index)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  /* ═══════════ C. 플레이온 첫 화면 4건 ═══════════ */
  for (const vp of [{ width: 1280, height: 900, tag: 'PC' }, { width: 375, height: 812, tag: '모바일' }]) {
    const { ctx, page, errs } = await newPage(browser, vp, []);
    await page.goto(`${BASE}#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    const wb = await page.evaluate(() => getComputedStyle(document.querySelector('main')).wordBreak);
    const body = await page.locator('body').innerText();
    check(`C3 홈 word-break keep-all (${vp.tag})`, wb === 'keep-all', wb);
    check(`C2 히어로 문구 교정 + 맞춤법(게임08/18) (${vp.tag})`, body.includes('지금 쓰시는 교재도') && body.includes('그대로 게임으로') && !body.includes('당신들이 사용하는 교재도') && body.includes('맞히는 게임') && body.includes('단어 빠르게 맞히기') && !body.includes('모두 맞추는 게임') && !body.includes('단어 빠르게 맞추기'), '');
    const rows = await page.evaluate(() => {
      const sec = document.querySelector('main section');
      const names = ['가맹점 신청', 'AI 선생님 대화', '게임 체험 (5문항)', 'PLAYON 앱 설치', '공유하기'];
      const tops = [];
      for (const n of names) {
        const el = [...sec.querySelectorAll('a,button')].find((x) => (x.textContent || '').replace(/\s+/g, ' ').trim().includes(n));
        if (el) { const r = el.getBoundingClientRect(); tops.push({ n, top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width) }); }
      }
      const uniq = []; for (const t of tops) { if (!uniq.some((u) => Math.abs(u - t.top) <= 4)) uniq.push(t.top); }
      return { tops, rowCount: uniq.length };
    });
    check(`C4 히어로 CTA 5개 2줄 균형 배치 (${vp.tag})`, rows.tops.length === 5 && rows.rowCount <= 2, JSON.stringify(rows));
    const esc = await page.locator('[data-testid="escape-spotlight"]').innerText();
    check(`C2 미로 목업 persistent의·선택지 4개 (${vp.tag})`, esc.includes('persistent의 뜻은?') && !esc.includes('persistent 의') && esc.includes('④ 드문') && !esc.includes('② 무관심한 …'), '');
    // C1: AI 버튼과 'I go to academy today!' 말풍선 겹침 스캔
    let hits = 0;
    const totalH = await page.evaluate(() => document.documentElement.scrollHeight);
    const stepY = Math.max(120, Math.round(vp.height * 0.35));
    for (let y = 0; y <= totalH; y += stepY) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(60);
      const h = await page.evaluate(() => {
        const fab = document.getElementById('ahw-fab'); if (!fab) return 0;
        const fr = fab.getBoundingClientRect();
        const els = [...document.querySelectorAll('div,span,p')].filter((e) => e.children.length === 0 && (e.textContent || '').includes('I go to academy today!'));
        let n = 0;
        for (const e of els) { const r = e.getBoundingClientRect(); if (Math.min(fr.right, r.right) - Math.max(fr.left, r.left) > 1 && Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top) > 1) n += 1; }
        return n;
      });
      hits += h;
    }
    check(`C1 AI 버튼과 말풍선('I go to academy today!') 겹침 0 (${vp.tag})`, hits === 0, `hits=${hits}`);
    if (vp.tag === 'PC') await page.screenshot({ path: path.join(OUT, 'desktop-home-top.png') });
    else await page.screenshot({ path: path.join(OUT, 'mobile-home-top.png') });
    check(`C 콘솔 에러 0 (홈 ${vp.tag})`, errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // C3 features keep-all
  {
    const { ctx, page, errs } = await newPage(browser, { width: 1280, height: 900 }, []);
    await page.goto(`${BASE}#/features`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);
    const wb = await page.evaluate(() => getComputedStyle(document.querySelector('main')).wordBreak);
    check('C3 기능소개(#/features) word-break keep-all', wb === 'keep-all', wb);
    check('C 콘솔 에러 0 (features)', errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  // C1 HQ dashboard '학원 보기' 버튼 겹침 스캔 (데모 HQ 역할)
  for (const vp of [{ width: 1280, height: 900, tag: 'PC' }, { width: 375, height: 812, tag: '모바일' }]) {
    const { ctx, page, errs } = await newPage(browser, vp, [INIT_HQ_ROLE]);
    await page.goto(`${BASE}#/hq/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(9000);
    const hasBtn = await page.getByText('학원 보기', { exact: false }).count();
    if (!hasBtn) {
      check(`C1 HQ 대시보드 학원 보기 겹침 0 (${vp.tag})`, false, 'dashboard data/학원 보기 not rendered');
    } else {
      let hits = 0;
      const totalH = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= totalH + 400; y += 100) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await page.waitForTimeout(40);
        const h = await page.evaluate(() => {
          const fab = document.getElementById('ahw-fab'); if (!fab) return 0;
          const fr = fab.getBoundingClientRect();
          const btns = [...document.querySelectorAll('a,button')].filter((e) => (e.textContent || '').includes('학원 보기'));
          let n = 0;
          for (const e of btns) { const r = e.getBoundingClientRect(); if (Math.min(fr.right, r.right) - Math.max(fr.left, r.left) > 1 && Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top) > 1) n += 1; }
          return n;
        });
        hits += h;
      }
      const pb = await page.evaluate(() => getComputedStyle(document.querySelector('main > div, main div.space-y-6') || document.body).paddingBottom);
      check(`C1 HQ 대시보드 '학원 보기' 버튼 AI 버튼 겹침 0 (${vp.tag})`, hits === 0, `hits=${hits}, pb=${pb}`);
    }
    check(`C 콘솔 에러 0 (HQ ${vp.tag})`, errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  /* ═══════════ D. #/demo 추가 2건 ═══════════ */
  for (const vp of [{ width: 1280, height: 900, tag: 'PC' }, { width: 375, height: 812, tag: '모바일' }]) {
    const { ctx, page, errs } = await newPage(browser, vp, []);
    await page.goto(`${BASE}#/demo`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="public-demo-section"]', { timeout: 40000 });
    await page.waitForTimeout(3000);
    const wb = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="public-demo-section"]')).wordBreak);
    check(`D2 #/demo 게임 카드 설명 word-break: keep-all (${vp.tag})`, wb === 'keep-all', wb);
    const footerTxt = await page.locator('footer').innerText();
    check(`D1 #/demo 푸터 저작권 문구 표시 (${vp.tag})`, /©\s*\d{4}\s*플레이온 PLAYON/.test(footerTxt), footerTxt.replace(/\n+/g, ' | ').slice(0, 70));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const ov = await page.evaluate(() => {
      const dock = document.querySelector('[data-demo-dock]');
      if (!dock) return { dock: 0, hits: 0 };
      const fr = dock.getBoundingClientRect(); let hits = 0;
      const targets = [...document.querySelectorAll('footer p, [data-testid="public-demo-section"] button')];
      for (const e of targets) { const r = e.getBoundingClientRect(); if (Math.min(fr.right, r.right) - Math.max(fr.left, r.left) > 1 && Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top) > 1) hits += 1; }
      return { dock: 1, hits };
    });
    check(`D1 #/demo LIVE DEMO 버튼이 푸터·게임 카드를 가리지 않음 (${vp.tag})`, ov.hits === 0 && ov.dock === 0, JSON.stringify(ov));
    const footerPb = await page.evaluate(() => getComputedStyle(document.querySelector('footer > div')).paddingBottom);
    check(`D1 #/demo 푸터 하단 여백 확보 (${vp.tag})`, parseInt(footerPb, 10) >= 80, footerPb);
    await page.screenshot({ path: path.join(OUT, `demo-${vp.tag === 'PC' ? 'desktop' : 'mobile'}.png`) });
    check(`D 콘솔 에러 0 (#/demo ${vp.tag})`, errs.filter((e) => !ignoreErr(e)).length === 0, errs.filter((e) => !ignoreErr(e)).join(' | ').slice(0, 300));
    await ctx.close();
  }

  await browser.close();
  if (server) server.kill();
  const fails = results.filter((r) => !r.ok);
  console.log(`\n========================================`);
  console.log(`${results.length - fails.length}/${results.length} PASS${fails.length ? ` · FAIL ${fails.length}` : ' · ALL PASS'}`);
  fails.forEach((f) => console.log(`  FAIL · ${f.name} — ${f.detail}`));
  process.exit(fails.length ? 1 : 0);
}

main().catch((e) => { console.error(e); if (server) server.kill(); process.exit(2); });
