/**
 * serve-ghpages.mjs — GitHub Pages 동작을 흉내 내는 로컬 정적 서버.
 *
 *  /younggo-academy/ 아래 파일을 그대로 서빙하고,
 *  없는 경로는 dist/404.html(= index.html 복사본)을 404로 돌려준다.
 *  (gh-pages의 SPA fallback과 동일)
 *
 *  사용: node scripts/serve-ghpages.mjs [port] [distDir]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 4180);
const root = path.resolve(process.argv[3] || 'dist');
const BASE = '/younggo-academy';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (!urlPath.startsWith(BASE)) {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<h1>Not found</h1>');
    return;
  }
  let rel = urlPath.slice(BASE.length);
  if (rel === '' || rel === '/') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const filePath = path.join(root, rel);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const fallback = path.join(root, '404.html');
  if (fs.existsSync(fallback)) {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(fallback));
    return;
  }
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<h1>Not found</h1>');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`gh-pages simulation: http://127.0.0.1:${port}${BASE}/`);
});
