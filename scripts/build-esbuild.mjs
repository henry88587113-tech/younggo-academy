/**
 * build-esbuild.mjs — 메모리가 2GB(RLIMIT_DATA)로 막힌 작업 환경에서 vite 빌드가
 * "JavaScript heap out of memory" 로 죽을 때 쓰는 보조 빌드 (배포 산출물만 만든다).
 *
 *  · 2026-12-25: vite 6.4.6 빌드가 이 환경에서 8번 연속 OOM → korean-click-flow 의
 *    scripts/build-esbuild.mjs 와 같은 방식(esbuild ESM splitting + Tailwind CLI)으로 대체.
 *  · vite 고유 문법 2가지만 플러그인으로 흉내낸다:
 *      1) import.meta.glob('/src/server/functions/*\/entry.ts')  (localFunctions.js)
 *      2) pdf.worker.min.mjs?url                                   (pictureStorage.js)
 *  · 처리: dist 정리 → public 복사 → Tailwind(index.css) + game-ui.css → esbuild 번들
 *          → index.html 에 해시된 엔트리·CSS 링크 주입(%BASE_URL% → /younggo-academy/) → 404.html·.nojekyll
 *  · 2026-12-26 (v34): 이미지 등 file 자산이 번들에서 `./asset-XXXX.png` 로 나와
 *    `/younggo-academy/asset-XXXX.png` 를 404 로 요청하던 버그 수리 — esbuild `publicPath` 가
 *    빈 문자열이라 outdir(dist/assets) 접두사가 빠졌다. vite 와 같이 `/younggo-academy/assets/`
 *    절대 경로로 내보낸다(실제 파일 위치 dist/assets/asset-XXXX.png 와 일치).
 */
import { build, transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const assetsDir = path.join(dist, 'assets');
const BASE = '/younggo-academy/';

function rmrf(target) {
  fs.rmSync(target, { recursive: true, force: true });
}
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}

// 1) 정리 + public 복사
rmrf(dist);
fs.mkdirSync(assetsDir, { recursive: true });
const publicDir = path.join(root, 'public');
if (fs.existsSync(publicDir)) copyDir(publicDir, dist);

// 2) Tailwind CSS (src/index.css) — korean-click-flow 와 같은 방식
execFileSync(
  path.join(root, 'node_modules/.bin/tailwindcss'),
  ['-i', 'src/index.css', '-o', 'dist/assets/index.css', '--minify'],
  { cwd: root, stdio: 'inherit', env: { ...process.env } }
);
// 2b) game-ui.css (Tailwind 지시자 없음) — 원문을 그대로 압축해 옮긴다
const gameUi = fs.readFileSync(path.join(root, 'src/game-ui.css'), 'utf8');
const gameUiMin = await transform(gameUi, { loader: 'css', minify: true });
fs.writeFileSync(path.join(assetsDir, 'game-ui.css'), gameUiMin.code);

// 3) esbuild 번들
const globDir = path.join(root, 'src/server/functions');
const globEntries = fs.existsSync(globDir)
  ? fs.readdirSync(globDir).filter((n) => fs.existsSync(path.join(globDir, n, 'entry.ts')))
  : [];

const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/main.jsx'],
  outdir: 'dist/assets',
  bundle: true,
  splitting: true,
  format: 'esm',
  target: ['esnext'],
  minify: true,
  legalComments: 'none',
  sourcemap: false,
  entryNames: 'main-[hash]',
  chunkNames: 'chunk-[hash]',
  assetNames: 'asset-[hash]',
  // 2026-12-26 (v34): 파일 자산은 dist/assets/ 에 놓이므로 번들 URL 도 `/younggo-academy/assets/<name>`
  //   이어야 한다. ''(빈 문자열)로 두면 `./asset-XXXX.png` 가 되어 문서 기준 `/younggo-academy/asset-XXXX.png`
  //   → 404 (로고 이미지 깨짐). vite 의 base 처리와 동일하게 절대 경로 접두사를 붙인다.
  publicPath: `${BASE}assets/`,
  metafile: true,
  logLevel: 'warning',
  loader: {
    '.js': 'jsx',
    '.jsx': 'jsx',
    '.ts': 'ts',
    '.tsx': 'tsx',
    '.json': 'json',
    '.woff2': 'file',
    '.woff': 'file',
    '.png': 'file',
    '.jpg': 'file',
    '.jpeg': 'file',
    '.gif': 'file',
    '.webp': 'file',
    '.svg': 'file',
    '.mp3': 'file',
  },
  define: {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env': JSON.stringify({
      MODE: 'production',
      PROD: true,
      DEV: false,
      BASE_URL: BASE,
    }),
  },
  alias: { '@': path.join(root, 'src') },
  plugins: [
    {
      name: 'vite-compat',
      setup(pluginBuild) {
        // ① import.meta.glob('/src/server/functions/*/entry.ts') → 실제 파일 목록의 lazy import 표
        pluginBuild.onLoad({ filter: /src[\\/]api[\\/]localFunctions\.js$/ }, (args) => {
          let src = fs.readFileSync(args.path, 'utf8');
          const globRe = /import\.meta\.glob\(\s*['"]\/src\/server\/functions\/\*\/entry\.ts['"]\s*\)/;
          if (globRe.test(src)) {
            const obj =
              '{\n' +
              globEntries
                .map((n) => `  ${JSON.stringify(`/src/server/functions/${n}/entry.ts`)}: () => import(${JSON.stringify(`../server/functions/${n}/entry.ts`)}),`)
                .join('\n') +
              '\n}';
            src = src.replace(globRe, obj);
            return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) };
          }
          return { contents: src, loader: 'js', resolveDir: path.dirname(args.path) };
        });
        // ② ?url 쿼리 → 파일 복사 + 상대 경로 문자열
        pluginBuild.onResolve({ filter: /\?url$/ }, (args) => {
          const clean = args.path.replace(/\?url$/, '');
          let resolved = path.resolve(args.resolveDir || root, clean);
          if (!fs.existsSync(resolved)) {
            const fromRoot = path.resolve(root, clean);
            if (fs.existsSync(fromRoot)) resolved = fromRoot;
            else resolved = path.resolve(root, 'node_modules', clean);
          }
          return { path: resolved, namespace: 'vite-url' };
        });
        pluginBuild.onLoad({ filter: /.*/, namespace: 'vite-url' }, (args) => {
          const fileName = path.basename(args.path);
          fs.copyFileSync(args.path, path.join(assetsDir, fileName));
          return { contents: `export default ${JSON.stringify(`${BASE}assets/${fileName}`)};`, loader: 'js' };
        });
        // ③ main.jsx 의 전역 CSS import 는 Tailwind/외부 파일로 대신 링크한다
        pluginBuild.onResolve({ filter: /^@\/(index|game-ui)\.css$/ }, (args) => ({ path: args.path, namespace: 'empty-css' }));
        pluginBuild.onLoad({ filter: /.*/, namespace: 'empty-css' }, () => ({ contents: '', loader: 'js' }));
      },
    },
  ],
});

const entryFiles = fs.readdirSync(assetsDir).filter((f) => f.startsWith('main-') && f.endsWith('.js'));
if (entryFiles.length !== 1) throw new Error(`엔트리 파일을 하나로 특정하지 못했습니다: ${entryFiles.join(', ')}`);
const entryFile = entryFiles[0];

// 4) index.html — %BASE_URL% 치환 + 해시된 CSS/엔트리 주입
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.split('%BASE_URL%').join(BASE);
html = html
  .replace(
    '</head>',
    `    <link rel="stylesheet" href="./assets/index.css" />\n    <link rel="stylesheet" href="./assets/game-ui.css" />\n  </head>`
  )
  .replace(
    /<script type="module" src="\/src\/main\.jsx"><\/script>/,
    `<script type="module" crossorigin src="./assets/${entryFile}"></script>`
  );
if (!html.includes('./assets/index.css') || !html.includes(entryFile)) {
  throw new Error('index.html 주입 실패 — 원본 템플릿 구조를 확인하세요.');
}
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, '404.html'), html);
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

// 5) 산출물 요약
const outFiles = fs.readdirSync(assetsDir);
const total = outFiles.reduce((n, f) => n + fs.statSync(path.join(assetsDir, f)).size, 0);
console.log(`✅ esbuild 빌드 완료 → ${dist} · entry=${entryFile} · assets ${outFiles.length}개 · ${(total / 1048576).toFixed(1)}MB`);
