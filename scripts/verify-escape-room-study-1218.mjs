/**
 * verify-escape-room-study-1218.mjs — 플레이온 대회(1:1 실시간 대결방) 방탈출 검증 (라이브)
 *
 *  1) 대결방에서 오답이면 정답·해설을 표시하지 않고 "틀렸어요!"만 안내
 *  2) 1.5초 뒤 창이 닫히고, 다시 문을 열면 같은 문제가 아니라 다른 새 문제가 나온다
 *  3) 대결 중 틀린 문제도 오답노트(localStorage)에 저장된다(끝난 뒤 마이페이지에서 공부)
 *  4) 방 정리(둘 다 나가기 + 방 문서 삭제 확인)
 *  5) 콘솔 에러 0건
 *
 * 실행: node scripts/verify-escape-room-study-1218.mjs   (BASE=live 또는 기본 라이브)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const requireFromTools = createRequire('/workspace/tools/node_modules/');
const { chromium } = requireFromTools('playwright');

const OUT = process.env.OUT || '/workspace/younggo-academy/captures-escape-room-study-1218';
fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE_URL || 'https://henry88587113-tech.github.io/younggo-academy/').replace(/\/?$/, '/');
const BUST = `?v=${Date.now()}`;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ' · ' + String(detail).slice(0, 300) : ''}`);
};

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: process.env.CHROME || '/workspace/tools/pw-chromium/chrome-linux/chrome',
});
const errors = [];
const httpFails = [];
const txNoise = []; // Firestore 트랜잭션 충돌(동시 쓰기) → SDK 자동 재시도, 네트워크 로그만 남는 알려진 소음
function watch(page, tag) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = (m.location && m.location().url) || '';
    const text = m.text().slice(0, 220);
    if (/accounts:signUp/.test(loc) || /accounts:signUp/.test(text)) return;
    if (/Failed to load resource: the server responded with a status of 400/.test(text) && /firestore\.googleapis\.com\/v1\/projects\/.*\/documents:commit/.test(loc)) {
      txNoise.push(`${tag}: ${text} @${loc.slice(-40)}`);
      return;
    }
    errors.push(`${tag}: ${text}${loc ? ` @${loc.slice(0, 100)}` : ''}`);
  });
  page.on('pageerror', (e) => errors.push(`${tag}:pageerror: ${e.message.slice(0, 220)}`));
  page.on('response', async (r) => {
    if (r.status() < 400) return;
    let body = '';
    try { body = (await r.text()).slice(0, 260); } catch (e) { /* noop */ }
    httpFails.push(`${tag}:${r.status()}:${r.url().slice(0, 110)} :: ${body}`);
  });
}

const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const host = await hostCtx.newPage();
watch(host, 'host');
const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const guest = await guestCtx.newPage();
watch(guest, 'guest');

const stateOf = (p) => p.evaluate(() => (window.playonEscape ? window.playonEscape.state() : null));
const levelOf = (p) => p.evaluate(() => {
  const l = window.playonEscape.level();
  return { cols: l.cols, rows: l.rows, start: l.start, exit: l.exit, doors: l.doors, cells: l.cells.map((c) => ({ n: c.n, e: c.e, s: c.s, w: c.w })) };
});
const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
function bfs(level, from, to) {
  const key = (x, y) => y * level.cols + x;
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const q = [from];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const d of ['n', 'e', 's', 'w']) {
      const [dx, dy] = DIRS[d];
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= level.cols || ny >= level.rows) continue;
      if (level.cells[key(cur.x, cur.y)][d]) continue;
      const nk = key(nx, ny);
      if (seen.has(nk)) continue;
      seen.add(nk);
      prev.set(nk, { from: cur, dir: d });
      q.push({ x: nx, y: ny });
    }
  }
  if (!seen.has(key(to.x, to.y))) return null;
  const out = [];
  let cur = { x: to.x, y: to.y };
  let guard = 0;
  while (!(cur.x === from.x && cur.y === from.y) && guard < 5000) {
    guard += 1;
    const step = prev.get(key(cur.x, cur.y));
    if (!step) return null;
    out.push(step.dir);
    cur = step.from;
  }
  return out.reverse();
}

let roomCode = '';
try {
  /* ── 1) 방장: 1:1 대결방 만들기 ── */
  await host.goto(`${BASE}${BUST}#/escape`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await host.evaluate(() => {
    try {
      ['playon_escape_solo_v1', 'playon_wrong_notebook_v1', 'playon_fsrs_cards_v1', 'playon_escape_best_v1'].forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* noop */ }
  });
  await host.getByTestId('escape-game').waitFor({ timeout: 60000 });
  await host.getByTestId('escape-mode-duel').click();
  await host.getByTestId('escape-create-room').click();
  await host.getByTestId('escape-lobby').waitFor({ timeout: 30000 });
  roomCode = (await host.getByTestId('escape-room-code').innerText()).trim();
  check('방장: 1:1 대결방 생성', roomCode.length === 6, `code=${roomCode}`);

  /* ── 2) 참가자: 링크로 입장 ── */
  await guest.goto(`${BASE}${BUST}#/escape?room=${roomCode}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await guest.getByTestId('escape-lobby').waitFor({ timeout: 40000 });
  await host.waitForFunction(() => /2\s*\/\s*2/.test(document.querySelector('[data-testid="escape-lobby-count"]')?.textContent || ''), null, { timeout: 30000 });
  check('참가자 입장 → 대기실 2/2', true, (await host.getByTestId('escape-lobby-count').innerText()).trim());

  /* ── 3) 시작 → 카운트다운 뒤 미로 ── */
  await host.getByTestId('escape-lobby-start').click();
  await host.getByTestId('escape-play').waitFor({ timeout: 30000 });
  await guest.getByTestId('escape-play').waitFor({ timeout: 30000 });
  await guest.waitForFunction(() => window.playonEscape && window.playonEscape.state().countdownLeft <= 0, null, { timeout: 20000 });
  await guest.waitForTimeout(400);

  const lv = await levelOf(guest);
  let st = await stateOf(guest);
  check('대결방 미로 진입(참가자)', st.screen === 'play' && st.roomCode === roomCode, `room=${st.roomCode} pos=${JSON.stringify(st.pos)}`);

  // 첫 문(같은 미로 시드)으로 이동 — 보스가 아니면 그 문 사용
  const door = lv.doors[0];
  const route = bfs(lv, st.pos, door);
  for (const d of route.slice(0, -1)) {
    await guest.evaluate((dir) => window.playonEscape.move(dir, true), d);
    await guest.waitForTimeout(80);
  }
  await guest.evaluate((dir) => window.playonEscape.move(dir, true), route[route.length - 1]);
  await guest.getByTestId('escape-quiz').waitFor({ timeout: 10000 });
  await guest.waitForTimeout(250);
  st = await stateOf(guest);
  const first = { prompt: st.quiz?.prompt, answer: String(st.quiz?.answer ?? ''), id: st.quiz?.id, type: st.quiz?.type, options: st.quiz?.options };
  check('문 앞에서 문제 열림', !!st.quiz, `type=${first.type} prompt=${String(first.prompt).slice(0, 30)}`);

  /* ── 4) 대결방 오답 — 정답 미노출 + "틀렸어요!" + 1.5초 뒤 닫힘 ── */
  let wrongAns = '';
  if (first.type === 'choice') {
    const opts = (first.options || []).map(String);
    wrongAns = opts.find((o) => o !== first.answer) || '';
    const btns = guest.locator('[data-testid="escape-quiz"] button');
    const n = await btns.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await btns.nth(i).innerText().catch(() => '')).trim();
      if (t.includes(wrongAns)) { await btns.nth(i).click(); break; }
    }
  } else if (first.type === 'order') {
    const chips = guest.locator('[data-testid="escape-quiz-order-chip"]');
    const n = await chips.count();
    for (let i = 0; i < n; i += 1) { await chips.nth(n - 1 - i).click(); await guest.waitForTimeout(25); }
    await guest.locator('[data-testid="escape-quiz-submit"]').click();
    wrongAns = '(뒤집은 어순)';
  } else {
    await guest.locator('[data-testid="escape-quiz-typing-input"]').fill('wrong-answer-xyz');
    await guest.locator('[data-testid="escape-quiz-submit"]').click();
    wrongAns = 'wrong-answer-xyz';
  }
  const tWrong = Date.now();
  await guest.waitForTimeout(200);

  const feedback = (await guest.getByTestId('escape-quiz-feedback').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const fbHtml = await guest.getByTestId('escape-quiz-feedback').innerHTML().catch(() => '');
  const answerShown = await guest.locator('[data-testid="escape-quiz-answer"]').count();
  const explShown = await guest.locator('[data-testid="escape-quiz-explanation"]').count();
  const optGreen = await guest.evaluate(() => [...document.querySelectorAll('[data-testid="escape-quiz"] button')]
    .filter((b) => /emerald/.test(b.className || '')).map((b) => b.innerText.trim()));
  check('대결 오답: "틀렸어요!"만 안내', /틀렸어요!/.test(feedback), feedback.slice(0, 120));
  check('대결 오답: 정답·해설 미노출(정답 표시 없음)', answerShown === 0 && explShown === 0 && !feedback.includes(first.answer) && optGreen.length === 0
    && !fbHtml.includes(first.answer), `answerEl=${answerShown} explEl=${explShown} greenOpts=${optGreen.length}`);
  // 보기 버튼에 정답 체크 아이콘(✓)이 하나도 붙지 않는다
  const checkIcons = await guest.evaluate(() => [...document.querySelectorAll('[data-testid="escape-quiz"] button')].filter((b) => b.querySelector('svg.lucide-check')).length);
  check('대결 오답: 정답 보기에 체크 표시 없음', checkIcons === 0, `checkIcons=${checkIcons}`);
  await guest.screenshot({ path: path.join(OUT, '01-room-wrong-hidden.png') });

  // 1.5초 뒤 창이 닫힌다(1.2~2.3초)
  let closedAt = null;
  for (let i = 0; i < 60; i += 1) {
    const q = await stateOf(guest);
    if (!q?.quiz) { closedAt = Date.now(); break; }
    await guest.waitForTimeout(50);
  }
  const closeMs = closedAt ? closedAt - tWrong : null;
  check('대결 오답: 약 1.5초 뒤 문제 창 닫힘', closeMs != null && closeMs >= 1150 && closeMs <= 2400, `${closeMs}ms`);

  // 다시 문을 열면 다른 새 문제
  st = await stateOf(guest);
  const back = bfs(lv, st.pos, door);
  if (back && back.length) await guest.evaluate((dir) => window.playonEscape.move(dir, true), back[0]);
  await guest.getByTestId('escape-quiz').waitFor({ timeout: 8000 });
  await guest.waitForTimeout(300);
  st = await stateOf(guest);
  const second = { prompt: st.quiz?.prompt, id: st.quiz?.id, answer: String(st.quiz?.answer ?? '') };
  check('재도전(다시 문 열기): 같은 문제가 아니라 다른 새 문제', !!st.quiz && (second.prompt !== first.prompt || second.id !== first.id),
    `이전: ${String(first.prompt).slice(0, 24)} / 새: ${String(second.prompt).slice(0, 24)}`);
  await guest.screenshot({ path: path.join(OUT, '02-room-new-question.png') });

  // 새 문제 정답 → 문 열림
  if (st.quiz?.type === 'choice' || !st.quiz?.type) {
    const btns = guest.locator('[data-testid="escape-quiz"] button');
    const n = await btns.count();
    for (let i = 0; i < n; i += 1) {
      const t = (await btns.nth(i).innerText().catch(() => '')).trim();
      if (t.includes(second.answer)) { await btns.nth(i).click(); break; }
    }
  } else if (st.quiz?.type === 'order') {
    const want = String(second.answer || '').split(/\s+/).map((w) => w.replace(/[.?!\"',]/g, ''));
    for (const word of want) {
      const chips = guest.locator('[data-testid="escape-quiz-order-chip"]');
      const n = await chips.count();
      for (let i = 0; i < n; i += 1) {
        const t = (await chips.nth(i).innerText().catch(() => '')).replace(/[.?!\"',]/g, '').trim();
        if (t === word) { await chips.nth(i).click().catch(() => {}); break; }
      }
    }
    await guest.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {});
  } else {
    await guest.locator('[data-testid="escape-quiz-typing-input"]').fill(second.answer);
    await guest.locator('[data-testid="escape-quiz-submit"]').click().catch(() => {});
  }
  await guest.waitForTimeout(1250);
  st = await stateOf(guest);
  check('새 문제 정답 → 문 열림', st.opened.includes(door.id), `opened=${JSON.stringify(st.opened)}`);

  // 대결 중 틀린 문제도 오답노트에 저장
  const nb = await guest.evaluate(() => JSON.parse(localStorage.getItem('playon_wrong_notebook_v1') || '[]'));
  const saved = nb.find((it) => it.gameType === 'ESCAPE' && it.prompt === first.prompt);
  check('대결 오답도 오답노트에 저장(정답·해설 포함)', !!saved && saved.correct === first.answer && saved.userAnswer === wrongAns,
    `items=${nb.length} correct=${saved?.correct}`);

  /* ── 5) 정리 — 둘 다 나가기 (같은 방 문서 트랜잭션이 겹치지 않게 간격을 둔다) ── */
  await guest.getByText('나가기', { exact: true }).first().click().catch(() => {});
  await guest.waitForTimeout(2500);
  await host.getByText('나가기', { exact: true }).first().click().catch(() => {});
  await host.waitForTimeout(2500);
} catch (e) {
  check('대결방 검증 실행', false, String(e?.message || e).slice(0, 200));
}

/* ── 방 문서 정리 확인 — 새 참가자로 같은 코드를 열면 '방을 찾지 못했어요' 안내가 나와야 한다 ── */
try {
  if (roomCode) {
    const chkCtx = await browser.newContext({ viewport: { width: 1000, height: 800 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const chk = await chkCtx.newPage();
    await chk.goto(`${BASE}${BUST}#/escape?room=${roomCode}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await chk.getByTestId('escape-game').waitFor({ timeout: 60000 });
    await chk.waitForTimeout(9000);
    const txt = (await chk.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const gone = /방을 찾지 못했어요/.test(txt) && !(await chk.getByTestId('escape-lobby').count());
    check('테스트 방 정리(둘 다 나가면 방 문서 자동 삭제)', gone, `code=${roomCode}`);
    await chkCtx.close();
  }
} catch (e) {
  check('테스트 방 정리 확인', false, String(e?.message || e).slice(0, 160));
}

if (httpFails.length) console.log('HTTP 4xx/5xx:', httpFails.slice(0, 5).join(' || '));
console.log(`(Firestore 트랜잭션 충돌 자동재시도 네트워크 로그 ${txNoise.length}건 — JS 오류 아님)`);
console.log(`\n== 콘솔 에러: ${errors.length}건 ${errors.slice(0, 3).join(' | ')}`);
check('콘솔 에러 0건', errors.length === 0, errors.slice(0, 3).join(' | '));

const fail = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, roomCode, results, errors: errors.slice(0, 5) }, null, 2));
console.log(`\n== 결과: ${results.length - fail.length}/${results.length} PASS · FAIL: ${fail.map((r) => r.name).join(', ') || '없음'}`);
await browser.close();
process.exit(fail.length ? 1 : 0);
