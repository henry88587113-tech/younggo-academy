import { chromium } from 'playwright';
import fs from 'node:fs';

const logo = 'data:image/png;base64,' + fs.readFileSync('public/playon-mark.png').toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { margin: 0 }
  * { margin:0; padding:0; box-sizing:border-box; }
  body { width:1200px; height:630px; font-family:'Noto Sans CJK KR','Noto Sans KR',sans-serif;
    background:
      radial-gradient(120% 90% at 78% 10%, rgba(139,92,246,.55) 0%, rgba(30,27,75,0) 55%),
      radial-gradient(90% 80% at 8% 90%, rgba(79,70,229,.55) 0%, rgba(12,10,40,0) 60%),
      linear-gradient(135deg,#1b1140 0%,#241a5c 45%,#3b1e8a 100%);
    color:#fff; padding:52px 60px; position:relative; overflow:hidden; }
  .glow { position:absolute; inset:0; background:radial-gradient(60% 60% at 50% 120%, rgba(168,85,247,.35), transparent 70%); }
  .brand { display:flex; align-items:center; gap:16px; }
  .tile { width:74px; height:74px; border-radius:20px; background:#fff; display:flex; align-items:center; justify-content:center;
    box-shadow:0 18px 40px rgba(0,0,0,.35); }
  .tile img { width:58px; height:58px; }
  .brandName { font-size:34px; font-weight:800; letter-spacing:-.5px; }
  .brandSub { font-size:15px; color:rgba(255,255,255,.72); margin-top:2px; }
  .badge { position:absolute; right:60px; top:56px; border-radius:999px; border:1px solid rgba(255,255,255,.28);
    background:rgba(255,255,255,.10); padding:11px 20px; font-size:16px; font-weight:700; color:rgba(255,255,255,.92); }
  h1 { margin-top:58px; font-size:60px; line-height:1.18; font-weight:800; letter-spacing:-1.6px; }
  h1 em { font-style:normal; color:#c4b5fd; }
  .sub { margin-top:18px; font-size:22px; color:rgba(255,255,255,.82); font-weight:500; }
  .sub b { color:#fff; font-weight:800; }
  .chips { margin-top:34px; display:flex; gap:12px; flex-wrap:wrap; }
  .chip { border-radius:12px; border:1px solid rgba(255,255,255,.22); background:rgba(255,255,255,.10);
    padding:11px 18px; font-size:17px; font-weight:700; color:rgba(255,255,255,.94); }
  .chip.new { background:linear-gradient(135deg,#7c3aed,#c026d3); border-color:transparent; }
  .foot { position:absolute; left:60px; right:60px; bottom:40px; display:flex; justify-content:space-between; align-items:center;
    border-top:1px solid rgba(255,255,255,.18); padding-top:18px; font-size:16px; color:rgba(255,255,255,.7); }
  .live { display:flex; align-items:center; gap:8px; font-weight:700; color:#6ee7b7; }
  .dot { width:10px; height:10px; border-radius:999px; background:#34d399; box-shadow:0 0 12px #34d399; }
</style></head><body>
  <div class="glow"></div>
  <div class="brand">
    <div class="tile"><img src="${logo}" alt=""></div>
    <div><div class="brandName">PLAYON</div><div class="brandSub">학원 관계자용 소개서</div></div>
  </div>
  <div class="badge">영어 학습 · 출결 · 수납 올인원</div>
  <h1>외우기 싫어하는 학생도,<br><em>게임으로 바꾸면 스스로 합니다</em></h1>
  <p class="sub">우리 학원 전용 <b>학습 · 출결 · 수납 플랫폼</b> — 학생은 게임으로, 원장님은 화면 하나로</p>
  <div class="chips">
    <span class="chip">8종 게임 · 900문항</span>
    <span class="chip">결석 → 보강 미션 자동 발급</span>
    <span class="chip">3D AI 아바타 튜터</span>
    <span class="chip new">NEW · 읽기 쉐도잉</span>
    <span class="chip new">NEW · 벌집 알파벳 1:1</span>
  </div>
  <div class="foot">
    <span>henry88587113-tech.github.io/younggo-academy/#/intro</span>
    <span class="live"><span class="dot"></span> Cloud Firestore 실서버 가동 중</span>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.screenshot({ path: 'public/og-playon-intro.png' });
await browser.close();
console.log('og written');
