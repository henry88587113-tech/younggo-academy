/**
 * verify-public-v3.mjs — 3단계 공개 사이트 + 학생 8종 게임 실브라우저 검증.
 *
 *  - /a/ACE-ENG : 8종 게임 카드 · 레벨 뱃지 · 바로 체험 · 학원 랭킹(탭) · 2분 체험 · 앱 설치 · 대항전
 *  - 학생 포털 : 레벨 선택 → 8종 게임 각각 실제 플레이(채점/결과 저장)
 *
 * 실행:
 *   PLAYWRIGHT_BROWSERS_PATH=... node scripts/verify-public-v3.mjs [baseUrl]
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.env.PORT || 4788);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/younggo-academy`;
const OUT = process.env.OUT || '/workspace/reports';
const LOCAL = !process.env.BASE;

let server = null;
if (LOCAL) {
  server = spawn('node', ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], {
    cwd: '/workspace/younggo-academy',
    stdio: 'ignore',
  });
  await new Promise((r) => setTimeout(r, 1500));
}

const browser = await chromium.launch();
const report = { base: BASE, publicSite: {}, student: {}, games: [], consoleErrors: [] };
fs.mkdirSync(OUT, { recursive: true });

async function newPage(role, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (role) {
    await ctx.addInitScript(([r]) => {
      try { localStorage.setItem('younggo_academy_demo_role_v1', r); } catch (e) { /* noop */ }
    }, [role]);
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 300)}`));
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (!/audio|favicon|manifest/.test(u)) errors.push(`[requestfailed] ${u}`);
  });
  return { ctx, page, errors }; 
}

/* ---------------- 1. 공개 사이트 /a/ACE-ENG ---------------- */
{
  const { ctx, page, errors } = await newPage(null);
  await page.goto(`${BASE}/#/a/ACE-ENG`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(3500);
  const text = await page.evaluate(() => document.body.innerText);
  const cards = await page.locator('#games section, #games .rounded-2xl').count().catch(() => 0);
  const levelChips = await page.getByRole('button', { name: /^(전체|초등|중등|고등|수능)$/ }).count().catch(() => 0);
  const tryButtons = await page.getByRole('button', { name: /바로 체험|체험$/ }).count().catch(() => 0);
  const rankingRows = await page.locator('#academy-ranking .border-b').count().catch(() => 0);
  const tournamentHref = await page.locator('a[href*="battlelingo.com/tournament"]').first().getAttribute('href').catch(() => null);
  const appInstall = /학원 앱|앱 설치|홈 화면에 추가/.test(text);

  report.publicSite = {
    url: page.url(),
    hasGameSection: text.includes('게임으로 배우는 영어'),
    has8Games: text.includes('영어 단어 타이핑') && text.includes('듣고 정답 선택') && text.includes('그림 보고 단어 고르기'),
    gameCards: cards,
    levelChips,
    tryButtons,
    hasRanking: text.includes('학원 자체 실시간 TOP 랭킹'),
    rankingRows,
    hasTrial: text.includes('레벨별 무료 체험'),
    appInstall,
    tournamentHref,
    errors,
    textSample: text.slice(0, 400).replace(/\n+/g, ' | '),
  };

  await page.screenshot({ path: `${OUT}/v3-public-main-local.png`, fullPage: true });

  /* 바로 체험 모달 → 3문제 → 결과 */
  try {
    await page.getByRole('button', { name: /바로 체험|초등 체험|중등 체험|고등 체험|수능 체험/ }).first().click();
    await page.waitForTimeout(800);
    const dialog = page.getByRole('dialog');
    const dialogText = await dialog.innerText();
    // 레벨 초등 선택
    await dialog.getByRole('button', { name: /^초등/ }).first().click().catch(() => {});
    await page.waitForTimeout(200);
    await dialog.getByRole('button', { name: /체험 시작/ }).click();
    await page.waitForTimeout(1500);

    // 3문제: 입력형이면 아무 텍스트, 선택형이면 첫 보기 클릭
    for (let i = 0; i < 3; i += 1) {
      const dlg = page.getByRole('dialog');
      const input = dlg.locator('input').first();
      if (await input.count()) {
        await input.fill('apple');
        await input.press('Enter');
      } else {
        const orderCards = dlg.locator('button.rounded-lg.border');
        if (await orderCards.count()) {
          await orderCards.nth(0).click().catch(() => {});
          await orderCards.nth(1).click().catch(() => {});
          await dlg.getByRole('button', { name: '정답 제출' }).click().catch(() => {});
        } else {
          const option = dlg.locator('button.rounded-xl.border-2').first();
          if (await option.count()) await option.click();
        }
      }
      await page.waitForTimeout(700);
      const next = dlg.getByRole('button', { name: /다음 문제|결과 보기/ }).first();
      if (await next.count()) {
        await next.click();
        await page.waitForTimeout(700);
      }
    }
    await page.waitForTimeout(1200);
    const afterText = await page.evaluate(() => document.body.innerText);
    report.publicSite.trial = {
      opened: dialogText.includes('레벨별 무료 체험') || dialogText.includes('레벨 선택'),
      reachedResult: /체험 결과/.test(afterText),
      hasConsult: /상담 신청/.test(afterText),
    };
    await page.screenshot({ path: `${OUT}/v3-public-trial-local.png` });

    // 랭킹 영역으로 스크롤 후 캡처 + 레벨 탭 확인
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await page.locator('#academy-ranking').scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/v3-public-ranking-local.png` });
    const ranking = {};
    for (const tab of ['전체', '초등', '중등', '고등']) {
      const t = page.locator('#academy-ranking').getByRole('button', { name: tab, exact: true }).first();
      if (await t.count()) {
        await t.click();
        await page.waitForTimeout(500);
        ranking[tab] = await page.locator('#academy-ranking .border-b').count();
      }
    }
    report.publicSite.rankingTabs = ranking;

    // 듣기 게임 카드의 '바로 체험' → 음성 재생 버튼 확인
    const listeningCard = page.locator('#games .rounded-2xl', { hasText: '듣고 정답 선택' }).first();
    const listeningTry = listeningCard.getByRole('button', { name: /바로 체험|체험$/ }).first();
    if (await listeningTry.count()) {
      await listeningTry.click();
      await page.waitForTimeout(700);
      const d = page.getByRole('dialog');
      const start = d.getByRole('button', { name: /체험 시작/ });
      if (await start.count()) {
        await start.click();
        await page.waitForTimeout(2500);
        report.publicSite.listeningTrial = {
          playButton: await page.locator('button[aria-label="영어 음성 재생"]').count(),
        };
      }
      await page.keyboard.press('Escape');
    }
  } catch (e) {
    report.publicSite.trial = { error: e.message.slice(0, 300) };
  }

  report.consoleErrors.push(...errors.map((e) => `public: ${e}`));
  await ctx.close();
}

/* ---------------- 2. 학생 포털 8종 게임 ---------------- */
{
  const { ctx, page, errors } = await newPage('student');
  await page.goto(`${BASE}/#/student/games`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  const listText = await page.evaluate(() => document.body.innerText);
  report.student.list = {
    url: page.url(),
    count8: ['영어 단어 타이핑', '단어 스펠링 챌린지', '문법 빈칸 채우기', '문장 어순 배열', '영작 문장 완성', '단어 뜻 객관식', '그림 보고 단어 고르기', '듣고 정답 선택']
      .filter((n) => listText.includes(n)).length,
    hasStartButtons: (listText.match(/게임 시작/g) || []).length,
  };
  await page.screenshot({ path: `${OUT}/v3-student-games-local.png`, fullPage: true });

  const GAMES = ['GAME-001', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005', 'GAME-006', 'GAME-007', 'GAME-009'];
  for (const code of GAMES) {
    const item = { code };
    const before = errors.length;
    try {
      await page.goto(`${BASE}/#/student/games/${code}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      // 레벨 선택 화면
      const levelBtn = page.getByRole('button', { name: /^초등/ }).first();
      await levelBtn.click({ timeout: 5000 });
      await page.waitForTimeout(2200);
      const playing = await page.evaluate(() => document.body.innerText);
      item.levelScreen = true;
      item.started = /문제 \d+ \/ \d+|1 \/ 10|정답 제출|다음 문제/.test(playing);

      // 1문제 풀이 — 알려진 정답 맵으로 실제 정답을 입력해 채점까지 확인
      const KNOWN = {
        '사과': 'apple', '바나나': 'banana', '학교': 'school', '연필': 'pencil',
        '행복한': 'happy', '겨울': 'winter', '의사': 'doctor', '강': 'river',
        '조용한': 'quiet', '친구': 'friend', '가족': 'family', '선생님': 'teacher',
        '도서관': 'library', '물': 'water',
        '비가 와서 우리는 집에 머물렀다': 'We stayed at home because it rained',
        '이 다리는 1990년에 지어졌다': 'This bridge was built in 1990',
      };
      const qText = await page.evaluate(() => {
        const el = document.querySelector('p.text-4xl, p.text-2xl, p.text-xl');
        return el ? el.innerText.trim() : '';
      });
      const input = page.locator('input').first();
      if (await input.count()) {
        const answer = KNOWN[qText] || 'test';
        await input.fill(answer);
        item.typedAnswer = answer;
        await input.press('Enter');
      } else if (code === 'GAME-004') {
        // 단어 카드 순서대로 클릭 후 제출
        const tokenBtns = page.locator('button.rounded-lg.border');
        const n = Math.min(4, await tokenBtns.count());
        for (let i = 0; i < n; i += 1) await tokenBtns.nth(i).click().catch(() => {});
        await page.getByRole('button', { name: '정답 제출' }).click().catch(() => {});
      } else {
        const option = page.locator('button.rounded-xl.border-2').first();
        if (await option.count()) await option.click();
      }
      await page.waitForTimeout(1000);
      const feedback = await page.evaluate(() => document.body.innerText);
      item.feedback = /정답!|오답/.test(feedback);
      item.correct = /정답!/.test(feedback);
      item.explanation = /해설/.test(feedback);
      if (code === 'GAME-009') {
        item.listeningButton = await page.locator('button[aria-label="영어 음성 재생"]').count().catch(() => 0);
      }
      await page.screenshot({ path: `${OUT}/v3-game-${code}-local.png` });
    } catch (e) {
      item.error = e.message.slice(0, 300);
    }
    item.consoleErrors = errors.slice(before);
    report.games.push(item);
  }

  /* GAME-006 한 판 끝까지 → 결과 저장 확인 */
  try {
    await page.goto(`${BASE}/#/student/games/GAME-006`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: /^초등/ }).first().click();
    await page.waitForTimeout(2000);
    for (let i = 0; i < 12; i += 1) {
      const body = await page.evaluate(() => document.body.innerText);
      if (body.includes('게임 종료')) break;
      const option = page.locator('button.rounded-xl.border-2').first();
      if (await option.count()) await option.click().catch(() => {});
      await page.waitForTimeout(450);
      const next = page.getByRole('button', { name: /다음 문제|결과 보기/ }).first();
      if (await next.count()) await next.click().catch(() => {});
      await page.waitForTimeout(450);
    }
    await page.waitForTimeout(800);
    const doneText = await page.evaluate(() => document.body.innerText);
    const stored = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('younggo_academy_demo_db_v'));
      const raw = JSON.parse((key && localStorage.getItem(key)) || '{}');
      return {
        sessions: (raw.GameSession || []).length,
        completed: (raw.GameSession || []).filter((s) => s.session_status === 'COMPLETED').length,
        results: (raw.GameResult || []).length,
        lastLevel: (raw.GameSession || []).slice(-1)[0]?.level_tag,
      };
    });
    report.student.fullPlay = {
      finished: doneText.includes('게임 종료'),
      accuracyShown: /정확도/.test(doneText),
      stored,
    };
    await page.screenshot({ path: `${OUT}/v3-student-result-local.png` });
  } catch (e) {
    report.student.fullPlay = { error: e.message.slice(0, 300) };
  }

  report.consoleErrors.push(...errors.map((e) => `student: ${e}`));
  await ctx.close();
}

await browser.close();
if (server) server.kill('SIGKILL');

fs.writeFileSync(`${OUT}/verify-public-v3.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
