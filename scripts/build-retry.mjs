#!/usr/bin/env node
/**
 * build-retry.mjs — `npm run build` 대체 (빌드가 메모리 때문에 간헐적으로 죽는 환경 대응)
 *
 * 왜 필요한가 (2026-12-17)
 *  · 이 작업 환경의 rollup(wasm) 은 큰 청크를 파싱할 때
 *    "WebAssembly.Memory.grow(): Unable to grow instance memory" 로 가끔 죽는다.
 *  · 코드 문제가 아니라 그 순간의 메모리 사정이라, 같은 빌드가 다음 시도에서는 성공한다.
 *    (실제로 이번 배포에서도 1~2회 실패 후 성공)
 *  · 그래서 빌드만 최대 BUILD_ATTEMPTS 회 다시 시도하고, 성공하면 나머지 후처리를 한다.
 *  · 진짜 코드 오류(타입·문법)는 몇 번을 돌려도 실패하므로 그대로 드러난다.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const attempts = Math.max(1, Number(process.env.BUILD_ATTEMPTS || 6));
const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
// 이 작업 환경은 data(kbytes)=2GB 제한이라 3072 를 주면 오히려 OOM 으로 죽는다(2026-12-18) → 1536 로 낮춘다
const memory = process.env.BUILD_HEAP_MB ? `--max-old-space-size=${process.env.BUILD_HEAP_MB}` : '--max-old-space-size=1536';

let ok = false;
for (let i = 1; i <= attempts; i += 1) {
  console.log(`\n▶ vite build (시도 ${i}/${attempts})`);
  const res = spawnSync(process.execPath, [viteBin, 'build'], {
    stdio: 'inherit',
    env: { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, memory].filter(Boolean).join(' ') },
  });
  if (res.status === 0) { ok = true; break; }
  console.log(`  ↳ 시도 ${i} 실패 (exit ${res.status}) — 잠시 뒤 다시 시도합니다.`);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2500);
}

if (!ok) {
  console.error('\n✗ vite build 가 여러 번 실패했습니다 — 코드 오류인지 확인해 주세요.');
  process.exit(1);
}

// GitHub Pages SPA fallback + Jekyll 비활성
copyFileSync(path.join('dist', 'index.html'), path.join('dist', '404.html'));
writeFileSync(path.join('dist', '.nojekyll'), '');
if (!existsSync(path.join('dist', 'index.html'))) {
  console.error('✗ dist/index.html 이 없습니다.');
  process.exit(1);
}
console.log('\n✅ build 완료 (dist/index.html · dist/404.html · dist/.nojekyll)');
