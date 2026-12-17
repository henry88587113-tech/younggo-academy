/**
 * questionSetBuild.js — 학원이 올린 문제(row)를 게임·방탈출 문항으로 바꾼다 (순수 함수)
 *
 * 교사가 올리는 형식은 두 가지뿐이다.
 *   ① 문제 | 정답 | 오답…   (4지선다)
 *   ② 영어 | 뜻             (단어장)
 * 그런데 플레이온 게임은 18종이고, 방탈출은 객관식·타이핑·문장 나열을 섞는다.
 * 그래서 이 파일이 '같은 문제'를 게임에 맞는 모양으로 바꿔 준다.
 *   · 뜻·단어장 → 4지선다(다른 단어의 뜻을 오답으로 채움) · 타이핑(뜻→영어) · 듣기(영어 음성→뜻)
 *   · 문장 정답 → 문장 나열(단어 카드) · 영작(직접 입력)
 * 채점은 언제나 '정답 1개'가 되도록 보기를 겹치지 않게 만든다.
 */
import { filterQuestionsByTrack, TRACK } from './trackGuard.js';

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;

/** 게임별로 업로드 문제를 어떻게 낼 수 있는지 */
export const GAME_SOURCE_KIND = {
  'GAME-001': { kind: 'typing', type: 'WORD_TYPING' },
  'GAME-002': { kind: 'spelling', type: 'SPELLING' },
  'GAME-003': { kind: 'choice', type: 'GRAMMAR_FILL' },
  'GAME-004': { kind: 'order', type: 'SENTENCE_ORDER' },
  'GAME-005': { kind: 'build', type: 'SENTENCE_BUILD' },
  'GAME-006': { kind: 'choice', type: 'MULTIPLE_CHOICE' },
  // 그림 카드 게임 — 그림책·교재 사진을 올린 세트(imageUrl 있음)만 낸다 (2026-12-16)
  'GAME-007': { kind: 'picture', type: 'VISUAL_CHOICE' },
  'GAME-008': null, // 카드 뒤집기 — 짝 카드 구성이 따로 필요
  'GAME-009': { kind: 'listening', type: 'LISTENING_CHOICE' },
  'GAME-010': { kind: 'choice', type: 'TIMED_CHOICE', seconds: 10 },
  'GAME-011': { kind: 'choice', type: 'SYNONYM_CHOICE' },
  'GAME-012': { kind: 'choice', type: 'CONTEXT_CHOICE' },
  'GAME-013': { kind: 'build', type: 'SENTENCE_BUILD' },
  'GAME-014': { kind: 'order', type: 'SENTENCE_ORDER' },
  'GAME-015': { kind: 'build', type: 'SENTENCE_BUILD' },
  'GAME-016': { kind: 'choice', type: 'MOCK_CHOICE' },
  'GAME-017': { kind: 'speak', type: 'SPEAK_REPEAT' },
  'GAME-018': { kind: 'choice', type: 'SPEED_CHOICE', seconds: 7 },
};

/** 이 게임에 업로드 문제를 낼 수 있는가 (화면 안내용) */
export function gameSupportsSet(gameCode) {
  return !!GAME_SOURCE_KIND[gameCode];
}

function norm(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

/**
 * 그림책·교재 사진이 붙은 문항의 그림 정보 → 게임 문항 extra_data.
 * 그림이 없으면 빈 객체라 기존 문항 모양이 그대로 유지된다.
 */
function imageExtra(item) {
  const url = String(item?.imageUrl || '');
  if (!url) return {};
  return { image_url: url, image_label: norm(item?.imageLabel) };
}

/** 이 세트에 그림이 붙은 문항이 있는가 */
export function setHasPictures(items) {
  return (items || []).some((item) => !!item?.imageUrl);
}

function isSentence(text) {
  const value = norm(text);
  if (!LATIN.test(value) || HANGUL.test(value)) return false;
  return value.split(' ').filter(Boolean).length >= 2;
}

/** 오답 후보 — 다른 문항의 뜻·정답·보기에서 겹치지 않게 모은다 */
function distractorPool(items) {
  const pool = [];
  for (const item of items || []) {
    if (item.ko) pool.push(item.ko);
    if (item.answer && HANGUL.test(item.answer)) pool.push(item.answer);
    (item.options || []).forEach((option) => {
      if (option && option !== item.answer) pool.push(option);
    });
  }
  const seen = new Set();
  const out = [];
  for (const value of pool) {
    const text = norm(value);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function rotate(list, start) {
  if (!list.length) return list;
  const index = ((start % list.length) + list.length) % list.length;
  return [...list.slice(index), ...list.slice(0, index)];
}

/** 정답 + 오답 3개 = 서로 다른 보기 4개 (모자라면 있는 만큼) */
export function withFourOptions(answer, options, pool, seed = 0) {
  const correct = norm(answer);
  const seen = new Set([correct.toLowerCase()]);
  const out = [correct];
  const push = (value) => {
    const text = norm(value);
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(text);
  };
  (options || []).forEach(push);
  if (out.length < 4 && pool && pool.length) {
    for (const value of rotate(pool, seed)) {
      if (out.length >= 4) break;
      push(value);
    }
  }
  return out.slice(0, 4);
}

function choicePrompt(item, pool, seed) {
  if (item.kind === 'vocab') return `${item.en}의 뜻은?`;
  return item.prompt || (item.en ? `${item.en}의 뜻은?` : '');
}

function choiceAnswer(item) {
  if (item.kind === 'vocab') return item.ko;
  return item.answer;
}

function choiceOptions(item, pool, seed) {
  if (item.kind === 'vocab') {
    const others = (pool || []).filter((value) => norm(value) !== norm(item.ko));
    return withFourOptions(item.ko, [], others, seed);
  }
  return withFourOptions(item.answer, item.options || [], pool, seed);
}

/** 타이핑 정답 후보 — 영어 글자가 있어야 한다 */
function typingPair(item) {
  if (item.kind === 'vocab') return { prompt: item.ko, answer: item.en };
  const answer = norm(item.answer);
  if (!LATIN.test(answer)) return null;
  return { prompt: item.prompt, answer };
}

/** 문장(2단어 이상) 정답 — 나열·영작에 쓴다 */
function sentenceOf(item) {
  if (item.kind === 'vocab') return null;
  const answer = norm(item.answer);
  if (!isSentence(answer)) return null;
  return { prompt: item.prompt || '다음 뜻에 맞는 영어 문장을 만드세요.', answer };
}

/**
 * 게임 하나에 낼 문항 목록으로 바꾼다.
 * @returns {{questions: object[], reason: string, usable: number}}
 */
export function buildGameQuestions(items, gameCode, opts = {}) {
  const track = opts.track || TRACK.EN;
  // 트랙(언어) 분리 — 영어 학원에는 한국어(track:'ko') 문제가 단 1건도 나가지 않는다.
  const incoming = (items || []).filter(Boolean).map((item) => ({ ...item, track: item.track || track }));
  const trackReviewed = filterQuestionsByTrack(incoming, track);
  const list = trackReviewed.questions;
  if (incoming.length && !list.length) {
    return {
      questions: [],
      reason: '이 학원 트랙(언어)과 다른 문제만 있어서 낼 수 없어요. 학원 언어에 맞는 문제를 올려 주세요.',
      usable: 0,
    };
  }
  const support = GAME_SOURCE_KIND[gameCode];
  if (!support) {
    return { questions: [], reason: '이 게임은 그림·카드 자료가 있어야 해서 업로드 문제로는 낼 수 없어요. 기본 문제로 진행합니다.', usable: 0 };
  }
  const pool = distractorPool(list);
  const questions = [];
  list.forEach((item, index) => {
    const base = {
      id: `set-${gameCode}-${item.id || index + 1}`,
      game_code: gameCode,
      question_type: support.type,
      explanation: item.explanation || '',
      source_type: 'ACADEMY_SET',
    };
    const image = imageExtra(item);
    if (support.kind === 'picture') {
      // 그림책·교재 사진 문제 — 그림 + 보기. 그림이 없는 문항은 낼 수 없다.
      const prompt = norm(item.prompt);
      const answer = norm(item.answer);
      if (!item.imageUrl || !prompt || !answer) return;
      const options = withFourOptions(answer, item.options || [], pool, index);
      if (options.length < 2) return;
      const q = { ...base, question_text: prompt, answer, extra_data: { ...image } };
      options.forEach((text, i) => { q[`option_${i + 1}`] = text; });
      for (let i = options.length; i < 4; i += 1) q[`option_${i + 1}`] = `보기${i + 1}`;
      questions.push(q);
      return;
    }
    if (support.kind === 'choice') {
      const prompt = choicePrompt(item, pool, index);
      const answer = choiceAnswer(item);
      if (!prompt || !answer) return;
      const options = choiceOptions(item, pool, index);
      if (options.length < 2) return;
      const padded = [...options];
      const letters = ['①', '②', '③', '④'];
      padded.forEach((text, i) => { base[`option_${i + 1}`] = text; });
      if (padded.length < 4) {
        // 보기가 4개보다 적으면 게임 화면이 빈 보기를 그리지 않도록 채워 둔다
        for (let i = padded.length; i < 4; i += 1) base[`option_${i + 1}`] = `${letters[i]} 보기`;
      }
      questions.push({ ...base, question_text: prompt, answer, extra_data: { ...image } });
      return;
    }
    if (support.kind === 'typing' || support.kind === 'spelling') {
      const pair = typingPair(item);
      if (!pair) return;
      questions.push({
        ...base,
        // 그림 단어 문제는 '그림을 보고 영어 단어를 쓰세요' 로 묻는다 (그림이 함께 나온다)
        question_text: item.imageUrl ? '그림을 보고 영어 단어를 쓰세요.' : pair.prompt,
        answer: pair.answer,
        extra_data: {
          ...image,
          word_length: pair.answer.replace(/[^A-Za-z]/g, '').length || pair.answer.length,
          hint: support.kind === 'spelling' ? `${pair.answer.slice(0, 1)}${'_'.repeat(Math.max(0, pair.answer.length - 1))}` : '',
        },
      });
      return;
    }
    if (support.kind === 'listening') {
      const pair = typingPair(item);
      if (!pair) return;
      const answer = item.kind === 'vocab' ? item.ko : norm(item.answer);
      if (!answer) return;
      const options = withFourOptions(answer, item.options || [], pool, index);
      const q = {
        ...base,
        question_text: '음성을 듣고 알맞은 뜻을 고르세요.',
        answer,
        extra_data: { ...image, speak_text: pair.answer, speak_lang: 'en-US' },
      };
      options.forEach((text, i) => { q[`option_${i + 1}`] = text; });
      for (let i = options.length; i < 4; i += 1) q[`option_${i + 1}`] = `보기${i + 1}`;
      if (options.length >= 2) questions.push(q);
      return;
    }
    if (support.kind === 'order') {
      const sentence = sentenceOf(item);
      if (!sentence) return;
      const tokens = sentence.answer.split(' ').filter(Boolean);
      questions.push({
        ...base,
        question_text: sentence.prompt,
        answer: sentence.answer,
        extra_data: { ...image, tokens },
      });
      return;
    }
    if (support.kind === 'build') {
      const sentence = sentenceOf(item);
      if (!sentence) return;
      questions.push({
        ...base,
        question_text: sentence.prompt,
        answer: sentence.answer,
        extra_data: { ...image, word_count: sentence.answer.split(' ').length },
      });
      return;
    }
    if (support.kind === 'speak') {
      const sentence = sentenceOf(item);
      if (!sentence) return;
      questions.push({
        ...base,
        question_text: sentence.answer,
        answer: sentence.answer,
        extra_data: { ...image, speak_text: sentence.answer, speak_lang: 'en-US', ko: item.prompt || '' },
      });
    }
  });

  let reason = '';
  if (!questions.length) {
    reason = support.kind === 'picture'
      ? '그림이 붙은 문제가 없어요. ‘그림책·교재’ 탭에서 사진을 올리고 그림 문제를 만들면 이 게임에 나옵니다.'
      : support.kind === 'choice'
        ? '보기(정답·오답)를 읽을 수 있는 문제가 없어요. 4지선다 형식으로 올려 주세요.'
        : support.kind === 'order' || support.kind === 'build' || support.kind === 'speak'
          ? '두 단어 이상의 영어 문장 정답이 있어야 이 게임에 낼 수 있어요.'
          : '영어 정답이 있는 문제가 없어요. 영어|뜻 형식으로 올리면 바로 낼 수 있어요.';
  }
  return { questions, reason, usable: questions.length };
}

/* ───────────────────────── 방탈출 ───────────────────────── */

/**
 * 방탈출 문제 소스 — 객관식(4지선다) · 타이핑 · 문장 나열을 한 번에 만든다.
 * @returns {{choice: object[], typing: object[], order: object[], total: number}}
 */
export function buildEscapeSetSource(items, opts = {}) {
  const track = opts.track || TRACK.EN;
  // 방탈출은 영어 트랙 전용 — 한국어 세트는 0문항으로 돌려보낸다(영어 학원에 한국어가 새지 않게)
  const list = filterQuestionsByTrack(
    (items || []).filter(Boolean).map((item) => ({ ...item, track: item.track || track })),
    track,
  ).questions;
  const pool = distractorPool(list);
  const choice = [];
  const typing = [];
  const order = [];
  list.forEach((item, index) => {
    const id = `set-${item.id || index + 1}`;
    // 객관식 — 뜻/정답을 고르는 문제
    const prompt = choicePrompt(item, pool, index);
    const answer = choiceAnswer(item);
    const options = choiceOptions(item, pool, index);
    if (prompt && answer && options.length >= 2) {
      choice.push({
        id: `c-${id}`,
        gameCode: item.kind === 'vocab' ? 'GAME-006' : item.imageUrl ? 'GAME-007' : 'UPLOAD',
        prompt,
        passage: '',
        card: '',
        image: String(item.imageUrl || ''),
        imageLabel: norm(item.imageLabel),
        unit: '',
        answer,
        options,
        explanation: item.explanation || '',
        why: item.explanation || `정답은 ‘${answer}’입니다.`,
      });
    }
    // 타이핑 — 뜻을 보고 영어 쓰기
    const pair = typingPair(item);
    if (pair) {
      typing.push({
        id: `t-${id}`,
        type: 'typing',
        cat: 'typing',
        prompt: item.imageUrl
          ? '그림을 보고 영어 단어를 쓰세요.'
          : `‘${pair.prompt}’를 영어로 쓰세요.`,
        answer: pair.answer,
        accept: [],
        image: String(item.imageUrl || ''),
        imageLabel: norm(item.imageLabel),
        hint: `${pair.answer.replace(/[^A-Za-z]/g, '').length}글자`,
        why: item.explanation || `정답은 ‘${pair.answer}’입니다.`,
      });
    }
    // 문장 나열 — 어순 맞추기
    const sentence = sentenceOf(item);
    if (sentence) {
      const tokens = sentence.answer.split(' ').filter(Boolean);
      if (tokens.length >= 2) {
        order.push({
          id: `o-${id}`,
          type: 'order',
          cat: 'order',
          prompt: `‘${sentence.prompt}’를 영어 어순으로 배열하세요.`,
          tokens,
          answer: sentence.answer,
          image: String(item.imageUrl || ''),
          imageLabel: norm(item.imageLabel),
          why: item.explanation || `정답은 ‘${sentence.answer}’입니다.`,
        });
      }
    }
  });
  return { choice, typing, order, total: choice.length + typing.length + order.length };
}
