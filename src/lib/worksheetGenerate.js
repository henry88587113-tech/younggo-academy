/**
 * worksheetGenerate.js — 0원 내장 생성기 (LLM 없이도 항상 동작).
 *
 * 원장님이 넣은 지문·단어만으로 수능 5대 유형(주제·어법·빈칸·순서·삽입)과
 * 초중등 단어 유형(뜻 매칭·철자 채우기·문장 배열·4지선다)을 만든다.
 *
 * 원칙
 *  · 같은 입력 + 같은 seed + 같은 유형 → 언제나 같은 문제. (QR 복습게임이 종이 시험지와 같아야 하므로)
 *  · 보기 안에 정답이 정확히 1개, 보기끼리 중복 없음. (qa-gate 가 이 규칙을 검사한다)
 *  · 지어낸 사실을 넣지 않는다 — 보기·해설은 지문과 내장 사전에서만 나온다.
 */
import { STOPWORDS, lookupMeaning, WORD_DICT, MEANING_TO_WORD, MEANING_LEVEL, EXAMPLE_SENTENCES } from './worksheetData.js';

export const PASSAGE_TYPES = [
  { id: 'topic', label: '주제·요지', group: 'passage' },
  { id: 'grammar', label: '어법·어휘(밑줄)', group: 'passage' },
  { id: 'blank', label: '빈칸 추론', group: 'passage' },
  { id: 'order', label: '문장 순서 배열(A-B-C)', group: 'passage' },
  { id: 'insert', label: '문장 삽입', group: 'passage' },
];

export const WORD_TYPES = [
  { id: 'match', label: '단어 뜻 매칭', group: 'words' },
  { id: 'spell', label: '빈칸 채우기', group: 'words' },
  { id: 'arrange', label: '문장 배열', group: 'words' },
  { id: 'meaning', label: '4지선다', group: 'words' },
];

export const ALL_TYPES = [...PASSAGE_TYPES, ...WORD_TYPES];
export const typeLabel = (id) => (ALL_TYPES.find((t) => t.id === id) || {}).label || id;

/** seed 고정 난수 (같은 seed → 같은 문제) */
export function makeRng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return function rng() {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}
function uniq(arr) {
  return [...new Set(arr.map((v) => String(v).trim()))];
}

const OPTION_LABELS = ['①', '②', '③', '④', '⑤'];

/** 한 문장에서 내용어(문제 재료)만 뽑는다 */
function contentWords(sentence) {
  const tokens = String(sentence).match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
  return tokens.filter((t) => !STOPWORDS.has(t.toLowerCase()) && t.length >= 4);
}

function cap(sentence) {
  const s = String(sentence || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ── 수능형 ────────────────────────────────────────────────────────────────

const TOPIC_DISTRACTORS = [
  'The passage argues that {a} is a temporary trend that will soon disappear.',
  '{a} is mainly a matter of personal taste, not of public concern.',
  'There is no clear way to measure the effects of {a}.',
  'The passage explains why {a} should be ignored when making decisions.',
  'The passage compares {a} in the past with {a} in other countries.',
  'The passage claims that {a} has no connection to everyday life.',
];

function buildTopic(sentences, rng) {
  const keyWords = [];
  for (const s of sentences) for (const w of contentWords(s)) keyWords.push(w.toLowerCase());
  const a = keyWords[0] || 'the topic';

  // 요지는 결론 문장(마지막)이 가장 흔하다. 없으면 핵심어가 많은 문장.
  const claim = sentences[sentences.length - 1];
  const correct = cap(claim);

  // 보기 품질: 같은 글의 다른 문장(세부 내용)을 오답으로 쓰면 '주제 vs 세부'를 가르는 진짜 문제가 된다.
  const otherSentences = sentences
    .filter((s) => s !== claim && s.split(/\s+/).length >= 5)
    .map((s) => cap(s))
    .filter((s) => s.toLowerCase() !== correct.toLowerCase());
  const fromPassage = shuffle(otherSentences, rng).slice(0, 2);
  const fromTemplates = shuffle(TOPIC_DISTRACTORS, rng).map((tpl) => tpl.replace(/\{a\}/g, a));
  const distractorPool = uniq([...fromPassage, ...fromTemplates])
    .filter((t) => t.toLowerCase() !== correct.toLowerCase())
    .slice(0, 4);

  const options = shuffle([correct, ...distractorPool], rng);
  return {
    kind: 'mc',
    typeId: 'topic',
    prompt: '다음 글의 주제로 가장 적절한 것은?',
    passage: sentences.join(' '),
    options,
    answerIndex: options.indexOf(correct),
    explanation: `글의 결론 문장이 "${correct}"입니다. 나머지 보기는 지문에 없는 내용을 다룹니다.`,
  };
}

function buildGrammar(sentences, rng) {
  // 내장 생성기는 '문장을 문법적으로 분석'하지 않는다(틀린 문제를 만들 위험).
  // 대신 같은 유형 이름의 '어휘' 문제를 만든다 — 밑줄 친 단어의 문맥상 의미(내장 사전에 있는 단어만).
  const candidates = [];
  sentences.forEach((sentence, sentenceIndex) => {
    for (const token of sentence.match(/[A-Za-z][A-Za-z'-]{3,}/g) || []) {
      const key = token.toLowerCase();
      if (STOPWORDS.has(key)) continue;
      if (candidates.some((c) => c.key === key)) continue;
      const ko = lookupMeaning(key, { exact: true });
      if (!ko) continue;
      candidates.push({ key, word: token, ko, sentenceIndex });
    }
  });
  if (!candidates.length) return null;

  const target = pick(candidates, rng);
  const passage = sentences
    .map((s, i) => (i === target.sentenceIndex ? s.replace(target.word, `[[(A):${target.word}]]`) : s))
    .join(' ');
  if (!passage.includes('[[(A):')) return null;

  // 보기 품질: 같은 레벨·같은 품사 모양(동사·형용사는 '~다'로 끝남)의 뜻을 고른다
  const targetIsVerb = /다$/.test(target.ko);
  const targetLevel = (WORD_DICT.get(target.key) || {}).level || '';
  const distractorMeanings = [];
  for (const [, info] of WORD_DICT) {
    if (!info.ko || info.ko === target.ko) continue;
    if (/[()0-9]/.test(info.ko)) continue;
    if (distractorMeanings.includes(info.ko)) continue;
    if (targetIsVerb !== /다$/.test(info.ko)) continue;
    if (targetLevel && info.level && info.level !== targetLevel) continue;
    distractorMeanings.push(info.ko);
  }
  const distractors = shuffle(distractorMeanings, rng).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = shuffle([target.ko, ...distractors], rng);
  return {
    kind: 'mc',
    typeId: 'grammar',
    prompt: '다음 글의 밑줄 친 (A)의 문맥상 의미로 가장 적절한 것은?',
    passage,
    options,
    answerIndex: options.indexOf(target.ko),
    explanation: `(A) ${target.word} = ${target.ko}`,
  };
}

function buildBlank(sentences, rng) {
  const usable = sentences
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => contentWords(s).length >= 2 && s.split(/\s+/).length >= 7);
  if (!usable.length) return null;
  const target = pick(usable, rng);
  const keyWords = uniq(contentWords(target.s)).sort((x, y) => y.length - x.length);
  if (!keyWords.length) return null;
  const answerWord = keyWords[0];

  const passage = sentences
    .map((s, i) => (i === target.i ? s.replace(new RegExp(`\\b${answerWord}\\b`), '________') : s))
    .join(' ');
  if (!passage.includes('________')) return null;

  // 보기 품질: 길이가 비슷한 단어를 고른다(너무 짧은 기능어·한 글자 차이 보기 방지)
  const distractorPool = [];
  for (const s of sentences) for (const w of contentWords(s)) if (!distractorPool.includes(w)) distractorPool.push(w);
  const scored = distractorPool
    .filter((w) => w.toLowerCase() !== answerWord.toLowerCase() && !isNearSynonym(w, answerWord))
    .sort((a, b) => Math.abs(a.length - answerWord.length) - Math.abs(b.length - answerWord.length));
  const distractors = shuffle(scored.slice(0, Math.max(6, scored.length)), rng).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = shuffle([answerWord, ...distractors], rng);
  return {
    kind: 'mc',
    typeId: 'blank',
    prompt: '다음 글의 빈칸에 들어갈 말로 가장 적절한 것은?',
    passage,
    options,
    answerIndex: options.indexOf(answerWord),
    explanation: `원문은 "${answerWord}"입니다. 빈칸 앞뒤 문맥에서 이 단어가 문장의 의미를 완성합니다.`,
  };
}

function isNearSynonym(a, b) {
  const ma = lookupMeaning(a);
  const mb = lookupMeaning(b);
  return Boolean(ma && mb && ma === mb);
}

function buildOrder(sentences, rng) {
  if (sentences.length < 3) return null;
  const start = sentences.length >= 4 ? 1 + Math.floor(rng() * Math.max(1, sentences.length - 3)) : 0;
  const picked = sentences.slice(start, start + 3);
  if (picked.length < 3) return null;

  // 화면에 보여 줄 순서를 섞고 (A)(B)(C) 이름표를 붙인다
  const displayOrder = shuffle([0, 1, 2], rng);
  const labels = ['(A)', '(B)', '(C)'];
  const labelOf = new Map(); // 원래 순서 index → 표시 이름표
  displayOrder.forEach((origIdx, displayIdx) => labelOf.set(origIdx, labels[displayIdx]));

  const correct = [0, 1, 2].map((i) => labelOf.get(i).replace(/[()]/g, '')).join('-');
  const permutations = [];
  const seen = new Set([correct]);
  let guard = 0;
  while (permutations.length < 3 && guard < 40) {
    guard += 1;
    const p = shuffle(['A', 'B', 'C'], rng).join('-');
    if (seen.has(p)) continue;
    seen.add(p);
    permutations.push(p);
  }
  if (permutations.length < 3) return null;

  const options = shuffle([correct, ...permutations], rng);
  const passage = displayOrder.map((origIdx, i) => `${labels[i]} ${picked[origIdx]}`).join(' ');
  return {
    kind: 'mc',
    typeId: 'order',
    prompt: '다음 문장 (A), (B), (C)를 문맥에 맞게 배열한 것은?',
    passage,
    options: options.map((o) => o.replace(/-/g, ' - ')),
    answerIndex: options.indexOf(correct),
    explanation: `바른 순서는 ${correct.replace(/-/g, ' - ')} 입니다. (${picked.map((p) => p.split(' ').slice(0, 3).join(' ')).join(' / ')})`,
  };
}

function buildInsert(sentences, rng) {
  if (sentences.length < 6) return null;
  const maxStart = Math.min(4, sentences.length - 2);
  const targetIndex = 1 + Math.floor(rng() * maxStart); // 1~4
  if (targetIndex < 1 || targetIndex > 4 || targetIndex >= sentences.length - 1) return null;

  const given = sentences[targetIndex];
  const rest = sentences.filter((_, i) => i !== targetIndex);
  if (rest.length < 4) return null;

  const marked = rest
    .map((s, i) => (i < 4 ? `${s} ${OPTION_LABELS[i]}` : s))
    .join(' ');

  const answerIndex = targetIndex - 1; // 0-based → ①은 첫 문장 뒤
  return {
    kind: 'mc',
    typeId: 'insert',
    prompt: '[주어진 문장]이 들어갈 위치로 가장 적절한 것은?',
    passage: marked,
    given,
    options: OPTION_LABELS.slice(0, 4),
    answerIndex,
    explanation: `주어진 문장은 원문에서 ${OPTION_LABELS[answerIndex]} 위치, 즉 "${rest[answerIndex].split(' ').slice(0, 4).join(' ')}…" 다음에 들어갑니다.`,
  };
}

// ── 단어형 ────────────────────────────────────────────────────────────────
/** 뜻 보기 고르기 — 같은 품사 모양('~다' 동사/형용사) + 같은 레벨 + 비슷한 길이를 우선한다 */
function pickMeaningDistractors(targetKo, targetLevel, pool, rng, need = 3) {
  const isVerb = /다$/.test(targetKo);
  const candidates = [];
  for (const ko of pool) {
    if (!ko || ko === targetKo) continue;
    if (/[()0-9]/.test(ko)) continue;
    if (isVerb !== /다$/.test(ko)) continue;
    const level = MEANING_LEVEL.get(ko) || '';
    const sameLevel = !targetLevel || !level || level === targetLevel;
    candidates.push({ ko, sameLevel, d: Math.abs(ko.length - targetKo.length) });
  }
  let rest = shuffle(candidates, rng);
  if (!rest.length) return [];
  const same = rest.filter((c) => c.sameLevel).sort((a, b) => a.d - b.d);
  const other = rest.filter((c) => !c.sameLevel).sort((a, b) => a.d - b.d);
  const ordered = [...same, ...other];
  const picked = [];
  for (const item of ordered) {
    if (picked.includes(item.ko)) continue;
    picked.push(item.ko);
    if (picked.length >= need) break;
  }
  return picked;
}

function buildMatch(words, rng) {
  const usable = words.filter((w) => w.ko);
  if (usable.length < 4) return null;
  const group = shuffle(usable, rng).slice(0, 5);
  const letters = ['a', 'b', 'c', 'd', 'e'].slice(0, group.length);
  const shuffledMeanings = shuffle(group.map((w, i) => ({ ko: w.ko, letter: letters[i] })), rng);
  const answerMap = group.map((w, i) => ({ index: i, letter: shuffledMeanings.find((m) => m.ko === w.ko).letter }));
  return {
    kind: 'match',
    typeId: 'match',
    prompt: '다음 단어와 뜻을 서로 연결하세요.',
    pairs: group.map((w) => ({ en: w.en, ko: w.ko })),
    right: shuffledMeanings.map((m) => ({ letter: m.letter, ko: m.ko })),
    answerMap,
    answer: group.map((w, i) => `${i + 1}-${answerMap[i].letter}`).join(', '),
    explanation: group.map((w) => `${w.en} = ${w.ko}`).join(' · '),
  };
}

function spellHint(word, rng) {
  const chars = word.split('');
  const keepFirst = chars.length > 3;
  return chars
    .map((c, i) => {
      if (i === 0 && keepFirst) return c;
      if (!/[a-zA-Z]/.test(c)) return c;
      return rng() < 0.55 ? '_' : c;
    })
    .join(' ');
}

function buildSpell(words, rng) {
  const all = words.filter((w) => w.ko && w.en.length >= 3);
  if (!all.length) return null;
  // 철자 문제는 너무 긴 단어보다 10글자 이하가 풀기 좋다
  const short = all.filter((w) => w.en.length <= 10);
  const usable = short.length ? short : all;
  const target = pick(usable, rng);
  const hint = spellHint(target.en, rng);
  const pool = usable.filter((w) => w.en.toLowerCase() !== target.en.toLowerCase());
  const options = shuffle([target.en, ...shuffle(pool.map((w) => w.en), rng).slice(0, 3)], rng);
  return {
    kind: 'spell',
    typeId: 'spell',
    prompt: `다음 뜻에 맞는 단어를 완성하세요.\n${target.ko}`,
    hint,
    options,
    answerIndex: options.indexOf(target.en),
    answer: target.en,
    explanation: `${target.en} = ${target.ko}`,
  };
}

function levelOfWord(en) {
  const hit = WORD_DICT.get(String(en || '').toLowerCase());
  return (hit && hit.level) || '';
}

/** 단어 목록의 주 레벨(초등·중등·고등·수능)을 고른다 — 예문 난이도를 맞추기 위해 */
function majorLevel(words) {
  const counts = new Map();
  for (const w of words) {
    const level = levelOfWord(w.en);
    if (!level) continue;
    counts.set(level, (counts.get(level) || 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [level, count] of counts) {
    if (count > bestCount) {
      best = level;
      bestCount = count;
    }
  }
  return best;
}

function buildArrange(words, rng) {
  const usable = words.filter((w) => w.en);
  if (!usable.length) return null;
  const target = pick(usable, rng);
  const needle = target.en.toLowerCase().replace(/[^a-z]/g, '');
  const level = majorLevel(words);
  const short = (s) => {
    const n = s.en.replace(/[.!?]$/, '').split(/\s+/).length;
    return n >= 4 && n <= 9;
  };
  const inLevel = EXAMPLE_SENTENCES.filter((s) => short(s) && (!level || s.level === level));
  const pool = inLevel.length ? inLevel : EXAMPLE_SENTENCES.filter(short);
  const withWord = pool.filter((s) => new RegExp(`\\b${needle}\\b`, 'i').test(s.en));
  const source = withWord.length ? pick(withWord, rng) : pick(pool, rng);
  if (!source) return null;
  const tokens = source.en.replace(/[.!?]$/, '').split(/\s+/).filter(Boolean);
  if (tokens.length < 4) return null;
  let scrambled = shuffle(tokens, rng);
  if (scrambled.join(' ') === tokens.join(' ')) scrambled = [...scrambled.slice(1), scrambled[0]];
  return {
    kind: 'order',
    typeId: 'arrange',
    prompt: `다음 단어를 바르게 배열해 문장을 만드세요.${source.ko ? `\n(뜻: ${source.ko})` : ''}`,
    words: scrambled,
    answer: `${cap(source.en.replace(/[.!?]$/, ''))}.`,
    explanation: `${cap(source.en.replace(/[.!?]$/, ''))}.${source.ko ? ` — ${source.ko}` : ''}`,
  };
}

function buildMeaningMc(words, rng) {
  const usable = words.filter((w) => w.ko);
  if (usable.length < 2) return null;
  const target = pick(usable, rng);
  const localMeanings = usable.map((w) => w.ko).filter((ko) => ko && ko !== target.ko);
  const dictMeanings = [...MEANING_TO_WORD.keys()].filter((m) => m && m.length <= 10);
  const pool = uniq([...localMeanings, ...dictMeanings]);
  const targetLevel = (WORD_DICT.get(String(target.en).toLowerCase()) || {}).level || '';
  let distractors = pickMeaningDistractors(target.ko, targetLevel, pool, rng, 3);
  if (distractors.length < 3) {
    // 품사 조건을 풀고 다시 (보기 3개는 반드시 채운다)
    distractors = uniq(pool.filter((ko) => ko !== target.ko)).slice(0, 3);
  }
  if (distractors.length < 3) return null;
  const options = shuffle([target.ko, ...distractors], rng);
  return {
    kind: 'mc',
    typeId: 'meaning',
    prompt: `다음 단어의 뜻으로 가장 알맞은 것은?\n${target.en}`,
    options,
    answerIndex: options.indexOf(target.ko),
    explanation: `${target.en} = ${target.ko}`,
  };
}

// ── 조립 ──────────────────────────────────────────────────────────────────

function allocate(count, types) {
  const out = [];
  if (!types.length) return out;
  for (let i = 0; i < count; i += 1) out.push(types[i % types.length]);
  return out;
}

/** 유형 하나를 실제로 만든다 */
function buildOne(typeId, mode, { sentences, words }, rng) {
  if (mode === 'passage') {
    if (typeId === 'topic') return buildTopic(sentences, rng);
    if (typeId === 'grammar') return buildGrammar(sentences, rng);
    if (typeId === 'blank') return buildBlank(sentences, rng);
    if (typeId === 'order') return buildOrder(sentences, rng);
    if (typeId === 'insert') return buildInsert(sentences, rng);
    if (typeId === 'match') return buildMatch(passageWords(words, sentences), rng);
    return null;
  }
  if (typeId === 'match') return buildMatch(words, rng);
  if (typeId === 'spell') return buildSpell(words, rng);
  if (typeId === 'arrange') return buildArrange(words, rng);
  if (typeId === 'meaning') return buildMeaningMc(words, rng);
  return null;
}

/**
 * @param {{ mode:'passage'|'words', sentences?:string[], words?:object[], types:string[], count:number, seed:number }} config
 */
export function buildWorksheet(config) {
  const { mode, sentences = [], words = [], types = [], count = 8, seed = 1 } = config;
  const rng = makeRng(seed);
  const items = [];
  const warnings = [];
  const wanted = allocate(count, types);
  const used = new Set();

  for (const typeId of wanted) {
    let item = null;
    let fingerprint = '';
    // 같은 유형을 여러 번 요청하면 다른 문제가 나오도록 몇 번 더 시도한다.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      item = buildOne(typeId, mode, { sentences, words }, rng);
      if (!item) break;
      fingerprint = `${item.typeId}|${item.prompt}|${item.passage || ''}|${item.answer || item.options?.[item.answerIndex] || ''}`;
      if (!used.has(fingerprint)) break;
      item = null;
    }
    if (!item) {
      if (!warnings.includes(`'${typeLabel(typeId)}' 유형은 이 입력으로 더 만들 문제가 없습니다.`)) {
        warnings.push(`'${typeLabel(typeId)}' 유형은 이 입력으로 더 만들 문제가 없습니다.`);
      }
      continue;
    }
    used.add(fingerprint);
    items.push({ id: `q${items.length + 1}`, typeLabel: typeLabel(typeId), ...item });
  }

  return { mode, items, warnings: uniq(warnings) };
}

/**
 * QR 복습게임용 '짧은 문항 묶음' — 지문에서 뽑은 핵심 단어로 만든다.
 * 폰 화면에서 혼자 풀 수 있고 QR 용량도 적게 먹는다(뜻 연결 · 4지선다 · 철자).
 */
export function buildReviewItems({ sentences = [], words = [], seed = 1, limit = 6 }) {
  const pool = (words && words.length ? words : passageWords([], sentences)).filter((w) => w && w.en && w.ko);
  if (pool.length < 4) return [];
  const rng = makeRng((Number(seed) || 1) + 11);
  const items = [];
  const push = (item, typeId) => {
    if (!item) return;
    items.push({ ...item, typeLabel: typeLabel(typeId), source: 'builtin' });
  };
  push(buildMatch(pool, rng), 'match');
  push(buildMeaningMc(pool, rng), 'meaning');
  push(buildSpell(pool, rng), 'spell');
  push(buildMeaningMc(pool, rng), 'meaning');
  return items.slice(0, limit);
}

/** 지문에서 뽑은 핵심 단어를 단어장처럼 쓴다 */
function passageWords(words, sentences) {
  if (words && words.length) return words;
  const out = [];
  const seen = new Set();
  const add = (token, ko) => {
    const key = token.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ en: token, ko, koSource: 'dictionary' });
  };
  const tokensOf = (minLen) => {
    const list = [];
    for (const s of sentences) for (const t of s.match(/[A-Za-z][A-Za-z'-]*/g) || []) {
      const key = t.toLowerCase();
      if (key.length < minLen || STOPWORDS.has(key)) continue;
      list.push(t);
    }
    return list;
  };

  // 1) 사전에 '원형 그대로' 있는 단어
  for (const token of tokensOf(4)) {
    const hit = WORD_DICT.get(token.toLowerCase());
    if (hit && hit.ko) add(token, hit.ko);
    if (out.length >= 12) return out;
  }
  if (out.length >= 4) return out;

  // 2) 어형이 바뀐 단어(-s·-ing·-ed)까지 — 오역(parking→공원)을 피하려고 원형이 사전에 있는 것만
  for (const token of tokensOf(4)) {
    const key = token.toLowerCase();
    const stems = [key.replace(/ies$/, 'y'), key.replace(/es$/, ''), key.replace(/s$/, ''), key.replace(/ing$/, ''), key.replace(/ed$/, ''), key.replace(/(.)\1ing$/, '$1')];
    const hit = stems.map((st) => WORD_DICT.get(st)).find((x) => x && x.ko);
    if (hit) add(token, hit.ko);
    if (out.length >= 8) return out;
  }
  return out;
}

/** 지문 핵심 단어로 만드는 '뜻 연결' 복습 문항 (QR 복습게임용) */
export function keyWordMatchItem(sentences, seed = 7) {
  const words = passageWords([], sentences);
  if (words.length < 4) return null;
  const rng = makeRng(seed);
  const item = buildMatch(words, rng);
  return item ? { ...item, typeLabel: '단어 뜻 매칭', source: 'builtin' } : null;
}

/** 단어 목록에 사전에 없는 뜻을 AI 로 채울 때 쓰는 대상 */
export function wordsMissingMeaning(words) {
  return words.filter((w) => !w.ko).map((w) => w.en);
}

export { WORD_DICT, lookupMeaning, EXAMPLE_SENTENCES, OPTION_LABELS };
