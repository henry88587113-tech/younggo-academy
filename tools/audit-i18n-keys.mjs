import fs from 'fs';
import path from 'path';

const root = process.cwd();
const src = fs.readFileSync(path.join(root, 'src/lib/koreanStrings.js'), 'utf8');
const keys = new Set();
const re = /^\s*'((?:[^'\\]|\\.)*)':\s*\{/gm;
let m;
while ((m = re.exec(src))) keys.add(m[1].replace(/\\'/g, "'"));
console.log('dict keys', keys.size);

const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|jsx)$/.test(e.name)) files.push(p);
  }
}
walk(path.join(root, 'src'));

const used = new Map();
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const tre = /\bt\(\s*'((?:[^'\\]|\\.)*)'/g;
  let mm;
  while ((mm = tre.exec(text))) {
    const k = mm[1].replace(/\\'/g, "'");
    if (!used.has(k)) used.set(k, []);
    used.get(k).push(path.relative(root, f));
  }
}
const missing = [...used.entries()].filter(([k]) => !keys.has(k) && /[가-힣]/.test(k));
console.log('missing keys:', missing.length);
for (const [k, fs2] of missing.sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(' -', k, '  <=', [...new Set(fs2)].join(','));
}

// 화면에 그대로 박힌 한글 (t() 를 거치지 않는 JSX 텍스트) 후보
console.log('\n--- hardcoded hangul in korean components ---');
for (const f of files) {
  if (!/korean|Korean/.test(f)) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (!/[가-힣]/.test(trimmed)) return;
    if (/^\s*(\/\/|\*|\/\*)/.test(trimmed)) return;
    if (/\bt\(/.test(trimmed)) return;
    if (/(const|let|var|label:|desc:|title:|slot:|reason|=>)\s/.test(trimmed) && !/</.test(trimmed)) return;
    if (/^\s*['"`]/.test(trimmed) && !/</.test(trimmed)) return;
    console.log(`${path.relative(root, f)}:${i + 1}: ${trimmed.slice(0, 150)}`);
  });
}
