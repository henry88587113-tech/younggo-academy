/**
 * honeycomb.js — 벌집 알파벳 게임의 판(hex grid) 계산과 학습 데이터.
 *
 * · 원형 판 안에 육각형(벌집) 조각을 빈틈없이 배치한다.
 * · 글자 수에 맞춰 반지름(R)을 정하고, 남는 칸은 빈 벌집으로 둔다(실제 쇼 세트처럼).
 */

export const HEX_RADIUS = { 10: 2, 26: 3 }; // 글자 수 → 판 반지름(칸 수 19 / 37)

/** axial 좌표 → 픽셀(중심 기준) */
/**
 * 원형 판 안에 들어가는 육각형 배치.
 * 반환: { cells: [{ key, x, y, left, top, w, h }], unit } — left/top/w/h 는 판 크기 대비 %.
 * 육각형은 pointy-top 이라 w:h = 1 : 1.1547 로 두면 빈틈없이 맞물린다.
 */
export function buildHexBoard(radius) {
  const raw = [];
  for (let q = -radius; q <= radius; q += 1) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r += 1) {
      raw.push({ q, r, x: 1.5 * q, y: Math.sqrt(3) * (r + q / 2), key: `${q}:${r}` });
    }
  }
  const maxR = Math.max(...raw.map((c) => Math.hypot(c.x, c.y)));
  const HALF = 49; // 판 반지름(%) — 테두리 여유 1%
  // 육각형 꼭짓점(외접 반지름 = √3/2 × unit)까지 판 안에 들어오도록 크기를 정한다
  const unit = HALF / (maxR + Math.sqrt(3) / 2);
  return {
    unit,
    maxR,
    cells: raw.map((c) => ({
      key: c.key,
      x: c.x,
      y: c.y,
      left: 50 + c.x * unit,
      top: 50 + c.y * unit,
      w: 1.5 * unit,
      h: Math.sqrt(3) * unit,
    })),
  };
}

/** (구) 좌표만 필요할 때 */
export function buildHexCells(radius) {
  return buildHexBoard(radius).cells;
}

/**
 * 원형 판에 글자를 고르게 흩뿌린다.
 * 각도를 기준으로 정렬한 뒤 일정 간격으로 골라(시작점은 매번 무작위) 한쪽에 뭉치지 않게 한다.
 */
export function pickSpread(cells, count) {
  if (count >= cells.length) return shuffle(cells);
  const ring = [...cells].sort(
    (a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x) || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)
  );
  const step = ring.length / count;
  const offset = Math.floor(Math.random() * ring.length);
  const picked = [];
  for (let i = 0; i < count; i += 1) {
    const idx = Math.floor(offset + i * step) % ring.length;
    picked.push(ring[idx]);
  }
  // 중복이 생기면 남은 칸에서 채운다
  for (const c of shuffle(ring)) {
    if (picked.length >= count) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const ALPHABET_LESSONS = [
  // 기본은 A~Z 26칸 전체 — 들어가자마자 A부터 Z까지 한 판을 끝낼 수 있다.
  { id: 'A-Z', label: 'A ~ Z', letters: ALPHABET },
  { id: 'A-J', label: 'A ~ J', letters: ALPHABET.slice(0, 10) },
  { id: 'K-T', label: 'K ~ T', letters: ALPHABET.slice(10, 20) },
  { id: 'U-Z', label: 'U ~ Z', letters: ALPHABET.slice(20) },
];

/** 기본 코스(레벨) — A~Z 26칸 */
export const DEFAULT_LESSON_ID = 'A-Z';

/** 그림·뜻 보고 알파벳 조각으로 단어 완성 */
export const HONEYCOMB_WORDS = [
  { word: 'APPLE', ko: '사과', emoji: '🍎' },
  { word: 'BANANA', ko: '바나나', emoji: '🍌' },
  { word: 'CAT', ko: '고양이', emoji: '🐱' },
  { word: 'DOG', ko: '강아지', emoji: '🐶' },
  { word: 'EGG', ko: '달걀', emoji: '🥚' },
  { word: 'FISH', ko: '물고기', emoji: '🐟' },
  { word: 'GRAPE', ko: '포도', emoji: '🍇' },
  { word: 'HAT', ko: '모자', emoji: '🎩' },
  { word: 'ICE', ko: '얼음', emoji: '🧊' },
  { word: 'JUICE', ko: '주스', emoji: '🧃' },
  { word: 'KITE', ko: '연', emoji: '🪁' },
  { word: 'LION', ko: '사자', emoji: '🦁' },
  { word: 'MILK', ko: '우유', emoji: '🥛' },
  { word: 'NOSE', ko: '코', emoji: '👃' },
  { word: 'ORANGE', ko: '오렌지', emoji: '🍊' },
  { word: 'PENCIL', ko: '연필', emoji: '✏️' },
  { word: 'QUEEN', ko: '여왕', emoji: '👑' },
  { word: 'RABBIT', ko: '토끼', emoji: '🐰' },
  { word: 'SUN', ko: '해', emoji: '☀️' },
  { word: 'TIGER', ko: '호랑이', emoji: '🐯' },
  { word: 'UMBRELLA', ko: '우산', emoji: '☂️' },
  { word: 'VAN', ko: '밴', emoji: '🚐' },
  { word: 'WATER', ko: '물', emoji: '💧' },
  { word: 'BOX', ko: '상자', emoji: '📦' },
  { word: 'YAK', ko: '야크', emoji: '🐂' },
  { word: 'ZEBRA', ko: '얼룩말', emoji: '🦓' },
];

/** 단어 완성 판: 단어 글자 + 방해 글자(빈 칸 채우기) */
export function buildWordBoard(wordObj) {
  const target = wordObj.word.split('');
  const distractors = shuffle(ALPHABET.filter((l) => !target.includes(l))).slice(0, 8);
  return { target, tiles: [...target, ...distractors] };
}

/** 대문자/소문자 표기 */
export function letterLabel(letter, lowercase) {
  return lowercase ? letter.toLowerCase() : letter;
}

export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const GAME_LIMIT_MS = { 10: 45000, 26: 90000, word: 60000 };
