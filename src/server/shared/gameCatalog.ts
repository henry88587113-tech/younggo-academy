/**
 * gameCatalog.ts — 게임 카탈로그 공용 헬퍼 (서버 함수 전용).
 *
 * 왜 필요한가
 *   GameCatalog 는 Firestore 에 처음 시드할 때 한 번만 기록된다. 그래서 나중에
 *   새 게임(2026-12-14 영고 게임 10종 이식)을 추가하면 이미 시드된 실서버에는
 *   그 게임 행이 없어 학생·원장·공개 홈페이지 어디에도 보이지 않는다.
 *   → 화면에 쓰는 기본 카탈로그(src/lib/gameMeta.js)를 서버에서도 합쳐서 내려 준다.
 *
 * 학원별 사용 설정(AcademyGameConfig)
 *   행이 없으면 "새로 추가된 게임"이므로 켜진 것으로 본다.
 *   원장이 끈 게임은 enabled:false 행이 남아 있으므로 계속 꺼진 상태가 유지된다.
 */
import { GAME_META, GAME_CODES } from '../../lib/gameMeta.js';

/** 게임 코드별 문제 유형 · 영문 카테고리 (seedData · HQ 목록용) */
export const GAME_QUESTION_TYPE: Record<string, string> = {
  'GAME-001': 'WORD_TYPING',
  'GAME-002': 'SPELLING',
  'GAME-003': 'GRAMMAR_FILL',
  'GAME-004': 'SENTENCE_ORDER',
  'GAME-005': 'SENTENCE_BUILD',
  'GAME-006': 'MULTIPLE_CHOICE',
  'GAME-007': 'VISUAL_CHOICE',
  'GAME-008': 'CARD_MATCH',
  'GAME-009': 'LISTENING_CHOICE',
  'GAME-010': 'TIMED_CHOICE',
  'GAME-011': 'SYNONYM_CHOICE',
  'GAME-012': 'CONTEXT_CHOICE',
  'GAME-013': 'SENTENCE_BUILD',
  'GAME-014': 'SENTENCE_ORDER',
  'GAME-015': 'SENTENCE_BUILD',
  'GAME-016': 'MOCK_CHOICE',
  'GAME-017': 'SPEAK_REPEAT',
  'GAME-018': 'SPEED_CHOICE',
};

const CATEGORY_EN: Record<string, string> = {
  어휘: 'VOCABULARY',
  문법: 'GRAMMAR',
  문장: 'SENTENCE',
  시각: 'VISUAL',
  듣기: 'LISTENING',
  말하기: 'SPEAKING',
};

/** 기본 카탈로그 행 (DB에 없는 게임을 채울 때 쓴다) */
export function defaultCatalogRow(code: string) {
  const meta = GAME_META[code] || {};
  return {
    game_code: code,
    game_name: meta.game_name || code,
    category: CATEGORY_EN[meta.category] || 'VOCABULARY',
    question_type: GAME_QUESTION_TYPE[code] || 'MULTIPLE_CHOICE',
    description: meta.description || '',
    priority: 'P2',
    status: 'ACTIVE',
    version: '1.0.0',
  };
}

/** DB 카탈로그 + 기본 카탈로그 (DB 행이 우선), 게임 번호 순 정렬 */
export function mergeCatalog(dbGames: any[] = []) {
  const rows = new Map<string, any>();
  GAME_CODES.forEach((code) => rows.set(code, defaultCatalogRow(code)));
  (dbGames || []).forEach((g) => {
    if (!g || !g.game_code) return;
    const base = rows.get(g.game_code) || defaultCatalogRow(g.game_code);
    rows.set(g.game_code, {
      ...base,
      ...g,
      game_name: g.game_name || base.game_name,
      description: g.description || base.description,
      status: g.status || base.status,
    });
  });
  return [...rows.values()].sort((a, b) => String(a.game_code).localeCompare(String(b.game_code)));
}

/** 학원별 사용 여부 — 설정 행이 없으면 켜짐(새 게임), false 행이 있으면 꺼짐 */
export function isGameEnabled(configs: any[] = [], gameCode: string) {
  const row = (configs || []).find((c) => c && c.game_code === gameCode);
  if (!row) return true;
  return row.enabled !== false;
}

/** 화면에 내려 줄 게임 목록 (이름·설명은 카탈로그 값) */
export function enabledGameList(dbGames: any[] = [], configs: any[] = []) {
  return mergeCatalog(dbGames).filter((g) => g.status === 'ACTIVE' && isGameEnabled(configs, g.game_code));
}
