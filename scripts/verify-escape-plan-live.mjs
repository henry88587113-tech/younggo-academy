/**
 * verify-escape-plan-live.mjs — 방탈출 문 종류 배치 라이브 확인 (성헌님 [ #37243 ])
 *  각 코스의 일반 문이 객관식·타이핑·나열 1:1:1 로 번갈아 나오는지 실제 화면(window.playonEscape)에서 읽는다.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const OUT = process.env.SHOT_DIR || 'captures-escape-plan';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const rows = [];
for (const course of ['초등', '중등', '고등', '수능']) {
  // 코스마다 새 컨텍스트 — 앞 판의 저장 상태(이어하기)가 설정 화면을 가리지 않게
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}#/escape`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-testid="escape-setup"]', { timeout: 40000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const pick = await p.waitForSelector(`[data-testid="escape-course-${course}"]`, { timeout: 30000 }).catch(() => null);
  if (!pick) { rows.push({ course, plan: '코스 버튼 없음' }); await p.close(); continue; }
  await pick.click({ force: true }).catch(() => {});
  await p.waitForTimeout(500);
  const startBtn = await p.waitForSelector('[data-testid="escape-solo-start"]', { timeout: 20000 }).catch(() => null);
  if (!startBtn) { rows.push({ course, plan: '시작 버튼 없음' }); await p.close(); continue; }
  await startBtn.click();
  await p.waitForSelector('[data-testid="escape-play"]', { timeout: 30000 }).catch(() => null);
  await p.waitForTimeout(1200);
  const plan = await p.evaluate(() => (window.playonEscape && window.playonEscape.missionPlan ? window.playonEscape.missionPlan() : null));
  rows.push({ course, plan: Array.isArray(plan) ? plan.join(' · ') : 'plan 없음', ok: Array.isArray(plan) });
  if (course === '중등') await p.screenshot({ path: `${OUT}/escape-mid-plan.png` });
  await c.close();
}

console.log(rows.map((r) => `${r.course}: ${r.plan}`).join('\n'));
const bad = rows.filter((r) => {
  if (!r.ok) return true;
  const kinds = r.plan.split(' · ').slice(0, -1);
  const counts = ['choice', 'typing', 'order'].map((k) => kinds.filter((x) => x === k).length);
  if (kinds.length >= 3) return Math.max(...counts) - Math.min(...counts) > 1;
  return false;
});
console.log(bad.length ? `FAIL · 고르지 않은 코스: ${bad.map((b) => b.course).join(',')}` : 'PASS · 모든 코스 일반 문 1:1:1');
console.log(errors.length ? `콘솔 에러: ${errors.slice(0, 2).join(' | ')}` : '콘솔 에러 0건');
fs.writeFileSync(`${OUT}/plan.json`, JSON.stringify({ rows, errors }, null, 2));
await browser.close();
process.exitCode = bad.length ? 1 : 0;
