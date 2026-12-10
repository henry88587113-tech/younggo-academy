/**
 * demoSampleCsvAdapter (shared)
 * 말문클릭 공통 어휘형 CSV → PLAYON GAME-001 / GAME-006 Preview 변환 어댑터.
 *
 * 이 모듈은 DB에 쓰기를 하지 않는다. 오직 CSV 파싱 + Preview 변환만 수행한다.
 * 기존 PLAYON CSV Pipeline(csvPipeline.ts), Question Entity, 학습 Function과 완전히 독립적이다.
 *
 * 지원 source:
 *   - language_type = korean
 *   - game_type = word_rush
 *
 * 변환 방향:
 *   - GAME-001 (WORD_TYPING): 한국어 뜻 → 영어 단어 입력
 *   - GAME-006 (MULTIPLE_CHOICE): 영어 단어의 뜻은? → 한국어 객관식 (deterministic 오답)
 */

// ---- 상수 ----
const MAX_CSV_BYTES = 1024 * 1024; // 1MB
const MAX_ROWS = 500;
const MIN_VOCAB = 10;
const PREVIEW_COUNT = 5;

const REQUIRED_HEADERS = [
  'language_type',
  'level',
  'game_type',
  'question',
  'answer',
  'meaning',
  'is_active',
];
const ACTIVE_VALUES = ['true', '1', 'yes', 'y'];

const SUPPORTED_LANGUAGE = 'korean';
const SUPPORTED_GAME = 'word_rush';

const SUPPORTED_LANGUAGE_EN = 'english';
const SUPPORTED_GAME_TYPING = 'typing';

// ---- Error helper ----
function fail(error_code, error_message) {
  return { success: false, error_code, error_message };
}

// ---- CSV Parser (RFC 4180-ish) ----
// UTF-8 BOM, quoted comma, quoted newline, double-quote escape 지원
export function parseCsv(csvText) {
  // UTF-8 BOM 제거
  let text = csvText;
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows = [];
  let field = '';
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        // CR은 LF에서 처리
        continue;
      } else if (ch === '\n') {
        row.push(field);
        field = '';
        if (row.length > 1 || (row.length === 1 && row[0] !== '')) {
          rows.push(row);
        }
        row = [];
      } else {
        field += ch;
      }
    }
  }
  // 마지막 필드/행 처리
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.length > 1 || (row.length === 1 && row[0] !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

// ---- Header 매핑 ----
function findHeaderIndex(headers, target) {
  const lower = headers.map((h) => String(h || '').trim().toLowerCase());
  const idx = lower.indexOf(target.toLowerCase());
  return idx >= 0 ? idx : -1;
}

// ---- Active 판정 ----
function isActive(value) {
  const v = String(value || '').trim().toLowerCase();
  return ACTIVE_VALUES.includes(v);
}

// ---- Meaning Normalize (GAME-006 중복 비교용: trim + NFKC + lowercase) ----
function normalizeMeaning(text) {
  return String(text || '').trim().toLowerCase().normalize('NFKC');
}

// ---- Answer Normalize (English Typing dedup용: trim + NFKC + lowercase) ----
function normalizeAnswer(text) {
  return String(text || '').trim().toLowerCase().normalize('NFKC');
}

// ---- Korean Meaning Normalize (English Typing distractor 비교용: trim + NFKC) ----
function normalizeKoreanMeaning(text) {
  return String(text || '').trim().normalize('NFKC');
}

// ---- 어휘 추출 ----
export function extractVocab(rows, headers) {
  // 필수 헤더 확인
  const missing = [];
  for (const h of REQUIRED_HEADERS) {
    if (findHeaderIndex(headers, h) === -1) {
      missing.push(h);
    }
  }
  if (missing.length > 0) {
    return { error: fail('DEMO-SAMPLE-MISSING-HEADER', '필수 헤더가 없습니다: ' + missing.join(', ')) };
  }

  const idx = {
    language_type: findHeaderIndex(headers, 'language_type'),
    level: findHeaderIndex(headers, 'level'),
    game_type: findHeaderIndex(headers, 'game_type'),
    question: findHeaderIndex(headers, 'question'),
    answer: findHeaderIndex(headers, 'answer'),
    meaning: findHeaderIndex(headers, 'meaning'),
    is_active: findHeaderIndex(headers, 'is_active'),
  };

  const dataRows = rows.slice(1); // 헤더 제외
  if (dataRows.length === 0) {
    return { error: fail('DEMO-SAMPLE-NOT-ENOUGH-VOCAB', '유효한 어휘 데이터가 없습니다.') };
  }

  // Column count validation — 각 데이터 row의 column 수가 header와 정확히 같아야 함
  // 16열 Legacy CSV를 18열로 자동 추측하여 필드를 밀어 넣지 않음
  const headerCount = headers.length;
  for (let i = 0; i < dataRows.length; i++) {
    if (dataRows[i].length !== headerCount) {
      return {
        error: fail(
          'DEMO-SAMPLE-COLUMN-MISMATCH',
          'Row ' + (i + 2) + '의 열 수가 헤더와 일치하지 않습니다. (expected: ' + headerCount + ', actual: ' + dataRows[i].length + ')'
        ),
      };
    }
  }

  // 첫 활성 row의 language_type / game_type 확인
  let langType = null;
  let gameType = null;
  for (const r of dataRows) {
    if (isActive(r[idx.is_active])) {
      langType = String(r[idx.language_type] || '').trim().toLowerCase();
      gameType = String(r[idx.game_type] || '').trim().toLowerCase();
      break;
    }
  }
  if (langType !== SUPPORTED_LANGUAGE) {
    return { error: fail('DEMO-SAMPLE-UNSUPPORTED-GAME', '지원하지 않는 language_type입니다. (지원: ' + SUPPORTED_LANGUAGE + ')') };
  }
  if (gameType !== SUPPORTED_GAME) {
    return { error: fail('DEMO-SAMPLE-UNSUPPORTED-GAME', '지원하지 않는 game_type입니다. (지원: ' + SUPPORTED_GAME + ')') };
  }

  // 유효 어휘 추출 (answer + meaning 중복 제거)
  const vocabMap = new Map();
  const vocabList = [];
  let invalidRows = 0;

  for (const r of dataRows) {
    if (!isActive(r[idx.is_active])) continue;

    const answer = String(r[idx.answer] || '').trim();
    const meaning = String(r[idx.meaning] || '').trim();
    const question = String(r[idx.question] || '').trim();
    const level = String(r[idx.level] || '').trim();

    if (!answer || !meaning) {
      invalidRows++;
      continue;
    }

    const key = answer + '\u0001' + meaning;
    if (vocabMap.has(key)) continue; // 중복 제거

    vocabMap.set(key, true);
    vocabList.push({ answer, meaning, question, level });
  }

  if (vocabList.length < MIN_VOCAB) {
    return { error: fail('DEMO-SAMPLE-NOT-ENOUGH-VOCAB', '유효한 어휘가 최소 ' + MIN_VOCAB + '개 이상 필요합니다. (현재: ' + vocabList.length + '개)') };
  }

  return { vocabList, invalidRows, sourceRows: dataRows.length };
}

// ---- GAME-001 (WORD_TYPING) 변환 ----
// 한국어 뜻 → 영어 단어 입력
export function buildGame001(vocab) {
  return {
    game_code: 'GAME-001',
    question_type: 'WORD_TYPING',
    question_text: vocab.answer, // 한국어 뜻
    answer: vocab.meaning, // 영어 단어
    category: vocab.question,
    level: vocab.level,
    source: 'MALMUN_COMPAT_SAMPLE',
  };
}

// ---- GAME-006 (MULTIPLE_CHOICE) 변환 ----
// 영어 단어의 뜻은? → 한국어 객관식
// deterministic 오답 선택 (Math.random 사용 금지, row index 기반)
export function buildGame006(vocab, game006VocabList, index) {
  const n = game006VocabList.length;
  // 정답을 제외한 3개 오답을 deterministic하게 선택
  // game006VocabList는 normalized meaning 기준 unique이므로 동일 meaning distractor 자동 제외
  // 정답 한국어와 중복되는 한국어도 distractor에서 제외
  const wrongIndices = [];
  const usedSet = new Set([index]);
  const usedAnswers = new Set([vocab.answer]);
  for (let k = 1; k <= n && wrongIndices.length < 3; k++) {
    const candidate = (index + k) % n;
    if (!usedSet.has(candidate) && !usedAnswers.has(game006VocabList[candidate].answer)) {
      wrongIndices.push(candidate);
      usedSet.add(candidate);
      usedAnswers.add(game006VocabList[candidate].answer);
    }
  }

  const options = [vocab.answer]; // 정답
  for (const wi of wrongIndices) {
    options.push(game006VocabList[wi].answer);
  }

  return {
    game_code: 'GAME-006',
    question_type: 'MULTIPLE_CHOICE',
    question_text: vocab.meaning + '의 뜻은?',
    answer: vocab.answer, // 한국어
    category: vocab.question,
    level: vocab.level,
    source: 'MALMUN_COMPAT_SAMPLE',
    options,
  };
}

// ---- 전체 Preview 생성 ----
export function buildPreview(vocabList, invalidRows, sourceRows) {
  const game001List = vocabList.map((v) => buildGame001(v));

  // GAME-006: normalized meaning 기준 unique — 첫 번째 유효 row를 canonical로 사용
  // GAME-001은 meaning 중복 허용, GAME-006만 meaning unique 적용
  const game006VocabList = [];
  const seenMeanings = new Set();
  let game006Skipped = 0;
  for (const v of vocabList) {
    const normalizedMeaningKey = normalizeMeaning(v.meaning);
    if (seenMeanings.has(normalizedMeaningKey)) {
      game006Skipped++;
      continue;
    }
    seenMeanings.add(normalizedMeaningKey);
    game006VocabList.push(v);
  }

  const game006List = game006VocabList.map((v, i) => buildGame006(v, game006VocabList, i));

  const warnings = [];
  if (game006Skipped > 0) {
    warnings.push('GAME-006: 동일 영어 뜻으로 인해 ' + game006Skipped + '개 row를 제외했습니다.');
  }

  return {
    source_format: 'MALMUN_VOCAB_V1',
    source_rows: sourceRows,
    valid_vocab_rows: vocabList.length,
    invalid_rows: invalidRows,
    generated: {
      'GAME-001': game001List.length,
      'GAME-006': game006List.length,
    },
    duplicate_meaning_rows_skipped_game_006: game006Skipped,
    preview_game_001: game001List.slice(0, PREVIEW_COUNT),
    preview_game_006: game006List.slice(0, PREVIEW_COUNT),
    warnings,
  };
}

// ---- English Typing: 어휘 추출 (language_type=english, game_type=typing) ----
export function extractVocabEnglish(rows, headers) {
  const requiredHeaders = ['language_type', 'level', 'game_type', 'answer', 'meaning', 'is_active'];
  const missing = [];
  for (const h of requiredHeaders) {
    if (findHeaderIndex(headers, h) === -1) {
      missing.push(h);
    }
  }
  if (missing.length > 0) {
    return { error: fail('DEMO-SAMPLE-MISSING-HEADER', '필수 헤더가 없습니다: ' + missing.join(', ')) };
  }

  const idx = {
    language_type: findHeaderIndex(headers, 'language_type'),
    level: findHeaderIndex(headers, 'level'),
    game_type: findHeaderIndex(headers, 'game_type'),
    answer: findHeaderIndex(headers, 'answer'),
    meaning: findHeaderIndex(headers, 'meaning'),
    is_active: findHeaderIndex(headers, 'is_active'),
    question: findHeaderIndex(headers, 'question'),
    pronunciation: findHeaderIndex(headers, 'pronunciation'),
  };

  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    return { error: fail('DEMO-SAMPLE-NOT-ENOUGH-VOCAB', '유효한 어휘 데이터가 없습니다.') };
  }

  // Column count validation
  const headerCount = headers.length;
  for (let i = 0; i < dataRows.length; i++) {
    if (dataRows[i].length !== headerCount) {
      return {
        error: fail(
          'DEMO-SAMPLE-COLUMN-MISMATCH',
          'Row ' + (i + 2) + '의 열 수가 헤더와 일치하지 않습니다. (expected: ' + headerCount + ', actual: ' + dataRows[i].length + ')'
        ),
      };
    }
  }

  // 첫 활성 row language_type / game_type 확인
  let langType = null;
  let gameType = null;
  for (const r of dataRows) {
    if (isActive(r[idx.is_active])) {
      langType = String(r[idx.language_type] || '').trim().toLowerCase();
      gameType = String(r[idx.game_type] || '').trim().toLowerCase();
      break;
    }
  }
  if (langType !== SUPPORTED_LANGUAGE_EN) {
    return { error: fail('DEMO-SAMPLE-UNSUPPORTED-GAME', '지원하지 않는 language_type입니다. (지원: ' + SUPPORTED_LANGUAGE_EN + ')') };
  }
  if (gameType !== SUPPORTED_GAME_TYPING) {
    return { error: fail('DEMO-SAMPLE-UNSUPPORTED-GAME', '지원하지 않는 game_type입니다. (지원: ' + SUPPORTED_GAME_TYPING + ')') };
  }

  // 유효 어휘 추출 (normalized answer 기준 dedup, canonical = row.answer)
  const vocabMap = new Map();
  const vocabList = [];
  let invalidRows = 0;
  let duplicateAnswerSkipped = 0;
  const warnings = [];

  for (const r of dataRows) {
    if (!isActive(r[idx.is_active])) continue;

    const answer = String(r[idx.answer] || '').trim();
    const meaning = String(r[idx.meaning] || '').trim();
    const level = String(r[idx.level] || '').trim();
    const pronunciation = idx.pronunciation >= 0 ? String(r[idx.pronunciation] || '').trim() : '';
    const question = idx.question >= 0 ? String(r[idx.question] || '').trim() : '';

    if (!answer || !meaning) {
      invalidRows++;
      continue;
    }

    // question != answer warning (PLAYON canonical = row.answer)
    if (question && question !== answer) {
      warnings.push('SOURCE-QUESTION-ANSWER-MISMATCH: question="' + question + '" answer="' + answer + '" (canonical: answer)');
    }

    // Dedup by normalized answer
    const normalizedKey = normalizeAnswer(answer);
    if (vocabMap.has(normalizedKey)) {
      duplicateAnswerSkipped++;
      continue;
    }
    vocabMap.set(normalizedKey, true);
    vocabList.push({ answer, meaning, level, pronunciation, question });
  }

  if (vocabList.length < MIN_VOCAB) {
    return { error: fail('DEMO-SAMPLE-NOT-ENOUGH-VOCAB', '유효한 어휘가 최소 ' + MIN_VOCAB + '개 이상 필요합니다. (현재: ' + vocabList.length + '개)') };
  }

  return { vocabList, invalidRows, sourceRows: dataRows.length, duplicateAnswerSkipped, warnings };
}

// ---- English Typing: GAME-001 (Korean meaning → English answer) ----
export function buildGame001English(vocab) {
  const result = {
    game_code: 'GAME-001',
    question_type: 'WORD_TYPING',
    question_text: vocab.meaning,
    answer: vocab.answer,
    level: vocab.level,
    source: 'BATTLELINGO_ENGLISH_TYPING_SAMPLE',
  };
  if (vocab.pronunciation) {
    result.extra_data = {
      sample_source: 'BATTLELINGO_ENGLISH_TYPING_SAMPLE',
      pronunciation: vocab.pronunciation,
    };
  }
  return result;
}

// ---- English Typing: GAME-006 (English answer → Korean meaning multiple choice) ----
// 동일 normalized Korean meaning을 가진 row는 distractor에서 제외
// 동일 normalized answer를 가진 row도 distractor에서 제외
// deterministic distractor 선택 (row index 기반, Math.random 금지)
export function buildGame006English(vocab, game006VocabList, index) {
  const n = game006VocabList.length;
  const currentNormalizedMeaning = normalizeKoreanMeaning(vocab.meaning);
  const currentNormalizedAnswer = normalizeAnswer(vocab.answer);

  const wrongIndices = [];
  const usedSet = new Set([index]);
  const usedAnswers = new Set([currentNormalizedAnswer]);
  const usedMeanings = new Set([currentNormalizedMeaning]);
  for (let k = 1; k <= n && wrongIndices.length < 3; k++) {
    const candidate = (index + k) % n;
    const candidateMeaning = normalizeKoreanMeaning(game006VocabList[candidate].meaning);
    const candidateAnswer = normalizeAnswer(game006VocabList[candidate].answer);
    if (!usedSet.has(candidate) && !usedMeanings.has(candidateMeaning) && !usedAnswers.has(candidateAnswer)) {
      wrongIndices.push(candidate);
      usedSet.add(candidate);
      usedMeanings.add(candidateMeaning);
      usedAnswers.add(candidateAnswer);
    }
  }

  const options = [vocab.meaning];
  for (const wi of wrongIndices) {
    options.push(game006VocabList[wi].meaning);
  }

  return {
    game_code: 'GAME-006',
    question_type: 'MULTIPLE_CHOICE',
    question_text: vocab.answer + '의 뜻은?',
    answer: vocab.meaning,
    level: vocab.level,
    source: 'BATTLELINGO_ENGLISH_TYPING_SAMPLE',
    options,
  };
}

// ---- English Typing: 전체 Preview 생성 ----
export function buildPreviewEnglish(vocabList, invalidRows, sourceRows, duplicateAnswerSkipped, warnings) {
  const game001List = vocabList.map((v) => buildGame001English(v));
  const game006List = vocabList.map((v, i) => buildGame006English(v, vocabList, i));

  return {
    source_format: 'BATTLELINGO_ENGLISH_TYPING_V1',
    source_rows: sourceRows,
    valid_vocab_rows: vocabList.length,
    invalid_rows: invalidRows,
    generated: {
      'GAME-001': game001List.length,
      'GAME-006': game006List.length,
    },
    duplicate_answer_rows_skipped: duplicateAnswerSkipped,
    preview_game_001: game001List.slice(0, PREVIEW_COUNT),
    preview_game_006: game006List.slice(0, PREVIEW_COUNT),
    warnings: warnings || [],
  };
}

// ---- Import용 source-aware 변환 (korean + english 통합, 전체 배열 반환) ----
// processCsv와 동일한 format 감지 로직을 사용하되 preview가 아닌 전체 문제 배열을 반환한다.
// demoSample_importCsv는 이 함수 하나만 호출하여 source format에 무관하게 Import한다.
export function prepareSampleImport(csvText) {
  // 크기 검증
  if (csvText.length > MAX_CSV_BYTES) {
    return { error: fail('DEMO-SAMPLE-TOO-LARGE', 'CSV 크기가 너무 큽니다. (최대 ' + MAX_CSV_BYTES + ' bytes)') };
  }

  // 파싱
  let rows;
  try {
    rows = parseCsv(csvText);
  } catch (e) {
    return { error: fail('DEMO-SAMPLE-INVALID-CSV', 'CSV 파싱 중 오류가 발생했습니다.') };
  }

  if (!rows || rows.length === 0) {
    return { error: fail('DEMO-SAMPLE-INVALID-CSV', 'CSV 데이터가 비어 있습니다.') };
  }

  // row 수 검증
  if (rows.length - 1 > MAX_ROWS) {
    return { error: fail('DEMO-SAMPLE-TOO-LARGE', '행 수가 너무 많습니다. (최대 ' + MAX_ROWS + ' rows)') };
  }

  const headers = rows[0].map((h) => String(h || '').trim());

  // Source format 감지 (processCsv와 동일)
  const langIdx = findHeaderIndex(headers, 'language_type');
  const gameIdx = findHeaderIndex(headers, 'game_type');
  const activeIdx = findHeaderIndex(headers, 'is_active');
  let langType = null;
  let gameType = null;
  if (langIdx >= 0 && gameIdx >= 0 && activeIdx >= 0) {
    for (let i = 1; i < rows.length; i++) {
      if (isActive(rows[i][activeIdx])) {
        langType = String(rows[i][langIdx] || '').trim().toLowerCase();
        gameType = String(rows[i][gameIdx] || '').trim().toLowerCase();
        break;
      }
    }
  }

  // English + Typing → BATTLELINGO_ENGLISH_TYPING_V1
  if (langType === SUPPORTED_LANGUAGE_EN && gameType === SUPPORTED_GAME_TYPING) {
    const result = extractVocabEnglish(rows, headers);
    if (result.error) return result;
    const game001 = result.vocabList.map((v) => buildGame001English(v));
    const game006 = result.vocabList.map((v, i) => buildGame006English(v, result.vocabList, i));
    return {
      source_format: 'BATTLELINGO_ENGLISH_TYPING_V1',
      sample_source: 'BATTLELINGO_ENGLISH_TYPING_SAMPLE',
      source_rows: result.sourceRows,
      valid_vocab_rows: result.vocabList.length,
      invalid_rows: result.invalidRows,
      warnings: result.warnings,
      game001,
      game006,
    };
  }

  // Korean + Word Rush → MALMUN_VOCAB_V1
  const result = extractVocab(rows, headers);
  if (result.error) return result;
  const game001 = result.vocabList.map((v) => buildGame001(v));

  // GAME-006: normalized meaning 기준 unique (buildPreview와 동일 정책)
  const game006VocabList = [];
  const seenMeanings = new Set();
  for (const v of result.vocabList) {
    const normalizedMeaningKey = normalizeMeaning(v.meaning);
    if (seenMeanings.has(normalizedMeaningKey)) continue;
    seenMeanings.add(normalizedMeaningKey);
    game006VocabList.push(v);
  }
  const game006 = game006VocabList.map((v, i) => buildGame006(v, game006VocabList, i));

  return {
    source_format: 'MALMUN_VOCAB_V1',
    sample_source: 'MALMUN_COMPAT_SAMPLE',
    source_rows: result.sourceRows,
    valid_vocab_rows: result.vocabList.length,
    invalid_rows: result.invalidRows,
    warnings: [],
    game001,
    game006,
  };
}

// ---- 메인 진입 ----
export function processCsv(csvText) {
  // 크기 검증
  if (csvText.length > MAX_CSV_BYTES) {
    return { error: fail('DEMO-SAMPLE-TOO-LARGE', 'CSV 크기가 너무 큽니다. (최대 ' + MAX_CSV_BYTES + ' bytes)') };
  }

  // 파싱
  let rows;
  try {
    rows = parseCsv(csvText);
  } catch (e) {
    return { error: fail('DEMO-SAMPLE-INVALID-CSV', 'CSV 파싱 중 오류가 발생했습니다.') };
  }

  if (!rows || rows.length === 0) {
    return { error: fail('DEMO-SAMPLE-INVALID-CSV', 'CSV 데이터가 비어 있습니다.') };
  }

  // row 수 검증
  if (rows.length - 1 > MAX_ROWS) {
    return { error: fail('DEMO-SAMPLE-TOO-LARGE', '행 수가 너무 많습니다. (최대 ' + MAX_ROWS + ' rows)') };
  }

  // 헤더 + 데이터 추출
  const headers = rows[0].map((h) => String(h || '').trim());

  // Source format 감지 (첫 활성 row의 language_type / game_type)
  const langIdx = findHeaderIndex(headers, 'language_type');
  const gameIdx = findHeaderIndex(headers, 'game_type');
  const activeIdx = findHeaderIndex(headers, 'is_active');
  let langType = null;
  let gameType = null;
  if (langIdx >= 0 && gameIdx >= 0 && activeIdx >= 0) {
    for (let i = 1; i < rows.length; i++) {
      if (isActive(rows[i][activeIdx])) {
        langType = String(rows[i][langIdx] || '').trim().toLowerCase();
        gameType = String(rows[i][gameIdx] || '').trim().toLowerCase();
        break;
      }
    }
  }

  // English + Typing → BATTLELINGO_ENGLISH_TYPING_V1
  if (langType === SUPPORTED_LANGUAGE_EN && gameType === SUPPORTED_GAME_TYPING) {
    const result = extractVocabEnglish(rows, headers);
    if (result.error) return result;
    const preview = buildPreviewEnglish(result.vocabList, result.invalidRows, result.sourceRows, result.duplicateAnswerSkipped, result.warnings);
    return { data: preview };
  }

  // Default: Korean + Word Rush → MALMUN_VOCAB_V1
  const result = extractVocab(rows, headers);
  if (result.error) return result;

  // Preview 생성
  const preview = buildPreview(result.vocabList, result.invalidRows, result.sourceRows);
  return { data: preview };
}