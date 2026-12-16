/**
 * questionSetParse.js — 교사·원장 '문제 업로드' 입력 해석 (순수 함수)
 *
 * 성헌님 지시(2026-12-16): "교사가 문제를 올리면 학원 학습게임·방탈출에 바로 출제되게."
 *
 * 이 파일은 화면·검사 스크립트가 함께 쓰는 **해석 규칙 한 곳**이다.
 *  · 붙여넣기: `문제 | 정답 | 오답1 | 오답2 | 오답3` 또는 `영어 | 뜻` (탭·파이프·쉼표·두 칸 이상 공백)
 *  · 파일: CSV(따옴표·줄바꿈 허용) / 엑셀(.xlsx → xlsxLite.js 가 표로 바꿔 준다)
 *  · 머리글(문제·정답·보기·뜻·영어 …)이 있으면 이름으로 열을 찾고, 없으면 순서로 읽는다.
 *
 * 만든 문항(row)의 공통 모양:
 *   { id, kind: 'mc' | 'vocab', prompt, answer, options: string[], en, ko, explanation }
 *   - kind 'mc'   : 문제·정답·보기가 그대로 있는 문항
 *   - kind 'vocab': 영어 단어와 우리말 뜻 짝 (게임에 맞춰 4지선다·타이핑으로 바꿔 쓴다)
 */

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;

const HEADER = {
  prompt: /^(문제|질문|문항|문제내용|question|prompt)$/i,
  answer: /^(정답|답|정답텍스트|answer)$/i,
  option: /^(오답|보기|선택지|option|distractor)\s*([1-4])?$/i,
  en: /^(영어|영단어|단어|english|word|en)$/i,
  ko: /^(뜻|의미|한글|우리말|해석|meaning|korean|ko)$/i,
  explanation: /^(해설|설명|풀이|explanation|note)$/i,
};

export const PASTE_PLACEHOLDER = `사과 | apple | banana | grape | melon
학교 | school | house | park | bank

또는 단어장처럼:
apple | 사과
school | 학교`;

/** 받은 글에서 보이지 않는 문자(BOM·폭 없는 공백)를 걷어 낸다 */
export function cleanCell(value) {
  return String(value == null ? '' : value)
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();
}

/**
 * CSV 본문 → 표(행 배열). 따옴표 안의 쉼표·줄바꿈을 지킨다. (RFC4180 축소판)
 * @returns {string[][]}
 */
export function parseCsvText(text) {
  const src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; } else { quoted = false; }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell.trim() === '') { quoted = true; continue; }
    if (ch === ',') { row.push(cell); cell = ''; continue; }
    if (ch === '\r') continue;
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows.map((r) => r.map(cleanCell));
}

/** 한 줄을 칸으로 나눈다 — 탭 > 파이프 > 세미콜론 > 두 칸 이상 공백 > 쉼표 순서 */
export function splitLine(line) {
  const text = String(line == null ? '' : line);
  if (text.includes('\t')) return text.split('\t');
  if (text.includes('|')) return text.split('|');
  if (text.includes('｜')) return text.split('｜');
  if (/\s{2,}/.test(text.trim())) return text.split(/\s{2,}/);
  if (text.includes(';')) return text.split(';');
  if (text.includes(',')) return text.split(',');
  return [text];
}

/** 붙여넣은 글 → 표 */
export function parsePastedText(text) {
  const lines = String(text == null ? '' : text).split(/\r?\n/);
  return lines.map((line) => splitLine(line).map(cleanCell));
}

function headerKind(cell) {
  const value = cleanCell(cell);
  if (!value) return '';
  for (const [kind, pattern] of Object.entries(HEADER)) {
    const hit = pattern.exec(value);
    if (hit) return { kind, index: hit[2] ? Number(hit[2]) : 0 };
  }
  return '';
}

/** 첫 줄이 머리글인지 — '정답' 또는 '문제+뜻/영어' 이름이 있으면 머리글로 본다 */
export function detectHeader(table) {
  const first = (table || []).find((row) => row && row.some((c) => cleanCell(c)));
  if (!first) return null;
  const map = { prompt: -1, answer: -1, options: [null, null, null, null], en: -1, ko: -1, explanation: -1 };
  let named = 0;
  first.forEach((cell, index) => {
    const hit = headerKind(cell);
    if (!hit) return;
    named += 1;
    if (hit.kind === 'option') {
      const slot = Math.min(3, Math.max(0, (hit.index || map.options.filter(Boolean).length + 1) - 1));
      map.options[slot] = index;
      return;
    }
    map[hit.kind] = index;
  });
  if (!named) return null;
  if (map.answer < 0 && map.ko < 0 && map.en < 0) return null;
  return map;
}

function pick(row, index) {
  if (index == null || index < 0) return '';
  return cleanCell(row[index]);
}

/** 영어/뜻 방향 판별 — 한글이 섞인 쪽이 뜻, 라틴 글자 쪽이 영어 */
function asVocab(a, b) {
  const left = cleanCell(a);
  const right = cleanCell(b);
  if (!left || !right) return null;
  const leftKo = HANGUL.test(left);
  const rightKo = HANGUL.test(right);
  if (leftKo === rightKo) {
    // 둘 다 한글이거나 둘 다 라틴 → 첫 칸을 영어로 본다
    return { en: left, ko: right };
  }
  return leftKo ? { en: right, ko: left } : { en: left, ko: right };
}

function uniqueOptions(answer, options) {
  const out = [];
  const seen = new Set();
  const push = (value) => {
    const text = cleanCell(value);
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(text);
  };
  push(answer);
  (options || []).forEach(push);
  return out;
}

function makeItem(fields) {
  const prompt = cleanCell(fields.prompt);
  const answer = cleanCell(fields.answer);
  const explanation = cleanCell(fields.explanation);
  const options = uniqueOptions(answer, fields.options || []);
  if (fields.kind === 'vocab') {
    const en = cleanCell(fields.en);
    const ko = cleanCell(fields.ko);
    if (!en || !ko) return null;
    return { kind: 'vocab', prompt: ko, answer: en, options: [], en, ko, explanation };
  }
  if (!prompt || !answer) return null;
  return { kind: 'mc', prompt, answer, options, en: '', ko: '', explanation };
}

/**
 * 표 → 문항 목록. 머리글이 있으면 이름으로, 없으면 순서로 읽는다.
 * @returns {{items: object[], errors: {line:number, message:string}[], headerFound: boolean, skipped:number}}
 */
export function tableToItems(table) {
  const rows = Array.isArray(table) ? table : [];
  const errors = [];
  const items = [];
  const header = detectHeader(rows);
  let started = header ? 1 : 0;

  for (let i = started; i < rows.length; i += 1) {
    const row = rows[i] || [];
    const cells = row.map(cleanCell);
    if (!cells.some(Boolean)) { continue; } // 빈 줄
    let item = null;
    if (header) {
      const options = header.options.map((idx) => pick(row, idx));
      const ko = pick(row, header.ko);
      const en = pick(row, header.en);
      const answer = pick(row, header.answer);
      const prompt = pick(row, header.prompt);
      if (en || (ko && !prompt && !answer)) {
        const vocab = asVocab(en || answer, ko || answer);
        if (vocab) item = makeItem({ kind: 'vocab', ...vocab, explanation: pick(row, header.explanation) });
      }
      if (!item && (prompt || answer)) {
        item = makeItem({
          kind: 'mc',
          prompt: prompt || (en ? `${en}의 뜻은?` : ''),
          answer: answer || ko,
          options,
          explanation: pick(row, header.explanation),
        });
      }
    } else {
      const filled = cells.filter(Boolean);
      if (filled.length === 2) {
        const vocab = asVocab(cells[0], cells[1]);
        if (vocab) item = makeItem({ kind: 'vocab', ...vocab });
      } else if (filled.length >= 3) {
        item = makeItem({
          kind: 'mc',
          prompt: cells[0],
          answer: cells[1],
          options: cells.slice(2),
        });
      }
    }
    if (!item) {
      errors.push({ line: i + 1, message: cells.length === 1 ? '한 칸만 있어요 — 문제와 정답을 나눠 주세요.' : '문제·정답을 읽지 못했어요.' });
      continue;
    }
    items.push({ ...item, line: i + 1 });
  }

  return { items, errors, headerFound: !!header, skipped: 0 };
}

/** 같은 문제·정답이 두 번 들어오면 한 번만 남긴다 (줄 번호는 처음 것) */
export function dedupeItems(items) {
  const seen = new Set();
  const out = [];
  for (const item of items || []) {
    if (!item) continue;
    const key = `${item.prompt}\u0001${item.answer}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** 문항에 id 를 붙인다 — 게임·방탈출이 문항을 구분하는 데 쓴다 */
export function withIds(items, prefix = 'u') {
  return (items || []).map((item, index) => ({ ...item, id: `${prefix}${index + 1}` }));
}

export const SAMPLE_MC_ROWS = [
  ['문제', '정답', '오답1', '오답2', '오답3'],
  ['사과', 'apple', 'banana', 'grape', 'melon'],
  ['학교', 'school', 'house', 'park', 'bank'],
  ['행복한', 'happy', 'angry', 'tired', 'hungry'],
];

export const SAMPLE_WORD_ROWS = [
  ['영어', '뜻'],
  ['apple', '사과'],
  ['school', '학교'],
  ['happy', '행복한'],
  ['teacher', '선생님'],
];

function csvEscape(value) {
  const text = String(value == null ? '' : value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 샘플 양식(엑셀에서 바로 열리는 CSV). kind: 'mc' | 'words' */
export function buildSampleCsv(kind = 'mc') {
  const rows = kind === 'words' ? SAMPLE_WORD_ROWS : SAMPLE_MC_ROWS;
  return rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
}

/** 게임·방탈출이 쓰는 문항 수 요약 (화면 안내용) */
export function itemStats(items) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  const mc = list.filter((item) => item.kind === 'mc').length;
  const vocab = list.filter((item) => item.kind === 'vocab').length;
  // 그림책·교재 사진에서 만든 문항 (2026-12-16)
  const picture = list.filter((item) => item.kind === 'picture').length;
  const choiceable = list.filter((item) => (item.kind === 'mc' || item.kind === 'picture'
    ? (Array.isArray(item.options) ? item.options.length >= 2 : false)
    : true)).length;
  const sentences = list.filter((item) => /[A-Za-z]/.test(item.answer || '') && String(item.answer).trim().split(/\s+/).length >= 2).length;
  return { total: list.length, mc, vocab, picture, choiceable, sentences };
}
