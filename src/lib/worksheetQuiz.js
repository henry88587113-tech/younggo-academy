/**
 * worksheetQuiz.js — 시험지에 찍히는 QR 링크 만들기 / 읽기.
 *
 * 인쇄물의 QR 은 학생 폰에서 '로그인 없이' 열려야 하므로 서버에 저장하지 않고
 * 링크 안에 문제를 직접 담는다(URL 파라미터). 서버 저장이 없으니 개인정보·교재 유출 걱정도 없다.
 *
 * 링크 모양:  https://.../younggo-academy/#/quiz-qr?d=<압축문자열>
 *
 * 압축문자열(디코드 후)
 *   Q1|<제목>|<문항수>~<문항>~<문항>...      ← 시험지에 나온 문항을 그대로 담는 형태
 *   R1|<mode>|<seed>|<count>|<types>|<제목>~<입력글>   ← 긴 지문일 때: 같은 입력·seed로 다시 생성
 * 문항 표기
 *   m|<type>|<질문>|<보기;보기;보기>|<정답번호>|<해설>
 *   o|<질문>|<단어;단어>|<정답문장>|<해설>
 *   p|<en:ko;en:ko>
 *   s|<질문>|<힌트>|<정답>|<해설>
 */
import { withBase } from './appPath.js';
import { buildWorksheet } from './worksheetGenerate.js';

const MAX_B64 = 780; // 이 길이를 넘으면 QR 이 너무 촘촘해져 종이에서 잘 안 읽힌다(인쇄 40mm 기준)

const enc = (s) => String(s == null ? '' : s)
  .replace(/\|/g, '/')
  .replace(/~/g, '-')
  .replace(/;/g, ',')
  .replace(/:/g, '·')
  .replace(/\r?\n/g, '¶')
  .trim();

const dec = (s) => String(s || '').replace(/¶/g, '\n');

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  let out;
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    out = new TextDecoder().decode(bytes);
  } else {
    out = Buffer.from(padded, 'base64').toString('utf8');
  }
  return out;
}

export function encodeItem(item) {
  if (!item) return '';
  if (item.kind === 'match') {
    return `p|${(item.pairs || []).map((p) => `${enc(p.en)}:${enc(p.ko)}`).join(';')}`;
  }
  if (item.kind === 'order') {
    return `o|${enc(item.prompt)}|${(item.words || []).map(enc).join(';')}|${enc(item.answer)}|${enc(item.explanation)}`;
  }
  if (item.kind === 'spell') {
    return `s|${enc(item.prompt)}|${enc(item.hint)}|${enc(item.answer)}|${enc(item.explanation)}`;
  }
  // 해설은 QR 용량을 많이 먹는다 — 짧은 해설만 담고, 긴 해설은 종이 정답지에 둔다
  const shortExpl = String(item.explanation || '').length <= 48 ? item.explanation : '';
  const ctx = enc(itemContext(item));
  return `m|${enc(item.typeLabel || '')}|${enc(item.prompt)}|${(item.options || []).map(enc).join(';')}|${item.answerIndex}|${enc(shortExpl)}|${ctx}`;
}

export function decodeItem(raw) {
  const parts = String(raw || '').split('|');
  const kind = parts[0];
  if (kind === 'p') {
    const pairs = (parts[1] || '').split(';').filter(Boolean).map((pair) => {
      const [en, ko] = pair.split(':');
      return { en: dec(en), ko: dec(ko || '') };
    });
    if (pairs.length < 2) return null;
    return { kind: 'match', typeLabel: '단어 뜻 매칭', prompt: '다음 단어와 뜻을 연결하세요.', pairs };
  }
  if (kind === 'o') {
    const words = (parts[2] || '').split(';').filter(Boolean).map(dec);
    if (words.length < 2) return null;
    return { kind: 'order', typeLabel: '문장 배열', prompt: dec(parts[1]), words, answer: dec(parts[3]), explanation: dec(parts[4]) };
  }
  if (kind === 's') {
    if (!parts[3]) return null;
    return { kind: 'spell', typeLabel: '빈칸 채우기', prompt: dec(parts[1]), hint: dec(parts[2]), answer: dec(parts[3]), explanation: dec(parts[4]) };
  }
  if (kind === 'm') {
    const options = (parts[3] || '').split(';').filter(Boolean).map(dec);
    const answerIndex = Number(parts[4]);
    if (options.length < 2 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) return null;
    return {
      kind: 'mc',
      typeLabel: dec(parts[1]),
      prompt: dec(parts[2]),
      options,
      answerIndex,
      explanation: dec(parts[5]),
      passage: dec(parts[6]),
    };
  }
  return null;
}

/** 폰 화면에서도 문제가 성립하도록 '문제에 필요한 만큼'의 지문만 잘라 담는다 */
export function itemContext(item) {
  if (!item) return '';
  const passage = String(item.passage || '');
  if (!passage) return '';
  const sentences = passage.split(/(?<=[.!?])\s+/);
  if (item.typeId === 'blank') {
    const hit = sentences.find((s) => s.includes('________'));
    return hit ? hit.trim() : '';
  }
  if (item.typeId === 'grammar') {
    const hit = sentences.find((s) => s.includes('[['));
    return hit ? hit.trim() : '';
  }
  if (item.typeId === 'order') {
    // (A)(B)(C) 로 늘어놓은 세 문장은 그대로 보여 줘야 폰에서도 풀 수 있다
    const block = passage.trim();
    return block.length <= 340 ? block : '';
  }
  return '';
}

/** QR에 담을 만한(폰이 혼자 풀 수 있는) 문항인지 */
function isSelfContained(item) {
  if (item.kind !== 'mc') return true;
  // 어법 5곳 밑줄형은 지문 전체가 있어야 풀 수 있다 → 제외
  if (item.typeId === 'grammar') {
    const marks = (String(item.passage || '').match(/\[\[/g) || []).length;
    if (marks > 1) return false;
  }
  return Boolean(itemContext(item));
}

export function encodeItemsPayload({ title, items }) {
  const body = items.map(encodeItem).filter(Boolean).join('~');
  return `Q1|${enc(title)}|${items.length}~${body}`;
}

export function encodeRegenPayload({ mode, seed, count, types, title, text }) {
  return `R1|${mode}|${seed}|${count}|${(types || []).join(',')}|${enc(title)}~${text}`;
}

/**
 * @returns {{url:string, payload:string, kind:'items'|'regen', itemCount:number, truncated:boolean, bytes:number}}
 */
export function buildQuizLink({ mode, title, text, words, types, count, seed, items }) {
  // QR 은 폰 카메라로 찍으므로 반드시 '전체 주소'(https://...) 여야 한다. 경로만 넣으면 열리지 않는다.
  const origin = typeof window !== 'undefined' && window.location && window.location.origin ? window.location.origin : '';
  const base = `${origin}${withBase('/quiz-qr')}`;
  const usable = (items || []).filter((it) => it && it.kind);

  // 1) 시험지 문항을 그대로 담아 본다 — 짧은 문항부터 채워 넣고, 순서는 시험지 순서로 되돌린다
  if (usable.length) {
    const bySize = usable
      .map((item, index) => ({ item, index, size: encodeItem(item).length, self: isSelfContained(item) ? 0 : 1 }))
      // 폰에서 혼자 풀 수 있는 문항(단어·철자·배열·빈칸·어법)을 먼저 담고, 그다음 짧은 순서로
      .sort((a, b) => a.self - b.self || a.size - b.size);
    const chosen = [];
    let payload = '';
    for (const entry of bySize) {
      // 폰에서 혼자 풀 수 없는 문항(지문 전체가 필요한 주제·삽입)은 다른 문항이 하나라도 있으면 넣지 않는다.
      if (entry.self === 1 && chosen.some((c) => c.self === 0)) continue;
      const trial = [...chosen, entry].sort((a, b) => a.index - b.index);
      const trialPayload = encodeItemsPayload({ title, items: trial.map((c) => c.item) });
      if (toBase64Url(trialPayload).length > MAX_B64) continue;
      chosen.push(entry);
      payload = trialPayload;
    }
    if (chosen.length >= 2) {
      const ordered = chosen.sort((a, b) => a.index - b.index).map((c) => c.item);
      const finalPayload = encodeItemsPayload({ title, items: ordered });
      const b64 = toBase64Url(finalPayload);
      const itemsCandidate = {
        url: `${base}?d=${b64}`,
        payload: finalPayload,
        kind: 'items',
        itemCount: ordered.length,
        truncated: ordered.length < usable.length,
        bytes: b64.length,
      };
      // 단어장처럼 입력이 짧으면 '다시 만들기' 쪽이 더 많은 문항을 담는다 → 더 많은 쪽을 고른다
      const regenPayload = encodeRegenPayload({ mode, seed, count, types, title, text });
      const regenB64 = toBase64Url(regenPayload);
      if (regenB64.length <= MAX_B64 && count > ordered.length + 1) {
        return {
          url: `${base}?d=${regenB64}`,
          payload: regenPayload,
          kind: 'regen',
          itemCount: count,
          truncated: false,
          bytes: regenB64.length,
        };
      }
      return itemsCandidate;
    }
  }

  // 2) 문항이 너무 길면 같은 입력·seed 로 학생 화면에서 다시 만들게 한다
  const regen = encodeRegenPayload({ mode, seed, count, types, title, text });
  const b64 = toBase64Url(regen);
  return {
    url: `${base}?d=${b64}`,
    payload: regen,
    kind: 'regen',
    itemCount: count,
    truncated: false,
    bytes: b64.length,
  };
}

/** QR 안의 문자열 → 학생 화면이 바로 그릴 수 있는 문항 목록 */
export function decodeQuizPayload(payload) {
  const raw = String(payload || '');
  if (!raw) return null;
  if (raw.startsWith('R1|')) {
    const cut = raw.indexOf('~');
    const header = cut >= 0 ? raw.slice(0, cut) : raw;
    const text = cut >= 0 ? raw.slice(cut + 1) : '';
    const parts = header.split('|');
    const mode = parts[1] === 'words' ? 'words' : 'passage';
    const seed = Number(parts[2]) || 1;
    const count = Number(parts[3]) || 8;
    const types = String(parts[4] || '').split(',').filter(Boolean);
    const title = dec(parts[5]);
    return { kind: 'regen', mode, seed, count, types, title, text: String(text).trim() };
  }
  if (raw.startsWith('Q1|')) {
    const cut = raw.indexOf('~');
    const header = cut >= 0 ? raw.slice(0, cut) : raw;
    const body = cut >= 0 ? raw.slice(cut + 1) : '';
    const parts = header.split('|');
    const title = dec(parts[1]);
    const items = body.split('~').map(decodeItem).filter(Boolean);
    return { kind: 'items', title, items };
  }
  return null;
}

/** 재생성 모드일 때 학생 화면에서 문항을 다시 만든다 */
export function rebuildRegenQuiz(data) {
  if (!data || data.kind !== 'regen') return [];
  const words = [];
  const sentences = [];
  if (data.mode === 'words') {
    for (const line of String(data.text || '').split('\n')) {
      const m = line.match(/^\s*([A-Za-z][A-Za-z'’\- ]{0,32}?)\s*(?:[-–—:=,\t]|\s{2,}|\s(?=[가-힣]))\s*(.+?)\s*$/);
      if (m) words.push({ en: m[1].trim(), ko: m[2].trim(), koSource: 'input' });
      else if (/^[A-Za-z][A-Za-z'’\-]{0,24}$/.test(line.trim())) words.push({ en: line.trim(), ko: '', koSource: 'none' });
    }
  } else {
    sentences.push(...String(data.text || '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean));
  }
  const { items } = buildWorksheet({
    mode: data.mode,
    sentences,
    words,
    types: data.types,
    count: data.count,
    seed: data.seed,
  });
  return items;
}

/** 화면 표시용: base64 문자열을 사람이 옮겨 적기 좋은 짧은 코드로 보여 준다 */
export function shortCodeFromUrl(url) {
  const m = String(url || '').match(/[?&]d=([^&]+)/);
  return m ? `${m[1].slice(0, 10)}…` : '';
}

export { toBase64Url, fromBase64Url };
