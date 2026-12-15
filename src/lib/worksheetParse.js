/**
 * worksheetParse.js — 원장님이 붙여 넣은 글을 읽어 '단어장'인지 '지문'인지 판별한다.
 *
 * 받아 주는 모양
 *  1) 단어장   apple - 사과 / apple : 사과 / apple, 사과 / apple<탭>사과 / apple
 *  2) 지문     수능·모의고사·내신 본문 (여러 문장)
 *
 * 지문을 문장으로 나눠 두면 빈칸·순서·삽입 문제를 만들 수 있고,
 * 단어장은 en/ko 쌍으로 나눠 뜻 맞추기·철자 채우기에 쓴다.
 */
import { lookupMeaning } from './worksheetData.js';
import { STOPWORDS } from './worksheetData.js';

const WORD_LINE = /^\s*([A-Za-z][A-Za-z'’\- ]{0,32}?)\s*(?:[-–—:=,\t]|\s{2,}|\s(?=[가-힣]))\s*(.+?)\s*$/;
const BARE_EN_WORD = /^[A-Za-z][A-Za-z'’\-]{0,24}$/;

export function splitSentences(text) {
  const clean = String(text || '')
    .replace(/\r/g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const rough = clean
    .replace(/([.!?])\s+(?=[A-Z"'“(\[])/g, '$1\u0000')
    .split('\u0000');
  const out = [];
  for (const piece of rough) {
    const s = piece.trim();
    if (!s) continue;
    // 너무 짧은 조각은 앞 문장에 붙인다 (예: "e.g." 뒤에서 갈라진 경우)
    if (out.length && s.split(/\s+/).length <= 2) out[out.length - 1] = `${out[out.length - 1]} ${s}`;
    else out.push(s);
  }
  return out;
}

function parseWordLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const m = trimmed.match(WORD_LINE);
  if (m) {
    const en = m[1].trim().replace(/\s+/g, ' ');
    const ko = m[2].trim();
    if (en && ko && en.split(/\s+/).length <= 4) return { en, ko };
  }
  if (BARE_EN_WORD.test(trimmed)) return { en: trimmed, ko: '' };
  return null;
}

/**
 * @param {string} raw
 * @returns {{
 *   mode: 'words'|'passage'|'empty',
 *   text: string,
 *   words: Array<{ en: string, ko: string, koSource: 'input'|'dictionary'|'none' }>,
 *   sentences: string[],
 *   warnings: string[],
 * }}
 */
export function parseWorksheetInput(raw) {
  const text = String(raw || '').replace(/\r/g, '').trim();
  if (!text) return { mode: 'empty', text: '', words: [], sentences: [], warnings: [] };

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const warnings = [];

  // 한 줄에 쉼표로 죽 나열한 단어장도 받아 준다: "apple, banana, school"
  const commaList = lines.length === 1 && text.includes(',');
  if (commaList) {
    const tokens = text.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
    const allWords = tokens.every((t) => BARE_EN_WORD.test(t));
    if (allWords && tokens.length >= 3) {
      return {
        mode: 'words',
        text,
        words: tokens.map((en) => toWord(en, '')),
        sentences: [],
        warnings,
      };
    }
  }

  const parsed = lines.map(parseWordLine);
  const wordLines = parsed.filter(Boolean);
  const looksLikeWords = wordLines.length >= 2 && wordLines.length >= Math.ceil(lines.length * 0.6);

  if (looksLikeWords) {
    const words = [];
    const seen = new Set();
    for (const w of wordLines) {
      const key = w.en.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      words.push(toWord(w.en, w.ko));
    }
    const noMeaning = words.filter((w) => w.koSource === 'none').length;
    if (noMeaning) warnings.push(`뜻이 없는 단어 ${noMeaning}개는 사전·AI로 채웁니다.`);
    return { mode: 'words', text, words, sentences: [], warnings };
  }

  const sentences = splitSentences(text);
  if (sentences.length < 2) warnings.push('지문이 한 문장뿐이라 빈칸·순서·삽입 문제는 만들 수 없습니다. 지문을 조금 더 넣어 주세요.');
  return { mode: 'passage', text, words: [], sentences, warnings };
}

function toWord(en, ko) {
  const cleanEn = String(en || '').trim();
  const cleanKo = String(ko || '').trim();
  if (cleanKo) return { en: cleanEn, ko: cleanKo, koSource: 'input' };
  const fromDict = lookupMeaning(cleanEn);
  if (fromDict) return { en: cleanEn, ko: fromDict, koSource: 'dictionary' };
  return { en: cleanEn, ko: '', koSource: 'none' };
}

/** 지문에서 핵심 단어(내용어)를 많이 나온 순서로 뽑는다 */
export function extractKeywords(sentences, limit = 8) {
  const counts = new Map();
  for (const sentence of sentences) {
    const tokens = String(sentence).toLowerCase().match(/[a-z][a-z'-]{2,}/g) || [];
    for (const token of tokens) {
      if (STOPWORDS.has(token)) continue;
      if (token.length < 4) continue;
      counts.set(token, (counts.get(token) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([word]) => word);
}
