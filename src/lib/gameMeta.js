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

export function gameName(code) {
  return GAME_META[code]?.game_name || code;
}
