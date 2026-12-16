/**
 * pictureQuestions.js — 그림책·교재 사진 → 그림+문제 만들기 (순수 함수)
 *
 * 성헌님 승인(2026-12-16 "이거 좋다 가자") 흐름 그대로:
 *   STEP 2 에서 선생님이 고른 유형(5종)만큼 그림 한 장에서 문제를 만든다.
 *   STEP 3 에서 AI가 만든 문항을 선생님이 고치고, STEP 4 에서 게임·방탈출에
 *   '그림 + 문제'가 함께 나온다.
 *
 * 이 파일은 화면(React)·검사 스크립트(qa-gate)가 함께 쓰는 **규칙 한 곳**이다.
 *  · PICTURE_TYPE_CATALOG : 5가지 문제 유형과 각 유형이 나가는 게임
 *  · normalizePictureAiItems : AI(Gemini) 응답 → 저장할 문항 (정답 1개·보기 중복 0)
 *  · fallbackPictureQuestions : AI를 못 부를 때(키 없음·한도·오프라인)의 안전한 폴백
 *  · pictureImageOf : 저장 문항에서 게임 화면에 그릴 그림 정보 꺼내기
 *
 * 문항(row)의 모양 (기존 questionSetParse 의 mc·vocab 에 'picture' 를 더한 것):
 *   { id, kind: 'picture', type: 'picture_word'|'choice'|'blank'|'order'|'speak',
 *     prompt, answer, options[], tokens[], en, ko, explanation,
 *     imageUrl: 'data:image/webp;base64,…', imageLabel: '그림책 12쪽' }
 */

const LATIN = /[A-Za-z]/;
const HANGUL = /[가-힣]/;

/** 세트 하나에 담을 수 있는 그림 장수 · 그림 전체 용량(글자 수) 상한 */
export const PICTURE_MAX_PAGES = 3;
/** Firestore 문서 한도(1MB)를 넘지 않게 잡은 그림 합계 상한 (dataURL 글자 수) */
export const PICTURE_SET_BUDGET_CHARS = 700 * 1024;

export const PICTURE_COPYRIGHT_NOTICE =
  '올린 교재는 수업용으로만 사용되며, 저작권은 원저작자에게 있습니다.';

/**
 * STEP 2 체크박스 5종 — 영상에서 확정한 순서 그대로.
 * game: 이 유형이 그대로 나가는 게임 코드 (화면에 '어디로 나가는지' 보여 준다)
 */
export const PICTURE_TYPE_CATALOG = [
  {
    id: 'picture_word',
    emoji: '🖼️',
    label: '그림 보고 단어 맞히기',
    game: 'GAME-007',
    gameName: '그림 보고 단어 고르기',
    questionType: 'VISUAL_CHOICE',
    hint: '그림 속 사물을 영어 단어 4개 중에서 고릅니다',
  },
  {
    id: 'choice',
    emoji: '④',
    label: '4지선다',
    game: 'GAME-006',
    gameName: '단어 뜻 객관식',
    questionType: 'MULTIPLE_CHOICE',
    hint: '그림에 맞는 답을 보기에서 고릅니다',
  },
  {
    id: 'blank',
    emoji: '▢',
    label: '빈칸 채우기',
    game: 'GAME-003',
    gameName: '문법 빈칸 채우기',
    questionType: 'GRAMMAR_FILL',
    hint: '그림 속 문장의 빈칸에 들어갈 말을 고릅니다',
  },
  {
    id: 'order',
    emoji: '🧩',
    label: '문장 순서 배열',
    game: 'GAME-004',
    gameName: '문장 어순 배열',
    questionType: 'SENTENCE_ORDER',
    hint: '그림을 설명하는 영어 문장을 단어 카드로 만듭니다',
  },
  {
    id: 'speak',
    emoji: '🎙️',
    label: '따라 말하기',
    game: 'GAME-017',
    gameName: '따라 말하기',
    questionType: 'SPEAK_REPEAT',
    hint: '그림을 설명하는 영어 문장을 듣고 따라 말합니다',
  },
];

export const PICTURE_TYPE_IDS = PICTURE_TYPE_CATALOG.map((t) => t.id);

/** 고른 유형 id 목록 → 카탈로그 순서의 유효한 id 목록 (중복·오타 제거) */
export function normalizePictureTypes(ids) {
  const set = new Set((Array.isArray(ids) ? ids : []).map((v) => String(v || '').trim()));
  return PICTURE_TYPE_IDS.filter((id) => set.has(id));
}

export function pictureTypeMeta(id) {
  return PICTURE_TYPE_CATALOG.find((t) => t.id === id) || null;
}

export function pictureTypeLabel(id) {
  const meta = pictureTypeMeta(id);
  return meta ? `${meta.emoji} ${meta.label}` : String(id || '');
}

function cleanText(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function uniqOptions(answer, options) {
  const out = [];
  const seen = new Set();
  const push = (value) => {
    const text = cleanText(value);
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(text);
  };
  push(answer);
  (Array.isArray(options) ? options : []).forEach(push);
  return out;
}

/** 그림 용량 — dataURL 문자열 길이를 바이트로 (base64 4글자 = 3바이트) */
export function dataUrlBytes(dataUrl) {
  const raw = String(dataUrl || '');
  const comma = raw.indexOf(',');
  if (comma < 0) return raw.length;
  return Math.round(((raw.length - comma - 1) * 3) / 4);
}

/** 세트 안 그림 전체 용량 합계(바이트) */
export function pictureBytesOf(items) {
  let total = 0;
  for (const item of items || []) {
    if (item?.imageUrl) total += dataUrlBytes(item.imageUrl);
  }
  return total;
}

/**
 * 세트에 그림을 **한 번만** 저장한다 (Firestore 문서 1MB 한도 대비).
 *
 * 문항마다 dataURL 을 복사하면 3장×5유형=15문항에서 1MB를 넘겨 저장이 실패한다.
 * 그래서 저장 직전 문항의 imageUrl 을 세트 공통 `images[]` 로 빼고 `imageRef` 만 남긴다.
 * 읽을 때는 hydratePictureImages() 로 다시 붙인다(화면·게임 코드는 예전 그대로).
 */
export function compactPictureImages(items) {
  const images = [];
  const seen = new Map();
  const next = (Array.isArray(items) ? items : []).map((item) => {
    if (!item) return item;
    const url = String(item.imageUrl || '');
    if (!url) return { ...item };
    let ref = seen.get(url);
    if (!ref) {
      ref = `img${images.length + 1}`;
      seen.set(url, ref);
      images.push({ id: ref, url, label: cleanText(item.imageLabel) });
    }
    const copy = { ...item };
    delete copy.imageUrl;
    delete copy.image_url;
    copy.imageRef = ref;
    if (images.length && !copy.imageLabel) copy.imageLabel = images.find((img) => img.id === ref)?.label || '';
    return copy;
  });
  return { items: next, images };
}

/** 저장된 세트(문항 + images[])를 화면·게임이 쓰는 모양(imageUrl)으로 되돌린다 */
export function hydratePictureImages(items, images) {
  const list = Array.isArray(items) ? items : [];
  if (!Array.isArray(images) || !images.length) return list;
  const byId = new Map(images.map((img) => [String(img?.id || ''), img]));
  return list.map((item) => {
    if (!item || item.imageUrl || !item.imageRef) return item;
    const img = byId.get(String(item.imageRef));
    if (!img?.url) return item;
    return { ...item, imageUrl: img.url, imageLabel: item.imageLabel || cleanText(img.label) };
  });
}

/** 세트 안 **서로 다른 그림**의 용량 합계(바이트) — 문서 크기 판단용 */
export function uniquePictureBytes(items) {
  const seen = new Set();
  let total = 0;
  for (const item of items || []) {
    const url = String(item?.imageUrl || '');
    if (!url || seen.has(url)) continue;
    seen.add(url);
    total += dataUrlBytes(url);
  }
  return total;
}

/** 같은 그림으로 만든 문항인지 — 세트 안에서 그림을 한 번만 저장하려고 쓴다 */
export function pictureKeyOf(item) {
  const url = String(item?.imageUrl || '');
  if (!url) return '';
  return `${url.length}:${url.slice(-24)}:${cleanText(item?.imageLabel)}`;
}

/**
 * 저장 문항 하나의 그림 정보 — 게임 화면이 이 값으로 그림을 그린다.
 * @returns {{url:string,label:string}|null}
 */
export function pictureImageOf(item) {
  if (!item) return null;
  const url = String(item.imageUrl || item.image_url || item.extra_data?.image_url || '');
  if (!url) return null;
  return { url, label: cleanText(item.imageLabel || item.image_label || item.extra_data?.image_label) };
}

/* ─────────────────────── 문제 만들기 (AI 프롬프트) ─────────────────────── */

/**
 * Gemini Vision 에 보내는 지시문. (그림 1장 + 고른 유형 → 문항 JSON)
 * 유형마다 '무엇을 정답으로 하는지'를 못 박아, 저장 뒤 게임 채점이 흔들리지 않게 한다.
 */
export function buildPicturePrompt({ types = [], level = '초등', caption = '', pageLabel = '' }) {
  const list = normalizePictureTypes(types);
  const rules = {
    picture_word: '- picture_word: 그림 속에서 가장 또렷한 사물 하나를 골라, 그 사물의 **영어 단어**(한 단어, 소문자)를 정답으로. prompt 는 한국어 질문(예: "그림 속 아이가 든 것은?"), options 는 영어 단어 4개(정답 포함, 서로 다름). ko 에 정답의 한국어 뜻.',
    choice: '- choice: 그림에 맞는 답을 고르는 4지선다. prompt 는 한국어 또는 쉬운 영어 한 문장, options 는 4개(정답 포함·서로 다름), answer 는 options 안의 한 값 그대로.',
    blank: '- blank: 그림 상황을 담은 쉬운 영어 문장 하나에 빈칸 "___" 를 넣는다(prompt 안에 ___ 가 정확히 한 번). answer 는 빈칸에 들어갈 영어 단어 하나, options 는 영어 단어 4개(정답 포함).',
    order: '- order: 그림을 설명하는 쉬운 영어 문장(3~7단어)을 answer 로. prompt 는 그 문장의 한국어 뜻. tokens 는 answer 를 띄어쓰기로 나눈 단어 배열.',
    speak: '- speak: 그림을 설명하는 쉬운 영어 문장(3~8단어)을 answer 로. prompt 는 한국어 뜻, ko 에도 같은 한국어 뜻.',
  };
  return [
    'You are an English teacher at a Korean academy. Look at the attached picture-book / textbook page and write quiz questions for young learners.',
    `Level: ${level}. Use only words a ${level === '수능' || level === '고등' ? 'high-school' : level === '중등' ? 'middle-school' : 'elementary-school'} student knows.`,
    pageLabel ? `Page label: ${pageLabel}.` : '',
    caption ? `The teacher says this page is about: "${caption}".` : '',
    '',
    'Write exactly one question for each requested type, in this order:',
    ...list.map((id) => rules[id]).filter(Boolean),
    '',
    'RULES',
    '- Describe only what is really visible in the picture. Never invent objects that are not there.',
    '- All answer / options values must be unique, and the answer must appear in options exactly once (for picture_word, choice, blank).',
    '- explanation: one short Korean sentence saying why the answer is right.',
    '- Do not translate the English answer into Korean inside answer. Keep answer in English (except when a Korean value is explicitly requested).',
    '- Return only JSON: { "items": [ { "type", "prompt", "answer", "options", "ko", "explanation", "tokens" } ] }',
    `Allowed type values: ${list.join(', ')}.`,
  ].filter(Boolean).join('\n');
}

/** Gemini structured output 스키마 — 고른 유형만 허용 */
export function pictureResponseSchema(types) {
  const list = normalizePictureTypes(types);
  return {
    type: 'OBJECT',
    properties: {
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            type: { type: 'STRING', enum: list },
            prompt: { type: 'STRING' },
            answer: { type: 'STRING' },
            options: { type: 'ARRAY', items: { type: 'STRING' } },
            ko: { type: 'STRING' },
            explanation: { type: 'STRING' },
            tokens: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['type', 'prompt', 'answer'],
        },
      },
    },
    required: ['items'],
  };
}

/* ─────────────────────── AI 응답 → 저장 문항 ─────────────────────── */

/**
 * AI 가 준 문항을 저장 가능한 모양으로 다듬는다.
 *  · 고르지 않은 유형·빈 문제·보기가 모자란 4지선다는 버리고 이유를 남긴다.
 *  · 정답이 보기에 정확히 1개가 되도록(중복 제거·정답 앞세움) 맞춘다.
 * @returns {{items: object[], notes: string[]}}
 */
export function normalizePictureAiItems(rawItems, {
  types = [], imageUrl = '', imageLabel = '', pool = [], source = 'AI',
} = {}) {
  const allowed = new Set(normalizePictureTypes(types));
  const items = [];
  const notes = [];
  const usedTypes = new Set();
  const distractorPool = (Array.isArray(pool) ? pool : []).map(cleanText).filter(Boolean);

  for (const raw of Array.isArray(rawItems) ? rawItems : []) {
    if (!raw || typeof raw !== 'object') continue;
    const type = cleanText(raw.type);
    if (!allowed.has(type)) {
      if (type) notes.push(`고르지 않은 유형(${type}) 문항은 넣지 않았어요.`);
      continue;
    }
    if (usedTypes.has(type)) {
      notes.push(`${pictureTypeLabel(type)} 문항이 두 개라 뒤엣것은 넣지 않았어요.`);
      continue;
    }
    let prompt = cleanText(raw.prompt);
    let answer = cleanText(raw.answer);
    if (!prompt || !answer) {
      notes.push(`${pictureTypeLabel(type)}: 문제나 정답이 비어 있어 넣지 않았어요.`);
      continue;
    }
    const explanation = cleanText(raw.explanation);
    const ko = cleanText(raw.ko);
    const base = {
      id: '',
      kind: 'picture',
      type,
      prompt,
      answer,
      options: [],
      tokens: [],
      en: '',
      ko,
      explanation,
      imageUrl,
      imageLabel,
      source,
    };

    if (type === 'order' || type === 'speak') {
      if (!LATIN.test(answer) || answer.split(' ').filter(Boolean).length < 2) {
        notes.push(`${pictureTypeLabel(type)}: 정답이 두 단어 이상의 영어 문장이 아니어서 넣지 않았어요.`);
        continue;
      }
      const tokens = Array.isArray(raw.tokens) ? raw.tokens.map(cleanText).filter(Boolean) : [];
      const joined = tokens.join(' ');
      const finalTokens = joined && joined.toLowerCase() === answer.toLowerCase() ? tokens : answer.split(' ').filter(Boolean);
      items.push({
        ...base,
        answer,
        tokens: finalTokens,
        en: answer,
        options: [],
      });
      usedTypes.add(type);
      continue;
    }

    // 그림 단어 · 4지선다 · 빈칸 — 보기 4개(정답 포함, 중복 없음)
    let options = uniqOptions(answer, raw.options);
    if (options.length < 2) {
      for (const value of distractorPool) {
        if (options.length >= 4) break;
        if (!options.some((o) => o.toLowerCase() === value.toLowerCase())) options.push(value);
      }
    }
    if (options.length < 2) {
      notes.push(`${pictureTypeLabel(type)}: 보기가 모자라 넣지 않았어요.`);
      continue;
    }
    options = options.slice(0, 4);
    if (type === 'blank') {
      // 빈칸 표시가 없으면 정답 낱말을 ___ 로 바꾼다 (게임 화면이 ___ 자리에 밑줄을 그린다)
      const blanks = (prompt.match(/_{2,}/g) || []).length;
      if (!blanks) {
        const hit = new RegExp(`\\b${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (hit.test(prompt)) prompt = prompt.replace(hit, '___');
      } else {
        prompt = prompt.replace(/_{2,}/g, '___');
      }
    }
    items.push({
      ...base,
      prompt,
      answer,
      options,
      en: LATIN.test(answer) ? answer : '',
      ko: ko || (type === 'picture_word' ? '' : ko),
    });
    usedTypes.add(type);
  }

  // 고른 유형 중 결과가 없는 것은 화면이 알 수 있게 남긴다
  for (const id of normalizePictureTypes(types)) {
    if (!usedTypes.has(id)) notes.push(`${pictureTypeLabel(id)} 문항은 만들어지지 않았어요.`);
  }
  return { items, notes };
}

/* ─────────────────────── AI 없이 만드는 안전한 폴백 ─────────────────────── */

const TEMPLATE_PROMPT = {
  picture_word: '그림 속 사물의 영어 이름을 고르세요.',
  choice: '그림에 알맞은 답을 고르세요.',
  blank: 'The picture shows ___.',
  order: '그림을 설명하는 영어 문장을 만드세요.',
  speak: '그림을 설명하는 영어 문장을 따라 말하세요.',
};

/**
 * AI 키가 없거나(무료 키 미설정) 한도·네트워크로 막혔을 때 쓰는 폴백.
 *
 * 원칙: **없는 내용을 지어내지 않는다.**
 *  · 선생님이 그림 속 낱말(caption)을 적어 두었으면 그 낱말로 진짜 문제를 만든다.
 *  · 적지 않았으면 정답이 빈 '틀'만 만들어 STEP 3 편집기에서 채우게 한다(저장 전 검사).
 * @returns {{items: object[], notes: string[], needsFill: boolean}}
 */
export function fallbackPictureQuestions({
  types = [], caption = '', pool = [], pageLabel = '', imageUrl = '',
} = {}) {
  const word = cleanText(caption);
  const englishWord = LATIN.test(word) ? word : '';
  const koreanMeaning = HANGUL.test(word) && !LATIN.test(word) ? word : '';
  const distractorPool = (Array.isArray(pool) ? pool : []).map(cleanText)
    .filter((v) => LATIN.test(v) && v.toLowerCase() !== englishWord.toLowerCase());
  const items = [];
  const notes = [];
  let needsFill = false;

  for (const type of normalizePictureTypes(types)) {
    const meta = pictureTypeMeta(type);
    if (englishWord && (type === 'picture_word' || type === 'choice')) {
      const options = uniqOptions(englishWord, distractorPool).slice(0, 4);
      items.push({
        id: '',
        kind: 'picture',
        type,
        prompt: type === 'picture_word'
          ? '그림 속 사물의 영어 이름을 고르세요.'
          : `그림 속 낱말 ‘${koreanMeaning || englishWord}’의 영어 단어를 고르세요.`,
        answer: englishWord,
        options,
        tokens: [],
        en: englishWord,
        ko: koreanMeaning,
        explanation: '',
        imageUrl,
        imageLabel: pageLabel,
        source: 'FALLBACK',
      });
      if (options.length < 2) notes.push(`${meta.label}: 보기를 채워 주세요.`);
      continue;
    }
    needsFill = true;
    items.push({
      id: '',
      kind: 'picture',
      type,
      prompt: TEMPLATE_PROMPT[type] || '그림에 알맞은 문제를 만드세요.',
      answer: '',
      options: [],
      tokens: [],
      en: '',
      ko: '',
      explanation: '',
      imageUrl,
      imageLabel: pageLabel,
      source: 'FALLBACK',
      needsFill: true,
    });
  }

  if (needsFill) {
    notes.push('AI를 부르지 못해 정답이 빈 틀을 만들었어요. 문제·정답·보기를 채운 뒤 저장해 주세요.');
  } else if (items.length) {
    notes.push('AI를 부르지 못해 적어 주신 낱말로 문제를 만들었어요. 보기를 한 번 봐 주세요.');
  }
  return { items, notes, needsFill };
}

/* ─────────────────────── 저장 전 검사 · 요약 ─────────────────────── */

/**
 * 저장 가능한 문항인지 — 정답이 있고, 4지선다·그림단어·빈칸은 보기가 2개 이상이며
 * 정답이 보기 안에 정확히 한 번 있어야 한다.
 * @returns {string} 문제가 있으면 한국어 사유, 없으면 ''
 */
export function pictureItemProblem(item) {
  if (!item) return '문항이 비어 있어요.';
  const prompt = cleanText(item.prompt);
  const answer = cleanText(item.answer);
  if (!prompt) return '문제가 비어 있어요.';
  if (!answer) return '정답이 비어 있어요.';
  const type = cleanText(item.type);
  if (type === 'order' || type === 'speak') {
    if (!LATIN.test(answer) || answer.split(' ').filter(Boolean).length < 2) {
      return '두 단어 이상의 영어 문장을 정답으로 넣어 주세요.';
    }
    return '';
  }
  const options = uniqOptions(answer, item.options);
  if (options.length < 2) return '보기를 2개 이상 넣어 주세요.';
  const hits = options.filter((o) => o.toLowerCase() === answer.toLowerCase()).length;
  if (hits !== 1) return '정답이 보기 안에 정확히 한 번 있어야 해요.';
  return '';
}

/** 세트 요약 — 화면 표시용 */
export function pictureSetSummary(items) {
  const list = (Array.isArray(items) ? items : []).filter(Boolean);
  const pages = new Set(list.map(pictureKeyOf).filter(Boolean));
  const byType = {};
  list.forEach((item) => {
    const key = cleanText(item.type) || '기타';
    byType[key] = (byType[key] || 0) + 1;
  });
  return {
    total: list.length,
    pages: pages.size,
    byType,
    bytes: pictureBytesOf(list),
    withImage: list.filter((item) => !!item.imageUrl).length,
  };
}

/** 파일 이름 → 그림 라벨 기본값 ("rainy-day-p12.jpg" → "rainy-day-p12") */
export function labelFromFileName(name) {
  return cleanText(String(name || '').replace(/\.[A-Za-z0-9]+$/, ''));
}
