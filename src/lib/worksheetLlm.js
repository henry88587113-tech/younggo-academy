/**
 * worksheetLlm.js — 무료 LLM(younggo-voice-api /api/tutor · tier:free)로 문제를 만든다.
 *
 * 0원 구조
 *  · tier:"free" → Groq 무료 → Gemini 무료 순서로 시도(서버가 알아서 넘어간다).
 *  · 한도(429)·오프라인·시간 초과면 이 모듈은 조용히 실패하고, 화면은 내장 생성기로 이어 만든다.
 *  · 한 번에 4문항까지만 요청한다(maxTokens 800). 여러 장이 필요하면 순서대로 이어 부른다.
 *
 * 안전장치
 *  · 보기 중복·정답 누락·보기 2개 미만인 문항은 버린다(학생에게 잘못된 시험지가 가지 않게).
 *  · 지문에 없는 사실을 넣지 못하게 지시문에서 막고, 통과한 문항만 쓴다.
 */
import { PASSAGE_TYPES, WORD_TYPES, ALL_TYPES } from './worksheetGenerate.js';

const API_URL = 'https://younggo-voice-api.vercel.app/api/tutor';
const REQUEST_TIMEOUT_MS = 12000;
const MAX_ITEMS_PER_CALL = 4;

const TYPE_HINTS = {
  topic: '주제·요지 — 지문 전체를 읽고 "다음 글의 주제로 가장 적절한 것은?" 5지선다. 보기는 반드시 영어 완전 문장 5개, 정답 1개.',
  grammar: '어법·어휘(밑줄) — 지문에서 5곳을 골라 [[①:단어]] 처럼 밑줄 표시를 넣고 그중 정확히 1곳만 어법에 틀리게 바꾼다. 질문은 "밑줄 친 부분 중 어법상 틀린 것은?", 보기는 ["①","②","③","④","⑤"], answer 는 틀린 번호.',
  blank: '빈칸 추론 — 지문의 핵심 문장 하나를 ________ 로 비우고 "빈칸에 들어갈 말로 가장 적절한 것은?" 5지선다. 보기는 영어 단어·구 5개.',
  order: '문장 순서 배열 — 지문에서 이어지는 문장 3개를 골라 (A)(B)(C) 이름표를 섞어 제시한다. 질문은 "문장 (A),(B),(C)를 문맥에 맞게 배열한 것은?", 보기는 "(C)-(A)-(B)" 형식 4개, answer 는 정답 번호.',
  insert: '문장 삽입 — 지문에서 문장 하나를 떼어 given 에 넣고, 남은 글의 문장 사이에 ①~④ 를 표시한다. 질문은 "[주어진 문장]이 들어갈 위치로 가장 적절한 것은?", 보기는 ["①","②","③","④"].',
  match: '단어 뜻 매칭 — 주어진 단어 5개에 대해 {"pairs":[{"en":"apple","ko":"사과"}]} 형태로만 만든다.',
  spell: '빈칸 채우기 — 단어의 뜻을 주고 철자 일부를 비운 문제. {"type":"빈칸 채우기","prompt":"다음 뜻에 맞는 단어를 완성하세요.\\n사과","hint":"a _ _ l e","options":["apple","apron","ample","appear"],"answer":1,"explanation":"apple = 사과"}',
  arrange: '문장 배열 — 단어를 섞어 제시하고 바르게 배열한 문장을 답으로. {"type":"문장 배열","prompt":"단어를 바르게 배열하세요.","words":["to","I","school","go"],"answer":"I go to school.","explanation":"주어+동사 순서"}',
  meaning: '4지선다 — "다음 단어의 뜻으로 가장 알맞은 것은?" 4지선다(한국어 보기).',
};

function systemPrompt(lang) {
  return [
    '너는 한국 영어학원의 시험지 출제자다. 주어진 지문·단어만 사용해 문제를 만든다.',
    '규칙:',
    '1) 보기는 4개(수능형 주제·어법·빈칸·순서·삽입은 5개 또는 4개), 정답은 정확히 1개, 보기끼리 중복 금지.',
    '2) 정답이 보기 안에 정확히 한 번만 들어가야 한다. 오답 보기도 그럴듯해야 한다.',
    '3) 지문에 없는 사실·고유명사·숫자를 넣지 않는다.',
    '4) 영어 지문이면 보기도 영어로 쓴다(수능 스타일). 단어 뜻·해설은 한국어.',
    '5) 해설은 한국어 한 줄.',
    '6) JSON 하나만 출력한다. 인사말·설명 금지.',
    '형식: {"items":[{"type":"주제·요지","prompt":"...","passage":"...","options":["...","...","...","..."],"answer":1,"explanation":"..."}]}',
    'answer 는 1부터 시작하는 정답 번호다.',
    lang === 'ko' ? '모든 지시는 한국어로 따른다.' : 'Write explanations in Korean.',
  ].join('\n');
}

function typeGuide(types) {
  return types
    .map((id) => {
      const meta = ALL_TYPES.find((t) => t.id === id);
      const hint = TYPE_HINTS[id] || '';
      return `- ${meta ? meta.label : id}: ${hint}`;
    })
    .join('\n');
}

function userPrompt({ mode, text, words, types, n }) {
  const body = mode === 'words'
    ? `단어 목록:\n${(words || []).map((w) => `${w.en}${w.ko ? ` - ${w.ko}` : ''}`).join('\n')}`
    : `지문:\n${text}`;
  return `${body}\n\n만들 유형:\n${typeGuide(types)}\n\n문항 수: ${n}\n위 유형 순서대로 정확히 ${n}문항을 만들어 JSON 하나로만 답해라.`;
}

function parseLooseJson(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    /* 이어서 중괄호 구간만 시도 */
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

function normLabel(value) {
  const raw = String(value || '').replace(/\s/g, '');
  const map = [
    ['주제', 'topic'], ['요지', 'topic'], ['topic', 'topic'],
    ['어법', 'grammar'], ['문법', 'grammar'], ['grammar', 'grammar'],
    ['빈칸추론', 'blank'], ['빈칸', 'blank'], ['blank', 'blank'],
    ['순서', 'order'], ['배열', 'order'], ['order', 'order'],
    ['삽입', 'insert'], ['insert', 'insert'],
    ['매칭', 'match'], ['연결', 'match'], ['match', 'match'],
    ['철자', 'spell'], ['빈칸채우기', 'spell'], ['spell', 'spell'],
    ['문장배열', 'arrange'], ['arrange', 'arrange'], ['scramble', 'arrange'],
    ['4지선다', 'meaning'], ['사지선다', 'meaning'], ['뜻', 'meaning'], ['meaning', 'meaning'],
  ];
  const lower = raw.toLowerCase();
  for (const [key, id] of map) if (lower.includes(key)) return id;
  return '';
}

/** AI 응답 → 내부 문항. 규칙에 어긋나면 null */
function normalizeItem(raw, fallbackType) {
  if (!raw || typeof raw !== 'object') return null;
  const typeId = normLabel(raw.type) || fallbackType;
  const meta = ALL_TYPES.find((t) => t.id === typeId);
  if (!meta) return null;
  const typeLabel = meta.label;

  if (typeId === 'match') {
    const pairs = (raw.pairs || raw.items || []).filter((p) => p && p.en && p.ko).slice(0, 6);
    if (pairs.length < 3) return null;
    const letters = 'abcdef'.split('');
    const right = pairs.map((p, i) => ({ letter: letters[i], ko: p.ko }));
    return {
      kind: 'match', typeId, typeLabel,
      prompt: raw.prompt || '다음 단어와 뜻을 서로 연결하세요.',
      pairs: pairs.map((p) => ({ en: String(p.en), ko: String(p.ko) })),
      right,
      answerMap: pairs.map((_, i) => ({ index: i, letter: letters[i] })),
      answer: pairs.map((p, i) => `${i + 1}-${letters[i]}`).join(', '),
      explanation: raw.explanation || pairs.map((p) => `${p.en} = ${p.ko}`).join(' · '),
      source: 'ai',
    };
  }

  if (typeId === 'arrange' && Array.isArray(raw.words) && raw.answer) {
    const words = raw.words.map((w) => String(w)).filter(Boolean);
    if (words.length < 3) return null;
    return {
      kind: 'order', typeId, typeLabel,
      prompt: raw.prompt || '다음 단어를 바르게 배열해 문장을 만드세요.',
      words,
      answer: String(raw.answer),
      explanation: raw.explanation || '',
      source: 'ai',
    };
  }

  const options = Array.isArray(raw.options) ? raw.options.map((o) => String(o).trim()).filter(Boolean) : [];
  if (options.length < 3 || options.length > 5) return null;
  const unique = new Set(options.map((o) => o.toLowerCase().replace(/[.,!?;:'"]/g, '')));
  if (unique.size !== options.length) return null;

  let answerIndex = -1;
  if (typeof raw.answer === 'number' && raw.answer >= 1 && raw.answer <= options.length) answerIndex = raw.answer - 1;
  else if (typeof raw.answer === 'string') {
    const found = options.findIndex((o) => o === raw.answer.trim());
    if (found >= 0) answerIndex = found;
    else if (/^[1-5]$/.test(raw.answer.trim())) answerIndex = Number(raw.answer.trim()) - 1;
    else if (/^[①②③④⑤]$/.test(raw.answer.trim())) answerIndex = '①②③④⑤'.indexOf(raw.answer.trim());
  }
  if (answerIndex < 0 || answerIndex >= options.length) return null;

  const prompt = String(raw.prompt || '').trim();
  if (!prompt) return null;

  // 형식 안전장치 — 수능형 유형은 모양이 어긋나면 버리고 내장 생성기로 채운다.
  const passageText = String(raw.passage || '');
  if (typeId === 'grammar') {
    if (!/\[\[[^\]]+:/.test(passageText)) return null;
    if (!options.every((o) => /^[①②③④⑤]$/.test(o.trim()))) return null;
  }
  if (typeId === 'insert') {
    if (!raw.given) return null;
    if (!options.every((o) => /^[①②③④⑤]$/.test(o.trim()))) return null;
  }
  if (typeId === 'order' && !options.every((o) => /[ABC]/.test(o))) return null;
  if (typeId === 'blank' && passageText && !passageText.includes('____')) return null;

  return {
    kind: 'mc', typeId, typeLabel,
    prompt,
    passage: raw.passage ? String(raw.passage) : '',
    given: raw.given ? String(raw.given) : '',
    options,
    answerIndex,
    answer: options[answerIndex],
    explanation: raw.explanation ? String(raw.explanation).trim() : '',
    source: 'ai',
  };
}

async function callTutor(messages, maxTokens = 800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        site: 'playon',
        tier: 'free',
        lang: 'ko',
        outputMode: 'raw',
        maxTokens,
        temperature: 0.3,
        systemPrompt: systemPrompt('ko'),
        messages,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    const json = await res.json();
    if (!json || json.ok !== true) return { ok: false, error: (json && json.error && json.error.code) || 'provider_failed' };
    const data = (json && json.data) || parseLooseJson(json.reply) || null;
    return { ok: true, data, provider: json.provider || '', model: json.model || '', latency: json.latency_ms || 0 };
  } catch (err) {
    return { ok: false, error: err && err.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}

/** 단어 뜻 채우기 (사전에 없는 단어만) */
export async function fillMeaningsWithAi(words) {
  const missing = (words || []).filter((w) => !w.ko).map((w) => w.en);
  if (!missing.length) return { words, usedAi: false };
  const { ok, data } = await callTutor(
    [{ role: 'user', content: `다음 영어 단어의 한국어 뜻을 JSON으로만 답해라.\n형식: {"words":[{"word":"apple","meaning":"사과"}]}\n단어: ${missing.join(', ')}` }],
    400,
  );
  if (!ok || !data) return { words, usedAi: false };
  const list = Array.isArray(data.words) ? data.words : [];
  const map = new Map(list.filter((x) => x && x.word && x.meaning).map((x) => [String(x.word).toLowerCase(), String(x.meaning)]));
  let filled = 0;
  const next = (words || []).map((w) => {
    if (w.ko) return w;
    const hit = map.get(w.en.toLowerCase());
    if (!hit) return w;
    filled += 1;
    return { ...w, ko: hit, koSource: 'ai' };
  });
  return { words: next, usedAi: filled > 0, filled };
}

/**
 * AI 로 문항 생성. 실패하면 { ok:false } — 호출한 쪽이 내장 생성기로 이어 만든다.
 * @returns {Promise<{ok:boolean, items:Array, meta:object}>}
 */
export async function generateWithAi({ mode, text, words, types, count }) {
  const wanted = (types || []).filter((t) => ALL_TYPES.some((meta) => meta.id === t));
  if (!wanted.length || count <= 0) return { ok: false, items: [], meta: { reason: 'no_types' } };

  const batches = [];
  for (let i = 0; i < count; i += MAX_ITEMS_PER_CALL) {
    const slice = [];
    for (let k = 0; k < MAX_ITEMS_PER_CALL; k += 1) slice.push(wanted[(i + k) % wanted.length]);
    batches.push(slice);
  }

  const items = [];
  const meta = { calls: 0, provider: '', ms: 0, failed: false, error: '' };
  const started = Date.now();

  for (const batch of batches) {
    const { ok, data, provider, error } = await callTutor([
      { role: 'user', content: userPrompt({ mode, text, words, types: batch, n: batch.length }) },
    ]);
    meta.calls += 1;
    if (!ok || !data) {
      meta.failed = true;
      meta.error = error || 'bad_data';
      break;
    }
    if (provider) meta.provider = provider;
    const list = Array.isArray(data.items) ? data.items : [];
    for (let i = 0; i < list.length; i += 1) {
      const item = normalizeItem(list[i], batch[i] || batch[0]);
      if (item) items.push(item);
    }
    if (items.length >= count) break;
  }

  meta.ms = Date.now() - started;
  return { ok: items.length > 0, items: items.slice(0, count), meta };
}

export { PASSAGE_TYPES, WORD_TYPES };
