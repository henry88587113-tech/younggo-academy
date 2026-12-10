/**
 * csvGameValidators (shared)
 * 게임별 CSV 행 검증기. 새 게임 추가 시 이 파일에 validator 를 추가한다.
 *
 * 1차 출시 READY 게임 (4종):
 *   GAME-001  영어 단어 타이핑   (WORD_TYPING)
 *   GAME-004  문장 어순 배열     (SENTENCE_ORDER)
 *   GAME-006  단어 뜻 객관식     (MULTIPLE_CHOICE)
 *   GAME-009  듣고 정답 선택     (LISTENING_CHOICE)
 *
 * 공식 CSV 규격은 docs/CSV_CONTRACT.md 참조.
 */

// ── GAME-001: 영어 단어 타이핑 (WORD_TYPING) ──────────────────────
// 필수: game_code, question_type=WORD_TYPING, question_text(한글 뜻), answer(영어 단어)
// 선택: category, level, explanation
// 보기/오디오/extra_data 불필요.
export function validateGame001(row) {
  const errors = [];
  if (row.question_type && row.question_type !== 'WORD_TYPING') {
    errors.push({
      column: 'question_type',
      error_type: 'INVALID_QUESTION_TYPE',
      message: 'GAME-001은 WORD_TYPING 타입이어야 합니다.',
    });
  }
  return { valid: errors.length === 0, errors };
}

// ── GAME-004: 문장 어순 배열 (SENTENCE_ORDER) ────────────────────
// 필수: game_code, question_type=SENTENCE_ORDER, question_text(한글 뜻), answer(영어 문장),
//       extra_data = {"tokens": ["I","go","to","school"]}
// tokens 요구사항:
//   - 배열 길이 >= 2
//   - 각 원소는 비어있지 않은 문자열
//   - answer 를 공백 정규화한 결과가 tokens.join(' ') 과 일치해야 함
// 중복 단어 허용 (tokens 배열에 같은 단어가 여러 번 나올 수 있음).
export function validateGame004(row) {
  const errors = [];
  if (row.question_type && row.question_type !== 'SENTENCE_ORDER') {
    errors.push({
      column: 'question_type',
      error_type: 'INVALID_QUESTION_TYPE',
      message: 'GAME-004은 SENTENCE_ORDER 타입이어야 합니다.',
    });
  }
  // extra_data 검증
  let extra = null;
  if (row.extra_data && row.extra_data.trim()) {
    try {
      extra = JSON.parse(row.extra_data);
    } catch (e) {
      errors.push({
        column: 'extra_data',
        error_type: 'INVALID_EXTRA_DATA',
        message: 'extra_data는 유효한 JSON이어야 합니다.',
      });
    }
  } else {
    errors.push({
      column: 'extra_data',
      error_type: 'MISSING_REQUIRED',
      message: 'GAME-004은 extra_data에 tokens 배열이 필요합니다.',
    });
  }
  if (extra) {
    const tokens = extra.tokens;
    if (!Array.isArray(tokens)) {
      errors.push({
        column: 'extra_data',
        error_type: 'INVALID_EXTRA_DATA',
        message: 'extra_data.tokens 는 배열이어야 합니다.',
      });
    } else if (tokens.length < 2) {
      errors.push({
        column: 'extra_data',
        error_type: 'INVALID_EXTRA_DATA',
        message: 'tokens 는 최소 2개 이상이어야 합니다.',
      });
    } else {
      // 각 token 이 비어있지 않은 문자열인지 확인
      const emptyToken = tokens.some((t) => !t || typeof t !== 'string' || !t.trim());
      if (emptyToken) {
        errors.push({
          column: 'extra_data',
          error_type: 'INVALID_EXTRA_DATA',
          message: 'tokens 의 각 원소는 비어있지 않은 문자열이어야 합니다.',
        });
      }
      // answer 와 tokens 일치 여부 (공백 정규화 + 대소문자 무시)
      if (row.answer && tokens.length >= 2 && !emptyToken) {
        const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const answerNorm = norm(row.answer);
        const tokensNorm = norm(tokens.join(' '));
        if (answerNorm !== tokensNorm) {
          errors.push({
            column: 'answer',
            error_type: 'INVALID_EXTRA_DATA',
            message: 'answer를 tokens를 공백으로 연결한 결과와 일치해야 합니다.',
          });
        }
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

// ── GAME-006: 단어 뜻 객관식 (MULTIPLE_CHOICE) ───────────────────
// 필수: game_code, question_type=MULTIPLE_CHOICE, question_text, answer,
//       option_1 ~ option_4 (4개 모두)
// answer 는 option 중 하나와 정확히 일치해야 함.
export function validateGame006(row) {
  const errors = [];
  if (row.question_type && row.question_type !== 'MULTIPLE_CHOICE') {
    errors.push({
      column: 'question_type',
      error_type: 'INVALID_QUESTION_TYPE',
      message: 'GAME-006은 MULTIPLE_CHOICE 타입이어야 합니다.',
    });
  }
  const opts = [row.option_1, row.option_2, row.option_3, row.option_4];
  const filled = opts.filter((o) => o && String(o).trim());
  if (filled.length < 4) {
    errors.push({
      column: 'options',
      error_type: 'INVALID_OPTION',
      message: 'GAME-006은 option_1 ~ option_4 모두 필요합니다.',
    });
  }
  // 중복 option 검증
  if (filled.length === 4) {
    const norm = (s) => String(s || '').trim().toLowerCase();
    const seen = new Set();
    let hasDup = false;
    for (const o of filled) {
      const n = norm(o);
      if (seen.has(n)) { hasDup = true; break; }
      seen.add(n);
    }
    if (hasDup) {
      errors.push({
        column: 'options',
        error_type: 'INVALID_OPTION',
        message: 'option_1 ~ option_4 중 중복이 있어서는 안 됩니다.',
      });
    }
  }
  if (row.answer && filled.length === 4 && !opts.includes(row.answer)) {
    errors.push({
      column: 'answer',
      error_type: 'INVALID_OPTION',
      message: 'answer는 option 중 하나와 정확히 일치해야 합니다.',
    });
  }
  return { valid: errors.length === 0, errors };
}

// ── GAME-009: 듣고 정답 선택 (LISTENING_CHOICE) ──────────────────
// 필수: game_code, question_type=LISTENING_CHOICE, question_text(지시문),
//       answer, option_1 ~ option_4, audio_url
// audio_url 은 비어있으면 안 됨 (http/https URL 권장).
// answer 는 option 중 하나와 정확히 일치해야 함.
export function validateGame009(row) {
  const errors = [];
  if (row.question_type && row.question_type !== 'LISTENING_CHOICE') {
    errors.push({
      column: 'question_type',
      error_type: 'INVALID_QUESTION_TYPE',
      message: 'GAME-009은 LISTENING_CHOICE 타입이어야 합니다.',
    });
  }
  // audio_url 필수
  if (!row.audio_url || !String(row.audio_url).trim()) {
    errors.push({
      column: 'audio_url',
      error_type: 'MISSING_REQUIRED',
      message: 'GAME-009은 audio_url이 필수입니다.',
    });
  }
  // options 필수 (4개)
  const opts = [row.option_1, row.option_2, row.option_3, row.option_4];
  const filled = opts.filter((o) => o && String(o).trim());
  if (filled.length < 4) {
    errors.push({
      column: 'options',
      error_type: 'INVALID_OPTION',
      message: 'GAME-009은 option_1 ~ option_4 모두 필요합니다.',
    });
  }
  // 중복 option 검증
  if (filled.length === 4) {
    const norm = (s) => String(s || '').trim().toLowerCase();
    const seen = new Set();
    let hasDup = false;
    for (const o of filled) {
      const n = norm(o);
      if (seen.has(n)) { hasDup = true; break; }
      seen.add(n);
    }
    if (hasDup) {
      errors.push({
        column: 'options',
        error_type: 'INVALID_OPTION',
        message: 'option_1 ~ option_4 중 중복이 있어서는 안 됩니다.',
      });
    }
  }
  // answer 는 option 중 하나와 일치
  if (row.answer && filled.length === 4 && !opts.includes(row.answer)) {
    errors.push({
      column: 'answer',
      error_type: 'INVALID_OPTION',
      message: 'answer는 option 중 하나와 정확히 일치해야 합니다.',
    });
  }
  return { valid: errors.length === 0, errors };
}

// ── Registry ─────────────────────────────────────────────────────

const GAME_VALIDATORS = {
  'GAME-001': validateGame001,
  'GAME-004': validateGame004,
  'GAME-006': validateGame006,
  'GAME-009': validateGame009,
};

export function getGameValidator(gameCode) {
  return GAME_VALIDATORS[gameCode] || null;
}

export function isImportableGame(gameCode) {
  return gameCode in GAME_VALIDATORS;
}