/**
 * demoDb.js — Base44 Entity 저장소의 로컬 구현.
 *
 * Base44 없이 동작하는 데모용 인메모리 + localStorage 영속 저장소.
 * Base44 SDK의 Entity API 표면(list / filter / get / create / update / delete /
 * bulkCreate / deleteMany)을 동일한 시그니처로 제공한다.
 *
 * 정렬·쿼리 규칙도 Base44와 같게 맞춘다.
 *   list(sort, limit)            예) list('-created_date', 500)
 *   filter(query, sort, limit)   예) filter({ academy_id, created_date: { $gte } })
 *   get(id)                      없으면 throw (Base44 404와 동일한 동작)
 */
import { buildSeed } from './seedData.js';

const SEED_VERSION = 7;
export const DB_STORAGE_KEY = `younggo_academy_demo_db_v${SEED_VERSION}`;

export const ENTITY_NAMES = [
  'User',
  'AbsenceReason',
  'Academy',
  'AcademyClass',
  'AcademyMember',
  'AcademyPaymentMethod',
  'AcademySiteConfig',
  'AcademySubscription',
  'AcademyGameConfig',
  'AttendanceRecord',
  'AuditLog',
  'BillingPlan',
  'CSVUploadBatch',
  'CSVUploadError',
  'ContactInquiry',
  'FranchiseInquiry',
  'GameCatalog',
  'GameResult',
  // 방탈출 전용 완주 기록 (🔑 방탈랭킹) — 일반 GameResult 누적 랭킹과 분리 — 2026-12-18
  'EscapeRecord',
  'GameSession',
  'GameSessionQuestion',
  'HomeworkReminder',
  'LearningAssignment',
  'LearningAssignmentItem',
  'Question',
  // 교사·원장이 올린 문제 세트 (게임·방탈출 출제용) — 2026-12-16
  'AcademyQuestionSet',
  'QuestionResult',
  // 왕초보 한국어 6단계 학습 이력 (학생 × 단계 1건) — 2026-12-17 코리언클릭 국제교육원 직영 과정
  'KoreanProgress',
  'StudentProfile',
  'TeacherProfile',
  // 본사 전용 결제 테스트실(비공개) — 일반 화면에서는 쓰지 않는 컬렉션
  'HoneycombRoom',
  'hq_payment_test_orders',
  'hq_payment_test_logs',
  // 2026-12-21 원장님 필수 기능 3종 (모두 0원)
  //  · 학부모 주간/월간 학습 리포트 공유 스냅샷 (id = 공유 토큰)
  'ParentReport',
  //  · 등·하원 키패드 기록 (type: IN | OUT | ABSENT)
  'attendance_logs',
  //  · 결석 보강 일정
  'MakeupClass',
  //  · 신규 상담·레벨테스트 기록
  'AcademyConsultation',
  // 2026-12-21 학원별 공지사항 (academy_id 로만 조회 · 다른 학원에 섞이지 않음)
  'AcademyNotice',
];

let cache = null;
let saveTimer = null;
let externalMirror = null;

/**
 * Firestore 모드에서 쓸 메모리 미러를 등록한다. (firestoreDb.js 가 호출)
 * 등록되면 getDb() 는 localStorage 대신 이 미러를 돌려준다.
 * localSession.js 처럼 동기로 DB를 읽는 코드가 그대로 동작하게 하기 위한 장치다.
 */
export function useExternalMirror(db) {
  externalMirror = db || null;
}

export function isExternalMirrorActive() {
  return !!externalMirror;
}

function nowIso() {
  return new Date().toISOString();
}

export { nowIso };

export function genId() {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 24; i += 1) out += hex[Math.floor(Math.random() * 16)];
  return out;
}

function emptyDb() {
  const db = {};
  for (const name of ENTITY_NAMES) db[name] = [];
  return db;
}

function normalizeDb(raw) {
  const db = emptyDb();
  if (!raw || typeof raw !== 'object') return db;
  for (const name of ENTITY_NAMES) {
    db[name] = Array.isArray(raw[name]) ? raw[name] : [];
  }
  return db;
}

export function getDb() {
  if (externalMirror) return externalMirror;
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      cache = normalizeDb(JSON.parse(raw));
      return cache;
    }
  } catch (e) {
    /* 저장소를 읽지 못하면 새 시드로 시작한다 */
  }
  cache = normalizeDb(buildSeed());
  persistNow();
  return cache;
}

function persistNow() {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(cache));
  } catch (e) {
    /* 용량 초과 등은 데모 동작에 치명적이지 않으므로 무시 */
  }
}

function schedulePersist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, 120);
}

export function resetDb() {
  cache = normalizeDb(buildSeed());
  persistNow();
  return cache;
}

export function dbStats() {
  const db = getDb();
  const out = {};
  for (const name of ENTITY_NAMES) out[name] = db[name].length;
  return out;
}

/* ---------------- query / sort ---------------- */

export function matchesQuery(doc, query) {
  if (!query) return true;
  for (const key of Object.keys(query)) {
    const expected = query[key];
    if (expected === undefined) continue;
    const actual = doc[key];
    if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
      const ops = expected;
      if ('$gte' in ops && !(actual >= ops.$gte)) return false;
      if ('$gt' in ops && !(actual > ops.$gt)) return false;
      if ('$lte' in ops && !(actual <= ops.$lte)) return false;
      if ('$lt' in ops && !(actual < ops.$lt)) return false;
      if ('$ne' in ops && actual === ops.$ne) return false;
      if ('$in' in ops && !(ops.$in || []).includes(actual)) return false;
      if ('$nin' in ops && (ops.$nin || []).includes(actual)) return false;
      if ('$exists' in ops) {
        const exists = actual !== undefined && actual !== null;
        if (ops.$exists !== exists) return false;
      }
      continue;
    }
    if (Array.isArray(expected)) {
      if (!expected.includes(actual)) return false;
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

function compareValues(a, b) {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : 1;
}

export function applySort(rows, sort) {
  const sortKey = sort || '-created_date';
  if (!sortKey) return rows;
  const key = typeof sortKey === 'string' ? sortKey : String(sortKey);
  const desc = key.startsWith('-');
  const field = desc ? key.slice(1) : key;
  const sorted = [...rows].sort((x, y) => compareValues(x[field], y[field]));
  if (desc) sorted.reverse();
  return sorted;
}

export function applyLimit(rows, limit) {
  if (typeof limit === 'number' && limit > 0) return rows.slice(0, limit);
  return rows;
}

function assertExists(doc, name) {
  if (!doc) {
    const err = new Error(`${name} not found`);
    err.status = 404;
    err.data = { message: `${name} not found` };
    throw err;
  }
  return doc;
}

/* ---------------- entity api ---------------- */

function normalizeCreateInput(name, data, actor) {
  const stamp = nowIso();
  return {
    ...data,
    id: data.id || genId(),
    created_date: data.created_date || stamp,
    updated_date: stamp,
    created_by: data.created_by || (actor ? actor.email : 'system@playon.local'),
  };
}

export function createEntityApi(name, getActor) {
  const table = () => {
    const db = getDb();
    if (!db[name]) db[name] = [];
    return db[name];
  };

  return {
    async list(sort, limit) {
      const rows = applySort(table(), typeof sort === 'number' ? undefined : sort);
      return applyLimit(rows, typeof sort === 'number' ? sort : limit).map((r) => ({ ...r }));
    },

    async filter(query, sort, limit) {
      const rows = table().filter((doc) => matchesQuery(doc, query));
      return applyLimit(applySort(rows, sort), limit).map((r) => ({ ...r }));
    },

    async get(id) {
      const doc = table().find((d) => d.id === id);
      return { ...assertExists(doc, name) };
    },

    async create(data) {
      const doc = normalizeCreateInput(name, data || {}, getActor());
      table().push(doc);
      schedulePersist();
      return { ...doc };
    },

    async bulkCreate(items) {
      const created = (items || []).map((item) => normalizeCreateInput(name, item || {}, getActor()));
      table().push(...created);
      schedulePersist();
      return created.map((d) => ({ ...d }));
    },

    async update(id, patch) {
      const rows = table();
      const idx = rows.findIndex((d) => d.id === id);
      assertExists(idx >= 0 ? rows[idx] : null, name);
      const next = { ...rows[idx], ...(patch || {}), id, updated_date: nowIso() };
      rows[idx] = next;
      schedulePersist();
      return { ...next };
    },

    async delete(id) {
      const rows = table();
      const idx = rows.findIndex((d) => d.id === id);
      assertExists(idx >= 0 ? rows[idx] : null, name);
      const [removed] = rows.splice(idx, 1);
      schedulePersist();
      return { ...removed };
    },

    async deleteMany(query) {
      const rows = table();
      const keep = [];
      let deleted = 0;
      for (const doc of rows) {
        if (matchesQuery(doc, query)) deleted += 1;
        else keep.push(doc);
      }
      rows.length = 0;
      rows.push(...keep);
      schedulePersist();
      return { deleted_count: deleted };
    },
  };
}

export function createEntityProxy(getActor) {
  const cacheApi = {};
  return new Proxy(
    {},
    {
      get(_target, name) {
        if (typeof name !== 'string') return undefined;
        if (!cacheApi[name]) cacheApi[name] = createEntityApi(name, getActor);
        return cacheApi[name];
      },
    }
  );
}
