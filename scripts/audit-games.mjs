/**
 * audit-games.mjs — 학생 게임 전수(6코스 × 8게임) 실제 클릭·입력 검수
 *
 *  · 라이브 사이트에서 학생 역할로 각 코스·게임을 열고, 문제은행의 정답을 알고 있는
 *    상태로 '정답'을 제출해 채점·점수 저장이 맞는지 확인한다.
 *  · 끝나고 Firestore에서 GameSession / GameSessionQuestion / QuestionResult 를 읽어
 *    서버 채점(is_correct)이 문제은행 정답과 일치하는지 교차 검증한다.
 *
 * 사용:
 *   node scripts/audit-games.mjs                 # 전체 48조합
 *   node scripts/audit-games.mjs GAME-001        # 특정 게임만
 *   node scripts/audit-games.mjs "" 중등          # 특정 코스만
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = '/workspace/battlelingo/captures/audit-playon';
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
fs.mkdirSync(OUT, { recursive: true });

const LEVELS = ['초등', '중등', '고등', '수능', '초등 교재용', '수능시험 교재용'];
const GAMES = ['GAME-001', 'GAME-002', 'GAME-003', 'GAME-004', 'GAME-005', 'GAME-006', 'GAME-007', 'GAME-009'];
const ONLY_GAME = process.env.ONLY_GAME || process.argv[2] || '';
const ONLY_LEVEL = process.env.ONLY_LEVEL || process.argv[3] || '';
const TYPES = {
  'GAME-001': 'WORD_TYPING', 'GAME-002': 'SPELLING', 'GAME-003': 'GRAMMAR_FILL', 'GAME-004': 'SENTENCE_ORDER',
  'GAME-005': 'SENTENCE_BUILD', 'GAME-006': 'MULTIPLE_CHOICE', 'GAME-007': 'VISUAL_CHOICE', 'GAME-009': 'LISTENING_CHOICE',
};
const TYPING = ['WORD_TYPING', 'SPELLING', 'SENTENCE_BUILD'];
const UI_LABELS = /^(게임 목록|레벨 변경.*|처음부터|정답 제출|다음 문제|결과 보기|나가기|다시 하기|LIVE DEMO|DEMO|📲 앱 설치|로그아웃|메뉴 열기)$/;

function unwrap(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unwrap(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(unwrap);
  return v;
}
async function listAll(col) {
  const out = [];
  let pageToken = '';
  for (let i = 0; i < 60; i += 1) {
    const res = await fetch(`${FS}/${col}?key=${KEY}&pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`);
    if (!res.ok) throw new Error(col + ' ' + res.status);
    const json = await res.json();
    for (const d of json.documents || []) {
      const id = d.name.split('/').pop();
      const obj = { id, _ct: d.createTime };
      for (const [k, v] of Object.entries(d.fields || {})) obj[k] = unwrap(v);
      out.push(obj);
    }
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();

console.log('문제은행 로딩...');
const questions = (await listAll('Question')).filter((q) => q.status === 'ACTIVE');
const BANK = {};
for (const q of questions) {
  const k = `${q.level_tag}|${q.game_code}`;
  (BANK[k] = BANK[k] || []).push(q);
}
console.log('ACTIVE 문항', questions.length, '조합', Object.keys(BANK).length);

const runStart = new Date().toISOString();
const results = [];
const combos = [];
for (const lv of LEVELS) for (const g of GAMES) {
  if (ONLY_GAME && g !== ONLY_GAME) continue;
  if (ONLY_LEVEL && lv !== ONLY_LEVEL) continue;
  combos.push([lv, g]);
}
console.log('검수 조합', combos.length);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try { localStorage.setItem('younggo_academy_demo_role_v1', 'student'); } catch (e) { /* noop */ }
  try {
    window.__auditSpeaks = [];
    const synth = window.speechSynthesis;
    if (synth && !synth.__auditPatched) {
      const orig = synth.speak.bind(synth);
      synth.speak = (u) => { try { window.__auditSpeaks.push(String(u.text)); } catch (e) {} try { orig(u); } catch (e) {} };
      synth.__auditPatched = true;
    }
  } catch (e) { /* noop */ }
});
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('c:' + m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('p:' + e.message.slice(0, 160)));

function optionsOf(q) {
  return [q.option_1, q.option_2, q.option_3, q.option_4].filter(Boolean).map(norm);
}

function pickEntry(level, game, pageText, buttonTexts) {
  const list = BANK[`${level}|${game}`] || [];
  const type = TYPES[game];
  const page = norm(pageText);
  const btns = buttonTexts.map(norm);
  const optionSetEqual = (q) => {
    const o = optionsOf(q).sort().join('|');
    const visible = btns.filter((b) => optionsOf(q).includes(b)).sort().join('|');
    return o && o === visible;
  };
  if (type === 'LISTENING_CHOICE' || type === 'VISUAL_CHOICE') {
    const bySet = list.filter(optionSetEqual);
    if (bySet.length === 1) return bySet[0];
    if (type === 'VISUAL_CHOICE') {
      const byCard = list.find((q) => q.extra_data?.card && page.includes(norm(q.extra_data.card)));
      if (byCard) return byCard;
    }
    return bySet[0] || null;
  }
  if (type === 'GRAMMAR_FILL') {
    const byParts = list.filter((q) => {
      const parts = String(q.question_text).split('___').map((p) => norm(p)).filter((p) => p.length > 1);
      return parts.length > 0 && parts.every((p) => page.includes(p));
    });
    if (byParts.length === 1) return byParts[0];
    const exactSet = byParts.find(optionSetEqual);
    return exactSet || byParts[0] || null;
  }
  // 텍스트로 문제를 찾는 유형 (타이핑·어순·객관식)
  const byText = list.filter((q) => q.question_text && page.includes(norm(q.question_text)));
  if (byText.length <= 1) return byText[0] || null;
  const exactSet = byText.find(optionSetEqual);
  return exactSet || byText[0];
}

async function clickOption(text) {
  const exact = page.getByRole('button', { name: String(text), exact: true });
  if (await exact.count()) { await exact.first().click(); return true; }
  return false;
}

for (const [level, game] of combos) {
  const type = TYPES[game];
  const rec = { level, game, type, ok: false, answered: 0, correct_ui: 0, wrong_ui: 0, unmatched: 0, duplicated: 0, feedback: '', screenshot: '', error: '' };
  const t0 = Date.now();
  try {
    await page.goto(`${BASE}#/student/games/${game}?level=${encodeURIComponent(level)}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(1000);
    await page.waitForFunction(() => /1\s*\/\s*10/.test(document.body.innerText), { timeout: 45000 });
    const seen = new Set();
    for (let i = 0; i < 10; i += 1) {
      const pageText = await page.locator('body').innerText();
      const buttonTexts = (await page.locator('main button').evaluateAll((els) => els.map((e) => (e.innerText || '').trim()).filter(Boolean)))
        .filter((t) => !UI_LABELS.test(t));
      const entry = pickEntry(level, game, pageText, buttonTexts);
      if (!entry) rec.unmatched += 1;
      else if (seen.has(entry.id)) rec.duplicated += 1;
      else seen.add(entry.id);

      const answer = entry?.answer || '';
      let submitted = null;
      let clicked = true;
      if (TYPING.includes(type)) {
        const input = page.locator('main input[placeholder^="영어"]').first();
        submitted = answer || 'apple';
        await input.fill(submitted);
        await page.keyboard.press('Enter');
      } else if (type === 'SENTENCE_ORDER') {
        const words = (answer ? answer.split(' ') : (entry?.extra_data?.tokens || []));
        submitted = words.join(' ');
        for (const w of words) {
          const btn = page.locator('main button:not([disabled])').filter({ hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first();
          if (!(await btn.count())) { clicked = false; break; }
          await btn.click({ timeout: 4000 }).catch(() => { clicked = false; });
        }
        if (clicked) await page.getByRole('button', { name: /^정답 제출$/ }).click();
      } else {
        submitted = answer || buttonTexts[0] || '';
        clicked = await clickOption(submitted);
        if (!clicked) rec.error = `Q${i + 1} 보기 버튼을 찾지 못함(정답=${submitted})`;
      }
      if (!clicked) break;

      const fbOk = await page.waitForFunction(() => /정답!|오답/.test(document.body.innerText), { timeout: 20000 }).then(() => true).catch(() => false);
      if (!fbOk) { rec.error = `Q${i + 1} 피드백 없음`; break; }
      const fb = await page.locator('body').innerText();
      if (/정답!/.test(fb)) rec.correct_ui += 1; else rec.wrong_ui += 1;
      rec.answered += 1;
      if (i === 0) {
        rec.feedback = fb.replace(/\s+/g, ' ').slice(0, 160);
        await page.screenshot({ path: path.join(OUT, `game-${game}-${level.replace(/\s/g, '')}-q1.png`) });
      }
      await page.getByRole('button', { name: /다음 문제|결과 보기/ }).click();
      await page.waitForTimeout(320);
    }
    const done = await page.waitForFunction(() => /게임 종료|맞힌 문제/.test(document.body.innerText), { timeout: 15000 }).then(() => true).catch(() => false);
    if (done) {
      const txt = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      rec.result = txt.slice(txt.indexOf('게임 종료'), txt.indexOf('게임 종료') + 200);
      await page.waitForTimeout(2600);
    }
    const speaks = await page.evaluate(() => (window.__auditSpeaks || []).length).catch(() => 0);
    rec.speak_calls = speaks;
    rec.ok = rec.answered === 10 && !!done;
    rec.screenshot = `game-${game}-${level.replace(/\s/g, '')}.png`;
    await page.screenshot({ path: path.join(OUT, rec.screenshot) });
  } catch (e) {
    rec.error = String(e.message).split('\n')[0].slice(0, 160);
    await page.screenshot({ path: path.join(OUT, `game-ERR-${game}-${level.replace(/\s/g, '')}.png`) }).catch(() => {});
  }
  rec.ms = Date.now() - t0;
  results.push(rec);
  console.log(`${rec.ok ? 'PASS' : 'FAIL'} ${level} ${game} answered=${rec.answered} 정답UI=${rec.correct_ui} 오답UI=${rec.wrong_ui} 미매칭=${rec.unmatched} 중복=${rec.duplicated} ${rec.error || ''}`);
}

await browser.close();

/* ---- Firestore 교차 검증 ---- */
console.log('\nFirestore 검증...');
const sessions = (await listAll('GameSession')).filter((s) => s._ct >= runStart);
const sids = new Set(sessions.map((s) => s.id));
const assignments = (await listAll('GameSessionQuestion')).filter((a) => sids.has(a.session_id));
const answers = (await listAll('QuestionResult')).filter((a) => sids.has(a.session_id));
const gameResults = (await listAll('GameResult')).filter((a) => sids.has(a.session_id));
const qById = new Map(questions.map((q) => [q.id, q]));

const rows = [];
for (const s of sessions) {
  const mine = assignments.filter((a) => a.session_id === s.id);
  const ans = answers.filter((a) => a.session_id === s.id);
  const gr = gameResults.find((g) => g.session_id === s.id) || null;
  const correctCount = ans.filter((a) => a.is_correct).length;
  const badSnapshot = ans.filter((a) => {
    const q = qById.get(a.question_id);
    if (!q) return true;
    return norm(a.correct_answer_snapshot) !== norm(q.answer);
  }).length;
  const wrongLevel = mine.filter((a) => qById.get(a.question_id)?.level_tag !== s.level_tag).length;
  rows.push({
    session_id: s.id, status: s.session_status, level: s.level_tag, game: s.game_code,
    questions: mine.length, answers: ans.length, correct: correctCount,
    score: gr?.score ?? null, accuracy: gr?.accuracy_percent ?? null, duration: s.duration_seconds ?? null,
    answered_30s: ans.filter((a) => (a.response_time_ms || 0) < 30000).length,
    bad_snapshot: badSnapshot, wrong_level: wrongLevel,
  });
}
fs.writeFileSync(path.join(OUT, 'games-report.json'), JSON.stringify({ runStart, results, sessions: rows }, null, 2));
const completed = rows.filter((s) => s.status === 'COMPLETED');
console.log(JSON.stringify({
  sessions: rows.length, completed: completed.length,
  withScore: completed.filter((s) => s.score !== null).length,
  badSnapshot: rows.reduce((a, s) => a + s.bad_snapshot, 0),
  wrongLevel: rows.reduce((a, s) => a + s.wrong_level, 0),
}, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} 조합 플레이 완료`);
if (failed.length) console.log('실패:', failed.map((f) => `${f.level}/${f.game} ${f.error}`).join(' | '));
console.log('콘솔 오류:', [...new Set(errs)].slice(0, 6).join(' | ') || '없음');
