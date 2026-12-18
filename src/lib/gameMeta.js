/**
 * gameMeta.js — 게임 코드/이름/설명/번호 (화면 표시·폴백용).
 * 실제 이름은 서버 GameCatalog가 우선이며, 이 값은 로딩 중/오프라인 폴백과
 * 새로 추가된 게임의 기본 카탈로그로 함께 쓰인다.
 *
 * 2026-12-14: 영고(speak-young-go)에만 있던 게임 10종을 플레이온에 옮기며
 *   GAME-008(카드 뒤집기) · GAME-010~018을 추가했다. 이제 18종.
 */
export const GAME_META = {
  'GAME-001': {
    game_name: '영어 단어 타이핑',
    description: '우리말 단어를 보고 영어 단어를 정확히 입력하는 스피드 타이핑 게임',
    category: '어휘',
  },
  'GAME-002': {
    game_name: '단어 스펠링 챌린지',
    description: '제시된 뜻에 맞는 영어 단어 스펠링을 맞히는 게임',
    category: '어휘',
  },
  'GAME-003': {
    game_name: '문법 빈칸 채우기',
    description: '문장의 빈칸에 알맞은 문법 요소를 넣는 게임',
    category: '문법',
  },
  'GAME-004': {
    game_name: '문장 어순 배열',
    description: '흐트러진 단어 카드를 눌러 올바른 영어 어순으로 배열하는 게임',
    category: '문장',
  },
  'GAME-005': {
    game_name: '영작 문장 완성',
    description: '우리말 문장을 보고 영어 문장을 완성하는 게임',
    category: '문장',
  },
  'GAME-006': {
    game_name: '단어 뜻 객관식',
    description: '영어 단어의 올바른 우리말 뜻을 사지선다로 고르는 게임',
    category: '어휘',
  },
  'GAME-007': {
    game_name: '그림 보고 단어 고르기',
    description: '그림 카드를 보고 알맞은 영어 단어를 고르는 게임',
    category: '시각',
  },
  'GAME-008': {
    game_name: '카드 뒤집기',
    description: '뒤집힌 카드를 2장씩 열어 우리말과 영어 단어 4쌍(8장)을 모두 맞히는 게임',
    category: '어휘',
  },
  'GAME-009': {
    game_name: '듣고 정답 선택',
    description: '영어 음성을 듣고 알맞은 뜻을 고르는 리스닝 게임',
    category: '듣기',
  },
  'GAME-010': {
    game_name: '시간 제한 퀴즈',
    description: '제한 시간 10초 안에 뜻을 고르는 스피드 퀴즈',
    category: '어휘',
  },
  'GAME-011': {
    game_name: '동의어 찾기',
    description: '주어진 단어와 뜻이 가장 가까운 영어 단어를 찾는 게임',
    category: '어휘',
  },
  'GAME-012': {
    game_name: '문맥에 맞는 단어 찾기',
    description: '문장과 우리말 뜻을 보고 빈칸에 알맞은 단어를 고르는 게임',
    category: '어휘',
  },
  'GAME-013': {
    game_name: '문장 패턴 바꾸기',
    description: '문장 패턴에 단어를 넣어 새로운 영어 문장을 만드는 게임',
    category: '문장',
  },
  'GAME-014': {
    game_name: '문장 패턴 훈련',
    description: '단계별로 늘어나는 문장을 단어 카드로 조합하는 게임',
    category: '문장',
  },
  'GAME-015': {
    game_name: '문장 늘리기',
    description: '짧은 문장에 표현을 더해 긴 문장을 직접 써 보는 게임',
    category: '문장',
  },
  'GAME-016': {
    game_name: '모의고사',
    description: '문법·독해·어휘를 한 번에 풀어 보는 실전 모의고사',
    category: '문법',
  },
  'GAME-017': {
    game_name: '따라 말하기',
    description: '영어 문장을 듣고 그대로 따라 말하며 발음을 익히는 게임',
    category: '말하기',
  },
  'GAME-018': {
    game_name: '단어 빠르게 맞히기',
    description: '7초 안에 단어의 뜻을 고르고 연속 정답으로 콤보를 쌓는 게임',
    category: '어휘',
  },
};

export const GAME_CODES = Object.keys(GAME_META);

/** 화면에 보여 주는 게임 수 — 이제 18종 */
export const GAME_COUNT = GAME_CODES.length;

/**
 * 화면에 보여 주는 게임 번호.
 * 코드 끝자리(GAME-018 → 18)를 그대로 쓴다. 예전에는 GAME-008이 비어 있어
 * GAME-009를 8번으로 보여 줬지만, 이제 008(카드 뒤집기)이 들어와 1~18이 이어진다.
 */
export function gameNumber(code) {
  const n = Number(String(code || '').replace(/[^0-9]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** "게임 08" 처럼 두 자리로 (목록에서 번호가 눈에 띄게) */
export function gameNumberLabel(code) {
  const n = gameNumber(code);
  return n ? `게임 ${String(n).padStart(2, '0')}` : code;
}

export function gameName(code) {
  return GAME_META[code]?.game_name || code;
}
