/**
 * verify-honeycomb-az.mjs — 벌집 알파벳 기본 A~Z(26칸) + 벌집 단어 맞추기 검증
 *
 *  · #/honeycomb (로그인 없는 체험) 390px 모바일 · 1440px 데스크톱
 *  · 1번 탭 A~Z: 기본 선택, 26칸 표시·겹침 없음, A→Z 완주
 *  · 2번 탭 벌집 단어 맞추기: 정답 스펠링 가림(빈칸), 💡 힌트 1글자, 26칸 판에서 직접 찾아 완성, 다음 단어 연속 플레이
 *  · 소문자 a~z 전환, A~J 10칸 보조 모드 유지
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8099/younggo-academy/';
const OUT = '/workspace/battlelingo/captures';
const PREFIX = process.env.SHOT_PREFIX || 'playon-public-demo';
fs.mkdirSync(OUT, { recursive: true });

const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const results = [];
const log = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + detail : ''}`);
};

const browser = await chromium.launch();

async function checkLayout(page, tag) {
  const boxes = [];
  for (const L of AL) {
    const b = await page.locator(`[data-testid="hc-cell-${L}"]`).boundingBox();
    if (!b) { log(`${tag}: 셀 ${L} 없음`, false); return boxes; }
    boxes.push({ L, ...b });
  }
  const minW = Math.min(...boxes.map((b) => b.width));
  const minH = Math.min(...boxes.map((b) => b.height));
  log(`${tag}: 26칸 모두 표시`, boxes.length === 26);
  log(`${tag}: 가장 작은 칸 ${Math.round(minW)}×${Math.round(minH)}px (터치 36px 이상)`, minW >= 36 && minH >= 36);

  let worst = 0;
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]; const b = boxes[j];
      const ow = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const oh = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (ow > 0 && oh > 0) worst = Math.max(worst, (ow * oh) / Math.min(a.width * a.height, b.width * b.height));
    }
  }
  log(`${tag}: 칸 겹침 최대 ${(worst * 100).toFixed(1)}% (15% 이하)`, worst <= 0.15);

  const board = await page.locator('[data-testid="hc-board"]').boundingBox();
  const outside = boxes.filter((b) => b.x < board.x - 2 || b.y < board.y - 2 || b.x + b.width > board.x + board.width + 2 || b.y + b.height > board.y + board.height + 2);
  log(`${tag}: 판 밖으로 넘친 칸 ${outside.length}개 (0이어야 함)`, outside.length === 0, outside.map((o) => o.L).join(','));
  return boxes;
}

/* ---------- 1) 모바일 — 1번 탭 A~Z ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 200)));

  await page.goto(`${BASE}#/honeycomb`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="honeycomb-game"]', { timeout: 40000 });
  await page.waitForTimeout(800);

  const azChip = await page.locator('[data-testid="hc-lesson-A-Z"]').getAttribute('class');
  log('모바일: 기본 학습 내용 = A~Z 26칸', /bg-slate-900/.test(azChip || ''));
  const typeA = await page.locator('[data-testid="hc-type-alphabet"]').getAttribute('class');
  log('모바일: 기본 1번 탭 = A~Z 알파벳 순서', /border-indigo-500/.test(typeA || ''));
  log('모바일: 2번 탭(벌집 단어 맞추기) 노출', await page.locator('[data-testid="hc-type-word"]').isVisible());
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-setup.png` });

  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForSelector('[data-testid="hc-board"]', { timeout: 15000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-az-board.png` });
  await checkLayout(page, '모바일 A~Z');

  const prog0 = await page.locator('[data-testid="hc-progress"]').innerText();
  log('모바일: 시작 진행 표시 0/26', prog0.trim() === '0/26', prog0.trim());

  for (const L of AL) {
    await page.locator(`[data-testid="hc-cell-${L}"]`).click({ force: true });
    await page.waitForTimeout(70);
  }
  await page.waitForSelector('[data-testid="hc-result"]', { timeout: 15000 });
  const resultText = await page.locator('[data-testid="hc-result"]').innerText();
  log('모바일: A→Z 26칸 완주', /완주/.test(resultText));
  log('모바일: 실수 0', /실수 0/.test(resultText), resultText.split('\n').find((l) => l.includes('실수')) || '');
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-az-result.png` });

  // 모드 바꾸기 → 소문자 모드
  await page.getByRole('button', { name: /모드 바꾸기/ }).first().click();
  await page.waitForTimeout(300);
  await page.locator('input[type="checkbox"]').check();
  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForTimeout(600);
  const nextLabel = (await page.locator('[data-testid="hc-next"]').innerText()).trim();
  const lowerA = (await page.locator('[data-testid="hc-cell-A"]').innerText()).trim();
  log('모바일: 소문자 a~z 전환 유지', nextLabel === 'a' && lowerA === 'a', `다음=${nextLabel} 칸=${lowerA}`);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-lowercase.png` });
  await page.getByRole('button', { name: /그만하기/ }).first().click();
  await page.waitForTimeout(300);

  // A~J 10칸 보조 모드
  await page.locator('[data-testid="hc-lesson-A-J"]').click();
  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForTimeout(600);
  const tenCount = await page.locator('[data-testid^="hc-cell-"]').count();
  log('모바일: A~J 10칸 보조 모드 유지', tenCount === 10, `글자 칸 ${tenCount}개`);
  await page.getByRole('button', { name: /그만하기/ }).first().click();
  await page.waitForTimeout(300);

  /* ----- 2번 탭: 벌집 단어 맞추기 ----- */
  await page.locator('[data-testid="hc-type-word"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-word-setup.png` });
  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForSelector('[data-testid="hc-board"]', { timeout: 15000 });
  await page.waitForTimeout(700);

  const blanks0 = (await page.locator('[data-testid="hc-blanks"]').innerText()).trim();
  log('단어 맞추기: 정답 스펠링 가림(빈칸만 표시)', /^[_\s]+$/.test(blanks0), `"${blanks0}"`);
  const panelText = await page.locator('[data-testid="hc-board"]').locator('xpath=..').innerText();
  const shownKo = /고양이|강아지|달걀|모자|얼음|연|사자|우유|코|해|밴|상자|야크/.test(panelText);
  log('단어 맞추기: 그림·우리말 뜻은 표시', shownKo);
  log('단어 맞추기: 판에 A~Z 26칸', (await page.locator('[data-testid^="hc-cell-"]').count()) === 26);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-word-board.png` });

  // 힌트로 한 글자씩 확인하며 직접 찾아 누른다 (힌트 검증 + 완주 검증)
  let spelled = '';
  for (let i = 0; i < 12; i += 1) {
    const blanks = (await page.locator('[data-testid="hc-blanks"]').innerText()).trim();
    const chars = blanks.split(/\s+/);
    if (chars.every((c) => c !== '_')) break;
    const hiddenIdx = chars.findIndex((c) => c === '_');
    if (hiddenIdx === -1) break;
    // 힌트는 '다음 글자' 한 칸만 연다
    const before = chars.filter((c) => c !== '_').length;
    await page.locator('[data-testid="hc-hint"]').click();
    await page.waitForTimeout(150);
    const revealed = (await page.locator('[data-testid="hc-blanks"]').innerText()).trim().split(/\s+/);
    const after = revealed.filter((c) => c !== '_').length;
    if (after !== before + 1) log(`단어 맞추기: 힌트 ${before}→${after}글자`, false, '한 글자만 열려야 함');
    const letter = revealed[hiddenIdx];
    if (!letter || letter === '_') { await page.waitForTimeout(200); continue; }
    spelled += letter;
    await page.locator(`[data-testid="hc-cell-${letter}"]`).first().click({ force: true });
    await page.waitForTimeout(200);
  }
  await page.waitForSelector('[data-testid="hc-result"]', { timeout: 15000 });
  const wordResult = await page.locator('[data-testid="hc-result"]').innerText();
  const wordShown = (await page.locator('[data-testid="hc-result-word"]').innerText()).trim();
  log('단어 맞추기: 직접 찾아 단어 완성', /단어 완성/.test(wordResult), `${wordShown} (내가 고른 순서 ${spelled})`);
  log('단어 맞추기: 내가 찾은 철자 = 정답', spelled === wordShown);
  log('단어 맞추기: 실수 0', /실수 0/.test(wordResult));
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-word-result.png` });

  // 다음 단어 연속 플레이
  await page.locator('[data-testid="hc-next-word"]').click();
  await page.waitForTimeout(800);
  const nextBlanks = (await page.locator('[data-testid="hc-blanks"]').innerText()).trim();
  const progress = (await page.locator('[data-testid="hc-word-progress"]').innerText()).trim();
  log('단어 맞추기: 다음 단어로 연속 플레이', /2번째/.test(progress) && /^[_\s]+$/.test(nextBlanks), progress);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-mobile-word-next.png` });

  log('모바일: 콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

/* ---------- 2) 데스크톱 1440px ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 200)));
  await page.goto(`${BASE}#/honeycomb`, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="honeycomb-game"]', { timeout: 40000 });
  await page.waitForTimeout(700);
  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-desktop-az-board.png` });
  await checkLayout(page, '데스크톱 A~Z');
  await page.getByRole('button', { name: /그만하기/ }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid="hc-type-word"]').click();
  await page.locator('[data-testid="hc-start"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${PREFIX}-honeycomb-desktop-word-board.png` });
  log('데스크톱: 단어 맞추기 판 26칸', (await page.locator('[data-testid^="hc-cell-"]').count()) === 26);
  log('데스크톱: 콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASS ===`);
if (failed.length) failed.forEach((f) => console.log(' -', f.name, f.detail));
console.log(failed.length === 0 ? 'ALL_OK' : 'HAS_FAIL');
