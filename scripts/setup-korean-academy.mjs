/**
 * setup-korean-academy.mjs — '코리언클릭 국제교육원' 직영 가맹점 세팅 (플레이온 · Firestore)
 *
 * ⚠️ 지금은 화면의 [본사 > 한국어 직영 > 직영 가맹점 세팅] 버튼(korean_setupDirectAcademy)이 정식 경로다.
 *    이 스크립트는 Firestore REST + 익명 로그인으로 직접 쓰기 때문에, 작업 환경 네트워크가
 *    Google identitytoolkit 을 막는 곳(사내·클라우드 샌드박스)에서는 'Permission denied on the service' 로 실패한다.
 *    (2026-12-17 실제로 그랬다 — 화면 버튼으로 대체)
 *
 *   node scripts/setup-korean-academy.mjs            # 학원·홈페이지 설정만 (계정 없이)
 *   node scripts/setup-korean-academy.mjs --accounts # 원장·학생 로그인 계정까지 (Firebase Auth)
 *
 * 만드는 것 (모두 '추가'만 한다 — 기존 영어 학원 데이터는 건드리지 않는다)
 *   Academy          acm_korean      (academy_code = koreanclick, track = KOREAN)
 *   AcademySiteConfig site_korean    (공개 홈페이지 + korean_course: true)
 *   AcademyClass     cls_kc_1        (왕초보 A반)
 *   StudentProfile   stu_kc_1..3     (데모 학생 — 실제 수업에서 이름만 바꿔 쓰면 된다)
 *   AcademyMember    원장(owner) · 학생(student)  ← --accounts 일 때만
 *   User             owner@koreanclick.kr · student@koreanclick.kr
 *
 * 되돌리기: node scripts/audit-firestore.mjs del Academy acm_korean
 *           node scripts/audit-firestore.mjs del AcademySiteConfig site_korean   (등)
 */
const PROJECT = 'playon-academy';
const KEY = 'AIzaSyC9HzfiqS21HlJfK31lkr7YpIV4HLUTMqQ';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const AUTH = `https://identitytoolkit.googleapis.com/v1/accounts`;

const ACADEMY_ID = 'acm_korean';
const ACADEMY_CODE = 'koreanclick';
const ACADEMY_NAME = '코리언클릭 국제교육원';
const OWNER_EMAIL = 'owner@koreanclick.kr';
const STUDENT_EMAIL = 'student@koreanclick.kr';
const PASSWORD = process.env.PLAYON_SEED_PASSWORD || '';
const WITH_ACCOUNTS = process.argv.includes('--accounts');

function wrap(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(wrap) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrap(x)])) } };
  return { stringValue: String(v) };
}

let cachedToken = null;
async function anonToken() {
  if (cachedToken) return cachedToken;
  const res = await fetch(`${AUTH}:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const json = await res.json();
  if (!json.idToken) throw new Error('anonymous sign-in failed: ' + JSON.stringify(json).slice(0, 200));
  cachedToken = json.idToken;
  return cachedToken;
}

async function setDoc(col, id, obj) {
  const t = await anonToken();
  const fields = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [k, wrap(v)]));
  const res = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}?key=${KEY}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`set ${col}/${id} ${res.status} ${(await res.text()).slice(0, 200)}`);
  console.log(`  ✓ ${col}/${id}`);
}

async function getDoc(col, id) {
  const res = await fetch(`${BASE}/${col}/${encodeURIComponent(id)}?key=${KEY}`);
  if (!res.ok) return null;
  return res.json();
}

/** Firebase Auth 계정 생성 (이미 있으면 로그인으로 확인) */
async function ensureAuthAccount(email, password, displayName) {
  const signUp = await fetch(`${AUTH}:signUp?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const upJson = await signUp.json();
  if (upJson.localId) {
    console.log(`  ✓ auth 계정 생성 ${email}`);
    return { localId: upJson.localId, created: true };
  }
  const signIn = await fetch(`${AUTH}:signInWithPassword?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const inJson = await signIn.json();
  if (inJson.localId) {
    console.log(`  = auth 계정 이미 있음 ${email}`);
    return { localId: inJson.localId, created: false };
  }
  throw new Error(`auth 계정 준비 실패 ${email}: ${upJson.error?.message || inJson.error?.message}`);
}

const now = new Date().toISOString();

/* ---------------- 학원 · 홈페이지 · 반 · 학생 ---------------- */

async function setupAcademy() {
  console.log('▶ 학원·홈페이지·반·학생');
  await setDoc('Academy', ACADEMY_ID, {
    academy_code: ACADEMY_CODE,
    academy_name: ACADEMY_NAME,
    academy_name_en: 'KoreanClick International Education Institute',
    track: 'KOREAN',
    logo_url: '',
    primary_color: '#B4232A',
    secondary_color: '#FFF5F2',
    status: 'ACTIVE',
    contract_status: 'ACTIVE',
    is_published: true,
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });

  await setDoc('AcademySiteConfig', 'site_korean', {
    academy_id: ACADEMY_ID,
    site_title: ACADEMY_NAME,
    site_subtitle: '전 세계 누구나 무료로 배우는 한국어 — 카드로 외우고 게임으로 확인합니다',
    intro_title: '한글 첫 글자부터, 카훗처럼 전자동 한국어 수업',
    intro_text:
      '코리언클릭 국제교육원은 매년 전 세계 외국인에게 무료로 한국어를 가르쳐 왔습니다. '
      + '이제는 왕초보 6단계 교재 카드로 먼저 외우고(아는 카드는 알아요로 통과), 외운 단원은 바로 게임으로 확인합니다. '
      + '통과한 카드·게임 점수·학습 시각이 학생 이력에 자동으로 남아, 선생님은 많이 막힌 단계만 짚어 주면 됩니다.',
    korean_course: true,
    programs: [
      { badge: 'STEP 1', title: '한글 알파벳', description: '자음·모음 소리와 가나다 조합 — 글자를 읽을 수 있게 됩니다. (카드 20장)' },
      { badge: 'STEP 2', title: '숫자', description: '고유어 하나·둘·셋 과 한자어 일·이·삼 — 물건 세기와 돈·날짜. (카드 20장)' },
      { badge: 'STEP 3', title: '요일 · 시간', description: '월요일부터 일요일, 오늘·내일, 몇 시예요? 까지. (카드 16장)' },
      { badge: 'STEP 4', title: '색상', description: '빨간색·파란색부터 무지개까지 — 첫 문장을 만드는 가장 빠른 길. (카드 15장)' },
      { badge: 'STEP 5', title: '기초 단어', description: '물·밥·집·친구·안녕하세요 — 첫 대화에 바로 쓰는 17마디. (카드 17장)' },
      { badge: 'STEP 6', title: '동사 (현재·과거·미래)', description: '가다·먹다·하다·보다·자다 를 세 시제로 — 단어에서 문장으로. (카드 15장)' },
    ],
    template_id: 'TEMPLATE-05',
    primary_color: '#B4232A',
    secondary_color: '#FFF5F2',
    show_games: false,
    show_ranking: false,
    show_contact: true,
    show_student_login: true,
    business_info_visible: false,
    consultation_text: '수업·가맹 문의를 남겨 주시면 안내드립니다.',
    business_hours_text: '온라인 수업 · 전 세계 시간대별 진행',
    published: true,
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });

  await setDoc('AcademyClass', 'cls_kc_1', {
    academy_id: ACADEMY_ID,
    class_name: '왕초보 A반 (Hangul Starter)',
    class_code: 'KC-A1',
    teacher_id: null,
    status: 'ACTIVE',
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });

  const students = [
    { id: 'stu_kc_1', name: 'Ana Souza', number: 'KC-001', level: '왕초보', user_id: 'u_kc_student1' },
    { id: 'stu_kc_2', name: 'Nguyen Van An', number: 'KC-002', level: '왕초보', user_id: '' },
    { id: 'stu_kc_3', name: 'Yuki Tanaka', number: 'KC-003', level: '왕초보', user_id: '' },
  ];
  for (const s of students) {
    await setDoc('StudentProfile', s.id, {
      academy_id: ACADEMY_ID,
      user_id: s.user_id || undefined,
      student_number: s.number,
      student_name: s.name,
      nickname: s.name.split(' ')[0],
      class_id: 'cls_kc_1',
      level: s.level,
      status: 'ACTIVE',
      joined_at: now,
      created_date: now,
      updated_date: now,
      created_by: 'system@playon.local',
    });
  }
}

/* ---------------- 로그인 계정 (원장 · 학생) ---------------- */

async function setupAccounts() {
  console.log('▶ 로그인 계정 (원장 · 학생)');

  const owner = await ensureAuthAccount(OWNER_EMAIL, PASSWORD, '성헌 (코리언클릭 국제교육원)');
  const student = await ensureAuthAccount(STUDENT_EMAIL, PASSWORD, 'Ana Souza');

  await setDoc('User', 'u_kc_owner', {
    email: OWNER_EMAIL,
    full_name: '성헌 (코리언클릭 국제교육원)',
    role: 'user',
    auth_uid: owner.localId,
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });
  await setDoc('User', 'u_kc_student1', {
    email: STUDENT_EMAIL,
    full_name: 'Ana Souza',
    role: 'user',
    auth_uid: student.localId,
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });

  await setDoc('AcademyMember', 'mem_kc_owner', {
    user_id: 'u_kc_owner',
    academy_id: ACADEMY_ID,
    role: 'ACADEMY_OWNER',
    status: 'ACTIVE',
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });
  await setDoc('AcademyMember', 'mem_kc_student1', {
    user_id: 'u_kc_student1',
    academy_id: ACADEMY_ID,
    role: 'STUDENT',
    status: 'ACTIVE',
    created_date: now,
    updated_date: now,
    created_by: 'system@playon.local',
  });

  console.log(`   원장 로그인: ${OWNER_EMAIL} / ${PASSWORD}`);
  console.log(`   학생 로그인: ${STUDENT_EMAIL} / ${PASSWORD}`);
}

await setupAcademy();
if (WITH_ACCOUNTS) await setupAccounts();

// 확인 — 공개 조회가 실제로 읽히는지
const check = await getDoc('Academy', ACADEMY_ID);
console.log(check ? `✅ Academy/${ACADEMY_ID} 확인됨` : `⚠️ Academy/${ACADEMY_ID} 를 읽지 못했습니다`);
