/**
 * cleanup-korean-qa.mjs — 검증(Lina QA)으로 만든 코리언클릭 임시 기록 정리
 *
 *   BASE=https://henry88587113-tech.github.io/younggo-academy/ node scripts/cleanup-korean-qa.mjs            (미리보기)
 *   BASE=... node scripts/cleanup-korean-qa.mjs --apply                                                        (실제 삭제)
 *
 * 왜 브라우저를 거치나
 *  · Firestore 쓰기는 앱의 익명 로그인 세션으로 들어간다. 이 API 키는 GitHub Pages 주소에서만
 *    허용돼서, 서버에서 직접 익명 로그인하면 403 이 난다.
 *  · 그래서 실제 사이트를 열어 로그인 토큰(Firebase IndexedDB)을 읽고, 그 토큰으로 REST 삭제한다.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'https://henry88587113-tech.github.io/younggo-academy/';
const APPLY = process.argv.includes('--apply');
const NAME = process.env.QA_NAME || 'Lina QA';
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

async function readToken(page) {
  return page.evaluate(async () => {
    const open = (name) => new Promise((resolve, reject) => {
      const req = indexedDB.open(name);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const db = await open('firebaseLocalStorageDb');
    const tx = db.transaction('firebaseLocalStorage', 'readonly');
    const store = tx.objectStore('firebaseLocalStorage');
    const all = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    for (const row of all) {
      const token = row?.value?.stsTokenManager?.accessToken;
      if (token) return { token, uid: row?.value?.uid || '' };
    }
    return { token: '', uid: '' };
  });
}

function unwrap(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unwrap(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(unwrap);
  return null;
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
const { token, uid } = await readToken(page);
console.log(token ? `로그인 토큰 확인 (uid ${uid.slice(0, 8)}…)` : '로그인 토큰을 찾지 못했습니다.');
if (!token) { await browser.close(); process.exit(1); }

let deleted = 0;
for (const col of ['KoreanLearner', 'KoreanStudyLog', 'KoreanDocument', 'KoreanVideo']) {
  const res = await fetch(`${BASE_URL}/${col}?pageSize=300&key=${KEY}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) { console.log(`${col} 조회 실패 ${res.status}`); continue; }
  const json = await res.json();
  for (const doc of json.documents || []) {
    const fields = Object.fromEntries(Object.entries(doc.fields || {}).map(([k, v]) => [k, unwrap(v)]));
    const name = fields.learner_name || fields.name || '';
    if (String(name) !== NAME) continue;
    const id = doc.name.split('/').pop();
    console.log(`${APPLY ? '삭제' : '삭제 예정'} ${col}/${id} (${name})`);
    if (!APPLY) continue;
    const del = await fetch(`${BASE_URL}/${col}/${encodeURIComponent(id)}?key=${KEY}`, {
      method: 'DELETE', headers: { authorization: `Bearer ${token}` },
    });
    if (del.ok) deleted += 1;
    else console.log(`  실패 ${del.status}`);
  }
}
await browser.close();
console.log(APPLY ? `삭제 완료 ${deleted}건` : '미리보기만 했습니다 (--apply 로 실제 삭제)');
