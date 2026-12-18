/**
 * wrongAnswerNotebook.js — 플레이온(PLAYON) 공통 오답노트.
 *
 * 게임에서 틀린 문항을 { 문제 · 내가 고른 답 · 정답 · 해설 } 형태로 모아 둔다.
 *  · 이 기기(localStorage)에 즉시 쌓인다 → 게임 종료 화면·#/wrong-notebook 에서 복습.
 *  · 학생으로 로그인해 플레이하면 Firestore(`WrongNotebookEntry`)에도 함께 남겨,
 *    원장·선생님이 [학생 오답노트] 화면에서 학원 학생들의 오답을 볼 수 있다.
 *    (저장 실패는 조용히 넘어간다 — 게임은 계속된다)
 */
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { FIREBASE_ENABLED, getFbDb } from '@/api/firebase';

export const WRONG_NOTEBOOK_KEY = 'playon_wrong_notebook_v1';
export const WRONG_NOTEBOOK_EVENT = 'playon-wrong-notebook-changed';
export const WRONG_NOTEBOOK_COLLECTION = 'WrongNotebookEntry';
const MAX_ITEMS = 200;

/** 플레이온 문제 유형 · 게임 이름 → 사람이 읽는 이름 */
export const GAME_TYPE_LABELS = {
  WORD_TYPING: '단어 타이핑',
  SPELLING: '스펠링',
  GRAMMAR_FILL: '문법 빈칸',
  SENTENCE_ORDER: '문장 어순',
  SENTENCE_BUILD: '영작 문장',
  MULTIPLE_CHOICE: '단어 뜻',
  VISUAL_CHOICE: '그림 보고 고르기',
  CARD_MATCH: '카드 짝 찾기',
  LISTENING_CHOICE: '듣고 고르기',
  TIMED_CHOICE: '시간제한 퀴즈',
  SYNONYM_CHOICE: '유의어',
  CONTEXT_CHOICE: '문맥 어휘',
  PATTERN_BUILD: '패턴 문장',
  PATTERN_EXPAND: '문장 늘리기',
  MOCK_CHOICE: '모의고사',
  SPEAK_REPEAT: '따라 말하기',
  SPEED_CHOICE: '단어 빠르게',
  ESCAPE: '미로 방탈출',
  'GAME-001': '단어 타이핑',
  'GAME-002': '스펠링',
  'GAME-003': '문법 빈칸',
  'GAME-004': '문장 어순',
  'GAME-005': '영작 문장',
  'GAME-006': '단어 뜻',
  'GAME-007': '그림 보고 고르기',
  'GAME-008': '카드 짝 찾기',
  'GAME-009': '듣고 고르기',
  'GAME-010': '시간제한 퀴즈',
  'GAME-011': '유의어',
  'GAME-012': '문맥 어휘',
  'GAME-013': '패턴 문장',
  'GAME-014': '문장 어순',
  'GAME-015': '문장 늘리기',
  'GAME-016': '모의고사',
  'GAME-017': '따라 말하기',
  'GAME-018': '단어 빠르게',
};

export function gameTypeLabel(type) {
  return GAME_TYPE_LABELS[type] || type || '게임';
}

function clean(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** 게임마다 제각각인 오답 항목을 공통 형태로 바꾼다. */
export function normalizeWrongItem(raw, gameType = '') {
  if (!raw) return null;
  if (typeof raw === 'string') raw = { correct: raw, prompt: raw };
  const correct = clean(raw.correct ?? raw.correctAnswer ?? raw.correct_answer ?? raw.answer ?? raw.word ?? '');
  const userAnswer = clean(raw.userAnswer ?? raw.student_answer ?? raw.myAnswer ?? '') || '(무응답)';
  let prompt = clean(
    raw.prompt ?? raw.question_text ?? raw.question ?? raw.sentence ?? raw.ko ?? ''
  );
  if (!prompt) prompt = clean(raw.explanation ?? '');
  const explanation = clean(raw.explanation && raw.explanation !== prompt ? raw.explanation : '')
    || clean(raw.reason || '');
  const choices = Array.isArray(raw.choices)
    ? Array.from(new Set(raw.choices.map(clean).filter(Boolean)))
    : (Array.isArray(raw.options) ? Array.from(new Set(raw.options.map(clean).filter(Boolean))) : []);
  return {
    raw,
    key: clean(raw.key || ''),
    gameType: raw.gameType || gameType || '',
    prompt: prompt || '(문제 없음)',
    userAnswer,
    correct,
    explanation: explanation || '',
    emoji: raw.emoji || '📝',
    image: clean(raw.image || raw.image_url || ''),
    choices,
  };
}

function makeKey(item) {
  return `${item.gameType}::${item.prompt.toLowerCase()}::${item.correct.toLowerCase()}`;
}

/** 저장소를 못 쓰는 브라우저(사생활 모드)에서도 게임이 멈추지 않게 */
function readRaw() {
  try {
    return window.localStorage.getItem(WRONG_NOTEBOOK_KEY);
  } catch (e) {
    return null;
  }
}

function writeRaw(value) {
  try {
    window.localStorage.setItem(WRONG_NOTEBOOK_KEY, value);
    return true;
  } catch (e) {
    return false;
  }
}

export function loadWrongNotebook() {
  try {
    const raw = readRaw();
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((x) => x && x.key && x.prompt);
  } catch (e) {
    return [];
  }
}

function persist(items) {
  writeRaw(JSON.stringify(items.slice(0, MAX_ITEMS)));
  if (typeof window !== 'undefined') {
    try { window.dispatchEvent(new CustomEvent(WRONG_NOTEBOOK_EVENT)); } catch (e) { /* noop */ }
  }
}

/** 틀린 항목들을 누적 오답노트에 합친다. 같은 문제는 최신 답·시각으로 갱신. */
export function recordWrongAnswers(gameType, rawItems = []) {
  const incoming = (rawItems || []).map((r) => normalizeWrongItem(r, gameType)).filter(Boolean);
  if (incoming.length === 0) return loadWrongNotebook();
  const existing = loadWrongNotebook();
  const map = new Map(existing.map((it) => [it.key, it]));
  const now = Date.now();
  for (const it of incoming) {
    const key = makeKey(it);
    const prev = map.get(key);
    map.set(key, {
      key,
      gameType: it.gameType,
      prompt: it.prompt,
      userAnswer: it.userAnswer,
      correct: it.correct,
      explanation: it.explanation,
      emoji: it.emoji,
      image: it.image || prev?.image || '',
      choices: it.choices.length ? it.choices : (prev?.choices || []),
      createdAt: prev?.createdAt || now,
      lastAt: now,
      wrongCount: (prev?.wrongCount || 0) + 1,
    });
  }
  const merged = Array.from(map.values()).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  persist(merged);
  return merged;
}

export function removeWrongAnswer(key) {
  const next = loadWrongNotebook().filter((it) => it.key !== key);
  persist(next);
  return next;
}

export function clearWrongNotebook() {
  persist([]);
  return [];
}

/** 요약 숫자 — 게임 종료 화면·학생 오답노트 화면에서 쓴다. */
export function wrongNotebookStats(items = loadWrongNotebook()) {
  const byGame = {};
  for (const it of items) {
    const key = it.gameType || '기타';
    byGame[key] = (byGame[key] || 0) + 1;
  }
  return {
    total: items.length,
    games: Object.keys(byGame).length,
    byGame,
    latest: items[0]?.lastAt || 0,
  };
}

/* ── Firestore(학원 선생님 화면) ───────────────────────────────────────── */

function shortHash(text) {
  let h = 5381;
  const src = String(text || '');
  for (let i = 0; i < src.length; i += 1) {
    h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

/**
 * 학생이 틀린 문제를 학원 선생님 화면에도 남긴다.
 * (학생으로 로그인하지 않았거나 Firestore 가 꺼져 있으면 아무 일도 하지 않는다)
 */
export async function pushWrongAnswersRemote({
  academyId, studentId, studentName, className, gameCode, items = [],
} = {}) {
  if (!FIREBASE_ENABLED || !academyId || !studentId) return { ok: false, saved: 0 };
  const db = getFbDb();
  if (!db) return { ok: false, saved: 0 };
  const now = new Date().toISOString();
  let saved = 0;
  for (const raw of items) {
    const it = normalizeWrongItem(raw, gameCode);
    if (!it) continue;
    const key = makeKey(it);
    const id = `${studentId}__${shortHash(key)}`;
    try {
      await setDoc(doc(db, WRONG_NOTEBOOK_COLLECTION, id), {
        id,
        academy_id: academyId,
        student_id: studentId,
        student_name: studentName || '',
        class_name: className || '',
        game_code: gameCode || '',
        game_type: it.gameType || '',
        prompt: it.prompt,
        user_answer: it.userAnswer,
        correct_answer: it.correct,
        explanation: it.explanation,
        item_key: key,
        updated_at: now,
      }, { merge: true });
      saved += 1;
    } catch (e) {
      /* 저장 실패는 조용히 — 이 기기 오답노트는 이미 남았다 */
    }
  }
  return { ok: saved > 0, saved };
}

/** 학원 학생들의 오답노트 (원장·선생님 화면) — 학생별로 묶어 돌려준다. */
export async function listAcademyWrongNotebook(academyId) {
  if (!FIREBASE_ENABLED || !academyId) return { ok: false, students: [], entries: [] };
  const db = getFbDb();
  if (!db) return { ok: false, students: [], entries: [] };
  try {
    const snap = await getDocs(query(collection(db, WRONG_NOTEBOOK_COLLECTION), where('academy_id', '==', academyId)));
    const entries = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const map = new Map();
    for (const e of entries) {
      const key = e.student_id || 'unknown';
      if (!map.has(key)) {
        map.set(key, {
          student_id: key,
          student_name: e.student_name || '(이름 없음)',
          class_name: e.class_name || '',
          items: [],
        });
      }
      map.get(key).items.push(e);
    }
    const students = Array.from(map.values()).map((s) => {
      const byGame = {};
      for (const it of s.items) {
        const k = it.game_type || it.game_code || '기타';
        byGame[k] = (byGame[k] || 0) + 1;
      }
      return {
        ...s,
        total: s.items.length,
        byGame,
        latest: s.items.reduce((acc, it) => Math.max(acc, Date.parse(it.updated_at || 0) || 0), 0),
        items: s.items.sort((a, b) => (Date.parse(b.updated_at || 0) || 0) - (Date.parse(a.updated_at || 0) || 0)),
      };
    }).sort((a, b) => b.total - a.total);
    return { ok: true, students, entries };
  } catch (e) {
    return { ok: false, students: [], entries: [], error: e?.code || e?.message || String(e) };
  }
}

/** 선생님이 저장한 오답 한 건을 지운다(학생이 다시 맞혔을 때 정리용). */
export async function removeRemoteWrongEntry(id) {
  if (!FIREBASE_ENABLED || !id) return false;
  const db = getFbDb();
  if (!db) return false;
  try {
    const { deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(db, WRONG_NOTEBOOK_COLLECTION, id));
    return true;
  } catch (e) {
    return false;
  }
}
