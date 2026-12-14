/**
 * audit-game-ui-typos.mjs — 플레이온 게임 화면 안내문 오타 검사.
 *
 * 실행: node scripts/audit-game-ui-typos.mjs
 *  · 게임 화면·게임 목록·체험 창·방탈출·벌집·읽기 화면의 우리말 문자열을 전수 검사한다.
 *  · 문제 데이터는 scripts/validate-question-bank.mjs 가 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const FILES = [
  'src/components/game/GameRunner.jsx',
  'src/components/game/PictureCard.jsx',
  'src/components/student/PostGameReview.jsx',
  'src/components/student/StudentGamePlay001.jsx',
  'src/components/student/StudentGamePlay004.jsx',
  'src/components/student/StudentGamePlay006.jsx',
  'src/components/student/StudentGamePlay009.jsx',
  'src/pages/student/StudentGames.jsx',
  'src/pages/student/StudentGamePlay.jsx',
  'src/pages/student/StudentEscape.jsx',
  'src/pages/student/StudentHoneycomb.jsx',
  'src/pages/student/StudentReading.jsx',
  'src/pages/public/EscapePage.jsx',
  'src/pages/public/HoneycombPage.jsx',
  'src/pages/public/ReadingPage.jsx',
  'src/components/public/DemoTrialDialog.jsx',
  'src/components/public/home/PublicDemoSection.jsx',
  'src/lib/gameMeta.js',
  'src/lib/demoTrial.js',
];

const PATTERNS = [
  { re: /됬/, label: '됬(→됐)' },
  { re: /되요/, label: '되요(→돼요)' },
  { re: /할께|갈께|올께|줄께/, label: '께(→게)' },
  { re: /몇일/, label: '몇일(→며칠)' },
  { re: /어떻해/, label: '어떻해(→어떻게)' },
  { re: /금새/, label: '금새(→금세)' },
  { re: /오랫만/, label: '오랫만(→오랜만)' },
  { re: /웬지/, label: '웬지(→왠지)' },
  { re: /자신감있는/, label: '자신감있는(→자신감 있는)' },
  { re: /전례없는/, label: '전례없는(→전례 없는)' },
  { re: /지속가능한/, label: '지속가능한(→지속 가능한)' },
  { re: /기반시설/, label: '기반시설(→기반 시설)' },
  { re: /할수있/, label: '할수있(→할 수 있)' },
  { re: /될수있/, label: '될수있(→될 수 있)' },
  { re: /하는것/, label: '하는것(→하는 것)' },
  { re: /있는것/, label: '있는것(→있는 것)' },
  { re: /것같/, label: '것같(→것 같)' },
  { re: /([가-힣]{2,})\s+\1/, label: '같은 말 반복' },
];

const errors = [];
const JAMO = /[\u1100-\u11FF\u3130-\u318F]/;

for (const rel of FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    errors.push(`[${rel}] 파일 없음`);
    continue;
  }
  const src = fs.readFileSync(full, 'utf8');
  const literals = [...src.matchAll(/(["'`])((?:(?!\1).){2,300})\1/g)].map((m) => m[2]);
  literals.forEach((lit, i) => {
    if (!/[가-힣]/.test(lit)) return;
    const where = `${rel}#${i}`;
    if (JAMO.test(lit)) errors.push(`[${where}] 자모 분리: "${lit}"`);
    if (lit !== lit.trim()) errors.push(`[${where}] 앞뒤 공백: "${lit}"`);
    if (/\s{2,}/.test(lit)) errors.push(`[${where}] 연속 공백: "${lit}"`);
    for (const p of PATTERNS) {
      if (p.re.test(lit)) errors.push(`[${where}] ${p.label}: "${lit}"`);
    }
  });
}

console.log('=== 플레이온 게임 화면 안내문 오타 검사 ===');
console.log(`대상 ${FILES.length}개 파일 · 오류 ${errors.length}건`);
[...new Set(errors)].forEach((e) => console.log(e));
process.exit(errors.length ? 1 : 0);
