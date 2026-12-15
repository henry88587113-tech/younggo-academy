/**
 * worksheetData.js — 시험지·QR 생성기가 쓰는 내장 사전과 예문.
 *
 * 0원·오프라인 원칙: 무료 AI가 안 되거나 한도(429)에 걸려도 문제를 만들 수 있어야 하므로
 * 이미 플레이온 문제은행에 들어 있는 단어(en·ko)와 문장(en·ko)을 그대로 사전으로 쓴다.
 * 새 단어를 넣을 필요가 있으면 문제은행 데이터 파일에 넣으면 여기에도 자동으로 반영된다.
 */
import ELEMENTARY from '../data/questionBank/elementary.js';
import MIDDLE from '../data/questionBank/middle.js';
import HIGH from '../data/questionBank/high.js';
import SUNEUNG from '../data/questionBank/suneung.js';
import TEXTBOOK_ELEMENTARY from '../data/questionBank/textbookElementary.js';
import TEXTBOOK_SUNEUNG from '../data/questionBank/textbookSuneung.js';

const SOURCES = [
  { level: '초등', data: ELEMENTARY },
  { level: '초등', data: TEXTBOOK_ELEMENTARY },
  { level: '중등', data: MIDDLE },
  { level: '고등', data: HIGH },
  { level: '수능', data: SUNEUNG },
  { level: '수능', data: TEXTBOOK_SUNEUNG },
];

/** en(소문자) → { ko, level } */
export const WORD_DICT = new Map();
/** 뜻 → en (보기 만들 때 중복 뜻 방지) */
export const MEANING_TO_WORD = new Map();
/** 뜻 → 레벨(초등·중등·고등·수능) — 보기 난이도를 맞출 때 쓴다 */
export const MEANING_LEVEL = new Map();
/** 예문 { en, ko, level } — 문장 배열 문제 재료 */
export const EXAMPLE_SENTENCES = [];

for (const { level, data } of SOURCES) {
  for (const w of data.words || []) {
    if (!w || !w.en) continue;
    const key = String(w.en).trim().toLowerCase();
    if (!WORD_DICT.has(key)) WORD_DICT.set(key, { ko: String(w.ko || '').trim(), level });
    if (w.ko && !MEANING_TO_WORD.has(String(w.ko).trim())) {
      MEANING_TO_WORD.set(String(w.ko).trim(), key);
      MEANING_LEVEL.set(String(w.ko).trim(), level);
    }
  }
  for (const s of data.sentences || []) {
    const en = String(s.en || '').trim();
    if (!en) continue;
    const words = en.split(/\s+/);
    if (words.length < 4 || words.length > 12) continue;
    EXAMPLE_SENTENCES.push({ en, ko: String(s.ko || '').trim(), level });
  }
}

/** 뜻을 아는 단어 수 (화면 안내용) */
export const DICT_SIZE = WORD_DICT.size;

/** 문제에서 빼야 하는 기능어 */
export const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those', 'there', 'their',
  'they', 'them', 'we', 'us', 'our', 'you', 'your', 'he', 'she', 'it', 'its', 'his', 'her', 'i', 'my', 'me',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'has', 'have', 'had', 'will',
  'would', 'can', 'could', 'may', 'might', 'must', 'should', 'not', 'no', 'so', 'as', 'at', 'by', 'for', 'from',
  'in', 'into', 'of', 'on', 'onto', 'to', 'with', 'without', 'about', 'over', 'under', 'when', 'while', 'who',
  'what', 'which', 'how', 'why', 'where', 'all', 'any', 'some', 'more', 'most', 'much', 'many', 'very', 'also',
  'just', 'only', 'even', 'still', 'such', 'one', 'two', 'people', 'often', 'always', 'never', 'sometimes',
  'several', 'lots', 'lot', 'few', 'less', 'least', 'own', 'same', 'other', 'another', 'each', 'every', 'both',
  'either', 'neither', 'enough', 'rather', 'quite', 'almost', 'around', 'yet', 'ever', 'once', 'twice', 'too',
  'much', 'more', 'most', 'many', 'away', 'back', 'down', 'here', 'now', 'then', 'them', 'made', 'make', 'like',
  'come', 'gone', 'well', 'really', 'things', 'thing', 'part', 'kind', 'sort', 'way', 'ways', 'time', 'times',
]);

export function lookupMeaning(word, options = {}) {
  const key = String(word || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
  if (!key) return '';
  const hit = WORD_DICT.get(key);
  if (hit && hit.ko) return hit.ko;
  // 시험지 어휘 문제는 '원형 그대로' 뜻이 있을 때만 쓴다(예: parking → 공원 같은 오역 방지)
  if (options.exact) return '';
  // 복수형·과거형 등 간단한 변형도 찾아본다
  const stems = [key.replace(/ies$/, 'y'), key.replace(/es$/, ''), key.replace(/s$/, ''), key.replace(/ed$/, ''), key.replace(/ing$/, '')];
  for (const stem of stems) {
    if (stem === key || !stem) continue;
    const found = WORD_DICT.get(stem);
    if (found && found.ko) return found.ko;
  }
  return '';
}
