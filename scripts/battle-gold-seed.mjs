// battle-gold-seed.mjs — 검증용 수업 대결방(대기·진행·종료)을 Firestore 에 만들고/지운다.
//
//  · 검증이 끝나면 반드시 `node scripts/battle-gold-seed.mjs delete` 로 지운다.
//  · Firebase REST 는 API 키 제한(웹 referer) 때문에 referer 헤더가 필요하다.
//
// 사용: node scripts/battle-gold-seed.mjs [create|delete]
const PROJECT = 'playon-academy';
const API_KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const COLLECTION = 'ClassBattleRoom';
const REFERER = 'https://henry88587113-tech.github.io/younggo-academy/';

const val = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
};

const QUESTIONS = [
  { id: 'gq1', q: '“Vowel ㅏ”에 해당하는 한국어는?', options: ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ'], answer: 'ㅏ' },
  { id: 'gq2', q: '다음 중 받침이 있는 글자는?', options: ['가', '나', '각', '다'], answer: '각' },
  { id: 'gq3', q: '“안녕하세요”의 뜻으로 알맞은 것은?', options: ['Good morning', 'Hello', 'Thank you', 'Goodbye'], answer: 'Hello' },
  { id: 'gq4', q: '“학교”를 영어로 하면?', options: ['house', 'school', 'office', 'station'], answer: 'school' },
  { id: 'gq5', q: '모음 “ㅗ”의 소리는?', options: ['o', 'a', 'u', 'i'], answer: 'o' },
  { id: 'gq6', q: '“물”의 받침은?', options: ['ㄹ', 'ㅁ', 'ㅂ', '없음'], answer: 'ㄹ' },
  { id: 'gq7', q: '“감사합니다”의 뜻은?', options: ['Sorry', 'Thank you', 'Hello', 'See you'], answer: 'Thank you' },
  { id: 'gq8', q: '자음 “ㄱ”의 이름은?', options: ['기역', '니은', '디귿', '리을'], answer: '기역' },
  { id: 'gq9', q: '“친구”를 영어로 하면?', options: ['family', 'friend', 'teacher', 'student'], answer: 'friend' },
  { id: 'gq10', q: '“사랑”의 뜻은?', options: ['love', 'hate', 'food', 'home'], answer: 'love' },
];

const now = Date.now();
const baseRoom = {
  track: 'korean',
  // 검증 브라우저의 원장 캐시(academy_id)와 맞춰야 중계화면이 '다른 학원 방'으로 막히지 않는다.
  academy_id: process.env.ACADEMY_ID ?? 'gold_test_academy',
  academy_code: process.env.ACADEMY_CODE ?? 'GOLD-TEST',
  academy_name: process.env.ACADEMY_NAME ?? '코리언클릭 국제교육원',
  accent: '#B4232A',
  unit_id: 'korean_g1_u1',
  unit_title: '가 1단원 · 한글 첫소리 — 모음과 자음',
  level: '초급',
  question_count: QUESTIONS.length,
  questions: QUESTIONS,
  host_name: '선생님',
  score_per_answer: 100,
  created_ms: now - 1000 * 60 * 8,
};

const players = [
  { pid: 'p1', name: '김민서', score: 700, correct: 7, wrong: 0, index: 7, finished_ms: null, left: false, joined_ms: now - 1000 * 300 },
  { pid: 'p2', name: 'Lina', score: 600, correct: 6, wrong: 1, index: 9, finished_ms: null, left: false, joined_ms: now - 1000 * 290 },
  { pid: 'p3', name: '박주은', score: 500, correct: 5, wrong: 1, index: 6, finished_ms: null, left: false, joined_ms: now - 1000 * 280 },
  { pid: 'p4', name: 'Trang', score: 400, correct: 4, wrong: 2, index: 4, finished_ms: null, left: false, joined_ms: now - 1000 * 260 },
  { pid: 'p5', name: 'Ahmad', score: 300, correct: 3, wrong: 0, index: 3, finished_ms: null, left: false, joined_ms: now - 1000 * 240 },
  { pid: 'p6', name: 'Kenji', score: 200, correct: 2, wrong: 1, index: 2, finished_ms: null, left: false, joined_ms: now - 1000 * 200 },
];

export const ROOMS = {
  GLDWT1: { ...baseRoom, code: 'GLDWT1', status: 'waiting', started_ms: null, ended_ms: null, players: [] },
  GLDPL1: {
    ...baseRoom,
    code: 'GLDPL1',
    status: 'playing',
    started_ms: now - 1000 * 60 * 3 - 1000 * 27,
    ended_ms: null,
    players,
  },
  GLDFN1: {
    ...baseRoom,
    code: 'GLDFN1',
    status: 'finished',
    started_ms: now - 1000 * 60 * 6,
    ended_ms: now - 1000 * 40,
    players: players.map((p, i) => ({ ...p, index: QUESTIONS.length, finished_ms: now - 1000 * (300 - i * 20) })),
  },
};

async function anonToken() {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer: REFERER, origin: 'https://henry88587113-tech.github.io' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const body = await res.json();
  if (!body.idToken) throw new Error(`익명 로그인 실패: ${JSON.stringify(body).slice(0, 200)}`);
  return body.idToken;
}

async function create(token, docId, room) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}?documentId=${docId}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, referer: REFERER },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(room).map(([k, v]) => [k, val(v)])) }),
  });
  const body = await res.text();
  return { ok: res.ok, status: res.status, body: body.slice(0, 300) };
}

async function remove(token, docId) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${COLLECTION}/${docId}`;
  const res = await fetch(url, { method: 'DELETE', headers: { authorization: `Bearer ${token}`, referer: REFERER } });
  return { ok: res.ok, status: res.status };
}

const mode = process.argv[2] || 'create';
const token = await anonToken();
if (mode === 'delete') {
  for (const docId of Object.keys(ROOMS)) {
    const r = await remove(token, docId);
    console.log(`🧹 ${docId} 삭제 ${r.ok ? '완료' : `실패(${r.status})`}`);
  }
} else {
  for (const [docId, room] of Object.entries(ROOMS)) {
    const r = await create(token, docId, room);
    console.log(`${r.ok ? '✅' : '❌'} ${docId} ${r.ok ? '생성' : `실패(${r.status}) ${r.body}`}`);
  }
}
