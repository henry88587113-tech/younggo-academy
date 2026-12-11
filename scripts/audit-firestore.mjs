/**
 * audit-firestore.mjs — 감사용 Firestore REST 도구 (읽기/정리)
 *   node scripts/audit-firestore.mjs token
 *   node scripts/audit-firestore.mjs get <col> <id>
 *   node scripts/audit-firestore.mjs query <col> [field=value ...]   (간단 필터)
 *   node scripts/audit-firestore.mjs del <col> <id[,id...]>
 *   node scripts/audit-firestore.mjs set <col> <id> '<json>'
 *   node scripts/audit-firestore.mjs ids <col> [field=value]
 */
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

function wrap(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(wrap) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrap(x)])) } };
  return { stringValue: String(v) };
}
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

let cachedToken = null;
async function token(force = false) {
  if (cachedToken && !force) return cachedToken;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const json = await res.json();
  if (!json.idToken) throw new Error('anonymous sign-in failed: ' + JSON.stringify(json).slice(0, 200));
  cachedToken = json.idToken;
  return cachedToken;
}

async function listAll(col) {
  const out = [];
  let pageToken = '';
  for (let i = 0; i < 60; i += 1) {
    const url = `${BASE}/${col}?key=${KEY}&pageSize=300${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${col} ${res.status} ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    for (const d of json.documents || []) {
      const id = d.name.split('/').pop();
      const obj = { id, _ct: d.createTime, _ut: d.updateTime };
      for (const [k, v] of Object.entries(d.fields || {})) obj[k] = unwrap(v);
      out.push(obj);
    }
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

async function del(col, id) {
  const t = await token();
  const res = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}?key=${KEY}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${t}` },
  });
  if (!res.ok) {
    const txt = await res.text();
    if (res.status === 401) { await token(true); return del(col, id); }
    throw new Error(`del ${col}/${id} ${res.status} ${txt.slice(0, 160)}`);
  }
  return true;
}

async function set(col, id, obj) {
  const t = await token();
  const fields = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [k, wrap(v)]));
  const res = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}?key=${KEY}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`set ${col}/${id} ${res.status} ${(await res.text()).slice(0, 160)}`);
  return true;
}

const [, , cmd, col, a1, a2] = process.argv;
if (cmd === 'token') {
  const t = await token();
  console.log(t.slice(0, 24) + '...');
} else if (cmd === 'get') {
  const rows = await listAll(col);
  console.log(JSON.stringify(rows.find((r) => r.id === a1) || null, null, 2));
} else if (cmd === 'query') {
  const filters = process.argv.slice(4).map((s) => s.split('='));
  const rows = (await listAll(col)).filter((r) => filters.every(([k, v]) => String(r[k]) === v));
  console.log(JSON.stringify(rows, null, 2));
} else if (cmd === 'ids') {
  const filters = process.argv.slice(4).map((s) => s.split('='));
  const rows = (await listAll(col)).filter((r) => filters.every(([k, v]) => String(r[k]) === v));
  console.log(rows.map((r) => r.id).join('\n'));
} else if (cmd === 'del') {
  const ids = String(a1).split(',').filter(Boolean);
  for (const id of ids) await del(col, id);
  console.log('deleted', ids.length, col);
} else if (cmd === 'set') {
  await set(col, a1, JSON.parse(a2));
  console.log('ok');
} else {
  console.log('usage: token|get|query|ids|del|set');
}
