/**
 * firestoreDb.js — 플레이온(PLAYON) 실서버(Firebase Firestore) 저장소.
 *
 * demoDb.js 와 똑같은 Entity API 표면(list / filter / get / create / update /
 * bulkCreate / delete / deleteMany)을 Firestore 위에서 제공한다.
 * 그래서 src/server/functions/* 의 115개 서버 함수를 한 줄도 고치지 않고
 * 그대로 실DB에 연결할 수 있다.
 *
 * 동작 방식
 *  - 컬렉션은 처음 쓰일 때 한 번 읽어 메모리 미러(mirror)에 담는다. (읽기 절약)
 *  - 쓰기는 곧바로 Firestore 에 반영하고, 성공한 뒤에만 미러를 갱신한다.
 *  - 페이지를 새로고침하면(다른 기기·다른 브라우저 포함) 다시 읽으므로
 *    서버에 저장된 최신 데이터가 그대로 보인다.
 *  - 첫 가동 시 Firestore 가 비어 있으면 시드(모범 가맹점 ACE-ENG · 1,652문항 ·
 *    18종 게임 · 학생/학습기록)를 1회 자동 주입한다. (트랜잭션으로 중복 방지)
 *  - 문제 은행은 버전(_meta/question-bank-*) 단위로 증분 동기화한다.
 */
import { signInAnonymously, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbAuth, getFbDb } from './firebase.js';
import {
  ENTITY_NAMES,
  applyLimit,
  applySort,
  genId,
  matchesQuery,
  nowIso,
  useExternalMirror,
} from './demoDb.js';
import { setRealUser, registerRealSignOut } from './sessionBridge.js';
import { planRealUserLink } from '@/lib/hqEmails.js';

export const SEED_VERSION = 8;
const SEED_META_COLLECTION = '_meta';
const SEED_META_DOC = `seed-v${SEED_VERSION}`;
/** 앱이 첫 렌더 전에 반드시 읽어야 하는 컬렉션 (세션·학원 정보) */
const CORE_COLLECTIONS = ['User', 'Academy', 'AcademyMember', 'AcademySiteConfig', 'AcademySubscription'];

let mode = 'local'; // 'firestore' | 'local'
let bootPromise = null;
let realSignInPromise = null;

const mirror = {};
const loaded = new Set();
const loading = new Map();

export function getDataMode() {
  return mode;
}

export function isFirestore() {
  return mode === 'firestore';
}

export function getMirror() {
  return mirror;
}

function emptyMirror() {
  for (const name of ENTITY_NAMES) {
    if (!Array.isArray(mirror[name])) mirror[name] = [];
  }
}

/** Firestore 는 undefined 값을 허용하지 않는다. 중첩 객체까지 정리한다. */
function stripUndefined(value) {
  if (Array.isArray(value)) {
    return value.map((v) => (v === undefined ? null : stripUndefined(v)));
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out;
  }
  return value;
}

function prettyError(name, action, error) {
  const code = error?.code || '';
  let hint = error?.message || '알 수 없는 오류';
  if (code === 'permission-denied') {
    hint = `Firestore 보안 규칙에서 거부되었습니다 (${name}.${action}).`;
  } else if (code === 'unavailable') {
    hint = '네트워크가 불안정합니다. 잠시 후 다시 시도해 주세요.';
  }
  const err = new Error(`[Firestore] ${hint}`);
  err.code = code;
  err.entity = name;
  err.action = action;
  err.cause = error;
  return err;
}

/* ---------------- 읽기 ---------------- */

export async function loadCollection(name, { force = false } = {}) {
  if (!FIREBASE_ENABLED) return mirror[name] || [];
  if (!force && loaded.has(name)) return mirror[name] || [];
  if (!force && loading.has(name)) return loading.get(name);

  const job = (async () => {
    const db = getFbDb();
    const snap = await getDocs(collection(db, name));
    mirror[name] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    loaded.add(name);
    loading.delete(name);
    return mirror[name];
  })().catch((error) => {
    loading.delete(name);
    console.warn(`[PLAYON] ${name} 컬렉션을 읽지 못했습니다.`, error);
    if (!Array.isArray(mirror[name])) mirror[name] = [];
    return mirror[name];
  });

  loading.set(name, job);
  return job;
}

export async function ensureCollection(name) {
  if (!FIREBASE_ENABLED) return mirror[name] || [];
  if (loaded.has(name)) return mirror[name] || [];
  return loadCollection(name);
}

/** 다른 기기의 변경을 당겨오기 위한 강제 새로고침 (실시간 폴링용) */
export async function refreshCollections(names) {
  if (!isFirestore()) return;
  await Promise.all((names || []).map((n) => loadCollection(n, { force: true })));
}

/* ---------------- 시드 ---------------- */

async function waitUntilSeeded(db) {
  const ref = doc(db, SEED_META_COLLECTION, SEED_META_DOC);
  for (let i = 0; i < 40; i += 1) {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.ready) return true;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

async function writeSeed(db, seed) {
  const counts = {};
  for (const name of ENTITY_NAMES) {
    const rows = seed[name] || [];
    counts[name] = rows.length;
    for (let i = 0; i < rows.length; i += 350) {
      const chunk = rows.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const row of chunk) {
        const id = row.id || genId();
        batch.set(doc(db, name, String(id)), stripUndefined({ ...row, id: String(id) }));
      }
      await batch.commit();
    }
  }
  return counts;
}

async function seedIfNeeded() {
  const db = getFbDb();
  const ref = doc(db, SEED_META_COLLECTION, SEED_META_DOC);

  let snap = await getDoc(ref);
  if (snap.exists() && snap.data()?.ready) return false;

  if (snap.exists() && !snap.data()?.ready) {
    // 다른 기기가 시드 중이다 → 끝날 때까지 기다린다.
    return waitUntilSeeded(db);
  }

  // 시드 권한을 트랜잭션으로 한 번만 차지한다 (동시 접속 중복 방지).
  const claimed = await runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    if (current.exists()) return false;
    tx.set(ref, {
      ready: false,
      version: SEED_VERSION,
      claimed_at: new Date().toISOString(),
    });
    return true;
  });
  if (!claimed) return waitUntilSeeded(db);

  const { buildSeed } = await import('./seedData.js');
  const seed = buildSeed();
  const counts = await writeSeed(db, seed);
  await setDoc(
    ref,
    {
      ready: true,
      version: SEED_VERSION,
      seeded_at: new Date().toISOString(),
      project: 'playon-academy',
      counts,
    },
    { merge: true }
  );
  return true;
}

/* ---------------- 문제 은행 증분 동기화 ---------------- */

const QUESTION_FIELDS = [
  'game_code', 'question_type', 'category', 'level', 'level_tag', 'owner_type', 'academy_id',
  'status', 'source_type', 'question_text', 'answer', 'option_1', 'option_2', 'option_3', 'option_4',
  'explanation', 'image_url', 'audio_url',
];
const EXTRA_FIELDS = [
  'tokens', 'speak_text', 'speak_lang', 'card', 'is_emoji', 'word_card', 'hint', 'word_length', 'word_count',
  'passage', 'unit', 'sentence_parts', 'accepted_answers',
  // 2026-12-14 영고 게임 이식으로 추가된 표시 자료
  'pairs', 'seconds', 'translation', 'prev_en', 'prev_ko', 'pattern', 'word', 'word_ko', 'section', 'ko',
];

function sameExtra(a, b) {
  const ea = a || {};
  const eb = b || {};
  return EXTRA_FIELDS.every((k) => JSON.stringify(ea[k] ?? null) === JSON.stringify(eb[k] ?? null));
}

function sameQuestion(a, b) {
  return QUESTION_FIELDS.every((k) => String(a?.[k] ?? '') === String(b?.[k] ?? '')) && sameExtra(a?.extra_data, b?.extra_data);
}

/**
 * 문제 은행 증분 동기화.
 *
 * - 코스·게임 문항 900개를 로컬(questionBank.js)에서 만든다.
 * - Firestore Question 컬렉션을 1회 읽어(이 버전 최초 1명만) 새 문항/바뀐 문항만 batch upsert.
 * - 예전 시드 문항(q_0001 형식) 중 새 목록에 없는 것은 삭제하지 않고 ARCHIVED로 보관.
 * - 완료 후 _meta/question-bank-<version> 문서를 남겨 다음 접속부터는 1 read로 끝낸다.
 * Spark 무료 한도(읽기 5만/일, 쓰기 2만/일) 안에서 1회만 동작한다.
 */
async function syncQuestionBank(db) {
  const { QUESTION_BANK_VERSION } = await import('@/data/questionBank/version.js');
  const metaRef = doc(db, SEED_META_COLLECTION, `question-bank-${QUESTION_BANK_VERSION}`);
  const metaSnap = await getDoc(metaRef);
  if (metaSnap.exists() && metaSnap.data()?.ready) return { skipped: true };

  const { buildLevelQuestionsAll } = await import('@/data/questionBank.js');
  await loadCollection('Question', { force: true });

  const rows = buildLevelQuestionsAll();
  const existing = new Map((mirror.Question || []).map((r) => [String(r.id), r]));
  const nextIds = new Set(rows.map((r) => r.id));

  const upserts = rows.filter((row) => {
    const prev = existing.get(String(row.id));
    return !prev || !sameQuestion(prev, row);
  });

  const legacyArchive = (mirror.Question || [])
    .filter((r) => /^q_\d+$/.test(String(r.id)) && r.owner_type === 'GLOBAL' && !nextIds.has(String(r.id)) && r.status !== 'ARCHIVED')
    .map((r) => String(r.id));

  if (upserts.length || legacyArchive.length) {
    for (let i = 0; i < upserts.length; i += 350) {
      const chunk = upserts.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const row of chunk) {
        batch.set(doc(db, 'Question', String(row.id)), stripUndefined({ ...row, id: String(row.id) }));
      }
      await batch.commit();
    }
    for (let i = 0; i < legacyArchive.length; i += 350) {
      const chunk = legacyArchive.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const id of chunk) batch.update(doc(db, 'Question', String(id)), { status: 'ARCHIVED' });
      await batch.commit();
    }
  }

  // 메모리 미러 갱신 (새로고침 없이 바로 화면에 반영)
  if (!Array.isArray(mirror.Question)) mirror.Question = [];
  const byId = new Map(mirror.Question.map((r) => [String(r.id), r]));
  for (const row of rows) {
    const next = { ...(byId.get(String(row.id)) || {}), ...row, id: String(row.id) };
    byId.set(String(row.id), next);
  }
  for (const id of legacyArchive) {
    const prev = byId.get(String(id));
    if (prev) byId.set(String(id), { ...prev, status: 'ARCHIVED' });
  }
  mirror.Question = [...byId.values()];
  loaded.add('Question');

  await setDoc(
    metaRef,
    {
      ready: true,
      version: QUESTION_BANK_VERSION,
      total: rows.length,
      upserted: upserts.length,
      archived: legacyArchive.length,
      synced_at: new Date().toISOString(),
      project: 'playon-academy',
    },
    { merge: true }
  );

  return { upserted: upserts.length, archived: legacyArchive.length };
}

/* ---------------- 인증 ---------------- */

function resolveUserDoc(uid, email) {
  const byUid = mirror.User.find((u) => u.auth_uid && u.auth_uid === uid);
  if (byUid) return byUid;
  const lower = String(email || '').toLowerCase();
  if (!lower) return null;
  const sameEmail = mirror.User.filter((u) => String(u.email || '').toLowerCase() === lower);
  if (sameEmail.length === 0) return null;
  // 같은 이메일 문서가 여럿이면(가맹 승인으로 미리 만들어 둔 원장 계정 등)
  // 학원 소속이 있는 문서를 우선 연결해 원장 권한이 그대로 유지되게 한다.
  const withMembership = sameEmail.find((u) =>
    (mirror.AcademyMember || []).some(
      (m) => m.user_id === u.id && m.status === 'ACTIVE' && m.role === 'ACADEMY_OWNER'
    )
  );
  return withMembership || sameEmail.find((u) => u.auth_uid) || sameEmail[0];
}

/**
 * 실제 로그인(Firebase Auth)을 앱 사용자(User 문서)에 연결한다.
 * 같은 이메일의 시드 사용자(예: hq@playon.kr, owner@ace-english.kr)가 있으면
 * 그 계정으로 연결되므로 원장·학생 포털이 그대로 열린다.
 *
 * 본사 관리자 이메일(성헌님 구글 계정 포함)은 role 을 'admin' 으로 유지·승격해
 * HQ 화면이 항상 열리게 한다.
 */
export async function linkRealUser(fbUser) {
  if (!fbUser) return null;
  await loadCollection('User', { force: true });
  await loadCollection('AcademyMember', { force: true });

  let userDoc = resolveUserDoc(fbUser.uid, fbUser.email);
  const plan = planRealUserLink(userDoc, fbUser);
  if (userDoc) {
    if (Object.keys(plan.patch).length > 0) {
      const next = { ...userDoc, ...plan.patch, updated_date: nowIso() };
      await setDoc(doc(getFbDb(), 'User', String(userDoc.id)), stripUndefined(next), { merge: true });
      userDoc = next;
      const idx = mirror.User.findIndex((u) => u.id === next.id);
      if (idx >= 0) mirror.User[idx] = next;
    }
  } else {
    const newDoc = {
      id: genId(),
      ...plan.patch,
      created_date: nowIso(),
      updated_date: nowIso(),
      created_by: fbUser.email || 'firebase-auth',
    };
    await setDoc(doc(getFbDb(), 'User', newDoc.id), stripUndefined(newDoc));
    mirror.User.push(newDoc);
    userDoc = newDoc;
  }
  setRealUser(userDoc);
  return userDoc;
}

async function handleFbUser(fbUser) {
  if (!fbUser || fbUser.isAnonymous) {
    setRealUser(null);
    return null;
  }
  return linkRealUser(fbUser);
}

/** 로그인 페이지·버튼에서 쓰는 실제 인증 동작들 */
export const firebaseAuthActions = {
  async signInEmailPassword(email, password) {
    const auth = getFbAuth();
    const cred = await signInWithEmailAndPassword(auth, String(email).trim(), password);
    return linkRealUser(cred.user);
  },
  async registerEmailPassword(email, password, fullName) {
    const auth = getFbAuth();
    const cred = await createUserWithEmailAndPassword(auth, String(email).trim(), password);
    const userDoc = await linkRealUser(cred.user);
    if (userDoc && fullName && !userDoc.full_name) {
      userDoc.full_name = fullName;
    }
    return userDoc;
  },
  async signInGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(getFbAuth(), provider);
    return linkRealUser(cred.user);
  },
  async signOutToAnonymous() {
    setRealUser(null);
    const auth = getFbAuth();
    if (!auth) return null;
    if (auth.currentUser) await signOut(auth);
    try {
      await signInAnonymously(auth);
    } catch (e) {
      console.warn('[PLAYON] 익명 세션 재발급 실패', e);
    }
    return null;
  },
};

registerRealSignOut(firebaseAuthActions.signOutToAnonymous);

/* ---------------- 부팅 ---------------- */

export async function initDataStore() {
  if (!FIREBASE_ENABLED) {
    mode = 'local';
    emptyMirror();
    return mode;
  }
  if (bootPromise) return bootPromise;

  bootPromise = (async () => {
    try {
      const auth = getFbAuth();
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      } else {
        await new Promise((resolve) => {
          const un = onAuthStateChanged(auth, () => {
            un();
            resolve();
          });
        });
      }

      if (!auth.currentUser) {
        await signInAnonymously(auth);
      }

      await seedIfNeeded();
      await Promise.all(CORE_COLLECTIONS.map((name) => loadCollection(name, { force: true })));

      emptyMirror();
      useExternalMirror(mirror);
      mode = 'firestore';

      // 문제 은행 증분 동기화 (버전당 1회)
      try {
        const syncResult = await syncQuestionBank(getFbDb());
        if (syncResult && !syncResult.skipped) {
          console.info('[PLAYON] 문제 은행 동기화', syncResult);
        }
      } catch (syncError) {
        console.warn('[PLAYON] 문제 은행 동기화에 실패했습니다. 기존 문항으로 계속합니다.', syncError);
      }

      // 이미 실제 계정으로 로그인된 세션이면 이어서 연결한다.
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        realSignInPromise = handleFbUser(auth.currentUser);
        await realSignInPromise;
      }
      return mode;
    } catch (error) {
      console.warn('[PLAYON] Firestore 연결에 실패해 로컬 데모 모드로 동작합니다.', error);
      mode = 'local';
      return mode;
    }
  })();

  return bootPromise;
}

/* ---------------- Entity API ---------------- */

function normalizeCreateInput(name, data, actor) {
  const stamp = nowIso();
  const id = String(data.id || genId());
  return {
    ...data,
    id,
    created_date: data.created_date || stamp,
    updated_date: stamp,
    created_by: data.created_by || actor?.email || 'playon@playon.local',
  };
}

export function createFirestoreEntityApi(name, getActor) {
  const rows = () => {
    if (!mirror[name]) mirror[name] = [];
    return mirror[name];
  };

  return {
    async list(sort, limit) {
      await ensureCollection(name);
      const data = applySort(rows(), typeof sort === 'number' ? undefined : sort);
      return applyLimit(data, typeof sort === 'number' ? sort : limit).map((r) => ({ ...r }));
    },

    async filter(query, sort, limit) {
      await ensureCollection(name);
      const keep = rows().filter((row) => matchesQuery(row, query));
      return applyLimit(applySort(keep, sort), limit).map((r) => ({ ...r }));
    },

    async get(id) {
      await ensureCollection(name);
      const found = rows().find((r) => String(r.id) === String(id));
      if (!found) {
        const err = new Error(`${name} not found`);
        err.status = 404;
        err.data = { message: `${name} not found` };
        throw err;
      }
      return { ...found };
    },

    async create(data) {
      await ensureCollection(name);
      const row = normalizeCreateInput(name, data || {}, getActor());
      try {
        await setDoc(doc(getFbDb(), name, row.id), stripUndefined(row));
      } catch (error) {
        throw prettyError(name, 'create', error);
      }
      rows().push(row);
      return { ...row };
    },

    async bulkCreate(items) {
      await ensureCollection(name);
      const created = (items || []).map((item) => normalizeCreateInput(name, item || {}, getActor()));
      const db = getFbDb();
      try {
        for (let i = 0; i < created.length; i += 350) {
          const chunk = created.slice(i, i + 350);
            const batch = writeBatch(db);
          for (const row of chunk) batch.set(doc(db, name, row.id), stripUndefined(row));
            await batch.commit();
        }
      } catch (error) {
        throw prettyError(name, 'bulkCreate', error);
      }
      rows().push(...created);
      return created.map((d) => ({ ...d }));
    },

    async update(id, patch) {
      await ensureCollection(name);
      const idx = rows().findIndex((r) => String(r.id) === String(id));
      if (idx < 0) {
        const err = new Error(`${name} not found`);
        err.status = 404;
        throw err;
      }
      const next = { ...rows()[idx], ...(patch || {}), id: rows()[idx].id, updated_date: nowIso() };
      try {
        await setDoc(doc(getFbDb(), name, String(next.id)), stripUndefined(next), { merge: true });
      } catch (error) {
        throw prettyError(name, 'update', error);
      }
      rows()[idx] = next;
      return { ...next };
    },

    async delete(id) {
      await ensureCollection(name);
      const idx = rows().findIndex((r) => String(r.id) === String(id));
      if (idx < 0) {
        const err = new Error(`${name} not found`);
        err.status = 404;
        throw err;
      }
      try {
        await deleteDoc(doc(getFbDb(), name, String(id)));
      } catch (error) {
        throw prettyError(name, 'delete', error);
      }
      const [removed] = rows().splice(idx, 1);
      return { ...removed };
    },

    async deleteMany(query) {
      await ensureCollection(name);
      const db = getFbDb();
      const keep = [];
      const remove = [];
      for (const row of rows()) {
        if (matchesQuery(row, query)) remove.push(row);
        else keep.push(row);
      }
      try {
        for (let i = 0; i < remove.length; i += 350) {
          const chunk = remove.slice(i, i + 350);
            const batch = writeBatch(db);
          for (const row of chunk) batch.delete(doc(db, name, String(row.id)));
            await batch.commit();
        }
      } catch (error) {
        throw prettyError(name, 'deleteMany', error);
      }
      if (!mirror[name]) mirror[name] = [];
      mirror[name] = keep;
      return { deleted_count: remove.length };
    },
  };
}

export function createFirestoreEntityProxy(getActor) {
  const cacheApi = {};
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        if (!cacheApi[prop]) cacheApi[prop] = createFirestoreEntityApi(prop, getActor);
        return cacheApi[prop];
      },
    }
  );
}

/** 데모 데이터 초기화 — Firestore 모드에서는 컬렉션을 비우고 다시 시드한다. */
export async function resetFirestoreData() {
  const db = getFbDb();
  for (const name of ENTITY_NAMES) {
    await loadCollection(name, { force: true });
    const rows = mirror[name] || [];
    for (let i = 0; i < rows.length; i += 350) {
      const chunk = rows.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const row of chunk) batch.delete(doc(db, name, String(row.id)));
      await batch.commit();
    }
    mirror[name] = [];
  }
  await deleteDoc(doc(db, SEED_META_COLLECTION, SEED_META_DOC));
  loaded.clear();
  await seedIfNeeded();
  await Promise.all(CORE_COLLECTIONS.map((name) => loadCollection(name, { force: true })));
}
