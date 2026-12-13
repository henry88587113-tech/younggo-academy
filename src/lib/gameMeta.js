/**
 * gameMeta.js — 8종 게임의 코드/이름/설명 (화면 표시·폴백용).
 * 실제 이름은 서버 GameCatalog가 우선이며, 이 값은 로딩 중/오프라인 폴백이다.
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
    description: '영어 단어의 올바른 우리말 뜻을 4지선다로 고르는 게임',
    category: '어휘',
  },
  'GAME-007': {
    game_name: '그림 보고 단어 고르기',
    description: '그림 카드를 보고 알맞은 영어 단어를 고르는 게임',
    category: '시각',
  },
  'GAME-009': {
    game_name: '듣고 정답 선택',
    description: '영어 음성을 듣고 알맞은 뜻을 고르는 리스닝 게임',
    category: '듣기',
  },
};

export const GAME_CODES = Object.keys(GAME_META);

/**
 * 화면에 보여 주는 게임 번호 — 1부터 8까지 빠짐없이 이어지게 한다.
 *
 * 내부 코드는 GAME-001 ~ GAME-007, GAME-009(듣기)로 저장돼 있다(이미 저장된 문제·학원 설정과
 * 맞춰야 해서 코드는 그대로 둔다). 그대로 화면에 쓰면 8번째 게임이 "GAME-009"로 보여
 * 008 번호가 빠진 것처럼 보이므로, 사람에게 보여 줄 때는 이 번호를 쓴다.
 */
export const GAME_NUMBERS = {
  'GAME-001': 1,
  'GAME-002': 2,
  'GAME-003': 3,
  'GAME-004': 4,
  'GAME-005': 5,
  'GAME-006': 6,
  'GAME-007': 7,
  'GAME-009': 8,
};

export function gameNumber(code) {
  return GAME_NUMBERS[code] || 0;
}

/** "게임 08" 처럼 두 자리로 (목록에서 번호가 눈에 띄게) */
export function gameNumberLabel(code) {
  const n = gameNumber(code);
  return n ? `게임 ${String(n).padStart(2, '0')}` : code;
}

export function gameName(code) {
  return GAME_META[code]?.game_name || code;
}