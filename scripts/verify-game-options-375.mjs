/**
 * verify-game-options-375.mjs — 게임 보기(2×2) 한 줄 표시 검증 (모바일 375px)
 *
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/verify-game-options-375.mjs
 *   node scripts/verify-game-options-375.mjs            (로컬 dist · 학원 사이트는 Firestore 필요)
 *
 * 성헌님 [ #37211 ]: "영어 글씨 작게 해서 한 줄로 해줘 모든 게임에"
 *  · 영단어 중간 절단(knowled/ge · necessar/y · relations/hip) 금지 — word-break: keep-all
 *  · 375px 2×2 보기에서 긴 영단어도 한 줄
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT || 4461);
const LOCAL_BASE = `http://127.0.0.1:${PORT}/younggo-academy/`;
const BASE = process.env.BASE || LOCAL_BASE;
const USE_LOCAL_SERVER = !process.env.BASE;
const OUT = process.env.SHOT_DIR || path.join(process.cwd(), 'captures-game-options-375');
const CODE = process.env.PLAYON_CODE || 'mail-verify-17074';
const GAMES = (process.env.GAMES || 'GAME-011,GAME-012,GAME-010,GAME-018').split(',');

fs.mkdirSync(OUT, { recursive: true });
const results = [];
const log = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` · ${detail}` : ''}`);
};

let server = null;
async function startServer() {
  if (!USE_LOCAL_SERVER) return;
  server = spawn(process.execPath, ['scripts/serve-ghpages.mjs', String(PORT), 'dist'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i += 1) {
    try { const r = await fetch(`${LOCAL_BASE}index.html`); if (r.ok) return; } catch { /* 아직 */ }
    await new Promise((r) => setTimeout(r, 250));
  }
}

const browser = await chromium.launch();
try {
  await startServer();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(`${BASE}#/a/${CODE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const notLoaded = await page.evaluate(() => /해당 학원을 찾을 수 없습니다|학원 코드를 확인/.test(document.body.innerText));
  if (notLoaded) {
    console.log('SKIP · 학원 사이트 데이터 없음(로컬 Firestore 차단) — BASE=라이브로 실행하세요');
  } else {
    await page.waitForSelector('[data-testid^="academy-demo-"]', { timeout: 40000 }).catch(() => {});
    await page.waitForTimeout(800);
    for (const code of GAMES) {
      console.log(`-- ${code} 시작`);
      // 게임마다 새 탭 — 트라이얼 다이얼로그(오버레이)가 다음 클릭을 가로채지 않게
      const gp = code === GAMES[0] ? page : await ctx.newPage();
      if (gp !== page) {
        gp.on('pageerror', (e) => errors.push(e.message));
        await gp.goto(`${BASE}#/a/${CODE}`, { waitUntil: 'domcontentloaded' });
        await gp.waitForSelector(`[data-testid="academy-demo-${code}"]`, { timeout: 40000 }).catch(() => {});
        await gp.waitForTimeout(600);
      }
      const work = gp;
      // 이전 체험 상태가 남아 다이얼로그가 자동으로 열렸으면 닫고 시작
      if (await work.$('[data-testid="demo-trial-dialog"]')) {
        await work.keyboard.press('Escape');
        await work.waitForTimeout(400);
        if (await work.$('[data-testid="demo-trial-dialog"]')) {
          const x = await work.$('[data-testid="demo-trial-dialog"] button');
          if (x) await x.click({ force: true }).catch(() => {});
          await work.waitForTimeout(400);
        }
      }
      const btn = await work.$(`[data-testid="academy-demo-${code}"]`);
      if (!btn) { log(`${code} 체험 버튼`, false, '버튼 없음'); continue; }
      try {
        await btn.scrollIntoViewIfNeeded();
        await btn.click({ timeout: 8000 });
      } catch (e) {
        log(`${code} 체험 버튼 클릭`, false, String(e.message).split('\n')[0]);
        if (gp !== page) await gp.close();
        continue;
      }
      // 체험 다이얼로그는 ① 레벨·② 게임 선택 화면이 먼저 — 카드가 이미 게임을 골라 두므로 바로 시작
      const start = await work.waitForSelector('[data-testid="demo-start"]', { timeout: 20000 }).catch(() => null);
      if (start) await start.click();
      const got = await work.waitForSelector('[data-testid="game-options"]', { timeout: 20000 }).catch(() => null);
      if (!got) { log(`${code} 보기 표시`, false, '보기 그리드가 열리지 않음'); continue; }
      await work.waitForTimeout(500);

      const measure = await work.evaluate(() => {
        const grid = document.querySelector('[data-testid="game-options"]');
        const gridRect = grid.getBoundingClientRect();
        const rows = [...grid.querySelectorAll('.gopt')].map((el) => {
          const text = el.querySelector('.gopt-text');
          const range = document.createRange();
          range.selectNodeContents(text);
          const rects = [...range.getClientRects()].filter((r) => r.height > 0);
          const lines = new Set(rects.map((r) => Math.round(r.top))).size;
          const tr = text.getBoundingClientRect();
          const er = el.getBoundingClientRect();
          return {
            label: (text.textContent || '').trim(),
            lines,
            fontSize: parseFloat(getComputedStyle(el).fontSize),
            textW: Math.round(tr.width),
            textScrollW: Math.round(text.scrollWidth),
            overflowX: Math.round(tr.right - er.right),
            outsideGrid: Math.round(er.right - gridRect.right),
            word: /^[A-Za-z][A-Za-z' -]*$/.test((text.textContent || '').trim()) && !/\s/.test((text.textContent || '').trim()),
          };
        });
        return { rows, cols: getComputedStyle(grid).gridTemplateColumns, gridW: Math.round(gridRect.width) };
      });

      // 한 판 5문항을 끝까지 넘기며 모든 보기를 측정 (knowledge·necessary·relationship 같은 긴 단어 포함)
      const extra = [];
      for (let round = 0; round < 4; round += 1) {
        // 보기 하나를 골라야 [다음 문제]가 열린다
        const anyOpt = await work.$('.gopt');
        if (!anyOpt) break;
        await anyOpt.click({ force: true }).catch(() => {});
        await work.waitForTimeout(500);
        const next = await work.$('[data-testid="game-next"]');
        if (!next) break;
        await next.click().catch(() => {});
        await work.waitForTimeout(500);
        const again = await work.evaluate(() => [...document.querySelectorAll('.gopt-text')].map((text) => {
          const range = document.createRange();
          range.selectNodeContents(text);
          const lines = new Set([...range.getClientRects()].filter((r) => r.height > 0).map((r) => Math.round(r.top))).size;
          const tr = text.getBoundingClientRect();
          const er = text.closest('.gopt').getBoundingClientRect();
          return { label: (text.textContent || '').trim(), lines, overflowX: Math.round(tr.right - er.right), scroll: Math.round(text.scrollWidth), w: Math.round(tr.width) };
        }));
        extra.push(...again.map((r) => ({ ...r, word: /^[A-Za-z][A-Za-z'-]*$/.test(r.label) })));
      }
      const allRows = [...measure.rows, ...extra];
      const words = allRows.filter((r) => r.word);
      const split = words.filter((r) => r.lines > 1);
      const overflow = allRows.filter((r) => (r.textScrollW ?? r.scroll) > Math.ceil(r.textW ?? r.w) + 1 || r.overflowX > 1 || r.outsideGrid > 1);
      const ok = split.length === 0 && overflow.length === 0;
      const longest = words.slice().sort((a, b) => b.label.length - a.label.length)[0];
      // 성헌님이 지적한 단어가 실제로 보기 칸 폭에 한 줄로 들어가는지 직접 재 본다
      const capacity = await work.evaluate(() => {
        const text = document.querySelector('.gopt-text');
        if (!text) return null;
        const avail = text.getBoundingClientRect().width;
        const out = {};
        for (const word of ['knowledge', 'necessary', 'relationship', 'understand']) {
          const probe = document.createElement('span');
          probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;';
          probe.style.font = getComputedStyle(text).font;
          probe.style.fontWeight = getComputedStyle(text).fontWeight;
          probe.textContent = word;
          document.body.appendChild(probe);
          out[word] = Math.round(probe.getBoundingClientRect().width);
          probe.remove();
        }
        return { avail: Math.round(avail), widths: out };
      });
      if (code === GAMES[0] && capacity) {
        const badWords = Object.entries(capacity.widths).filter(([, w]) => w > capacity.avail);
        log('지적 단어 한 줄 용량(knowledge·necessary·relationship)', badWords.length === 0,
          `칸 폭 ${capacity.avail}px · ${Object.entries(capacity.widths).map(([w, px]) => `${w} ${px}px`).join(' · ')}`);
      }
      log(`${code} 보기 한 줄 · 넘침 없음(375px)`, ok,
        `cols=${measure.cols} grid=${measure.gridW}px | ${measure.rows.map((r) => `${r.label.slice(0, 22)}${r.word ? `(${r.lines}줄,${r.fontSize}px)` : ''}`).join(' · ').slice(0, 240)}`
        + (longest ? ` | 가장 긴 단어 ${longest.label}(${longest.lines}줄)` : '')
        + (split.length ? ` | 단어 끊김: ${split.map((s) => s.label).join(',')}` : '')
        + (overflow.length ? ` | 넘침: ${overflow.map((s) => s.label).join(',')}` : ''));
      await work.screenshot({ path: path.join(OUT, `${code}-375.png`) });
      if (gp !== page) await gp.close();
    }

    // 390px도 한 번 (대부분의 폰) — 새 탭
    const p390ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2 });
    const p390 = await p390ctx.newPage();
    await p390.goto(`${BASE}#/a/${CODE}`, { waitUntil: 'domcontentloaded' });
    const btn390 = await p390.waitForSelector(`[data-testid="academy-demo-${GAMES[0]}"]`, { timeout: 40000 }).catch(() => null);
    if (btn390) {
      await btn390.scrollIntoViewIfNeeded();
      await btn390.click();
      const s390 = await p390.waitForSelector('[data-testid="demo-start"]', { timeout: 20000 }).catch(() => null);
      if (s390) await s390.click();
      if (await p390.waitForSelector('[data-testid="game-options"]', { timeout: 20000 }).catch(() => null)) {
        await p390.waitForTimeout(400);
        const bad = await p390.evaluate(() => [...document.querySelectorAll('.gopt-text')].filter((t) => {
          const range = document.createRange();
          range.selectNodeContents(t);
          const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
          const label = (t.textContent || '').trim();
          return /^[A-Za-z]+$/.test(label) && lines > 1;
        }).map((t) => t.textContent.trim()));
        log('390px 긴 영단어 한 줄', bad.length === 0, bad.join(','));
        await p390.screenshot({ path: path.join(OUT, '390-check.png') });
      }
    }
    await p390ctx.close();
  }
  log('콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (error) {
  log('검증 실행', false, error?.message || String(error));
} finally {
  await browser.close();
  if (server) server.kill();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n결과: ${passed}/${results.length} PASS${passed === results.length ? ' ✅' : ' ❌'}`);
fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(results, null, 2));
if (passed !== results.length) process.exitCode = 1;
