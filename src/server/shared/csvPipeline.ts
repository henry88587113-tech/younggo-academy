/**
 * csvPipeline (shared)
 * CSV Import 검증 파이프라인 공용 로직.
 * CSV-01 ~ CSV-12 단계의 핵심 로직을 제공한다.
 *
 * 금지: CSV 데이터를 검증 없이 Question DB 에 직접 삽입하지 않는다.
 * 흐름: Parse → HeaderValidation → RowValidation → GameValidation
 *       → DuplicateValidation → Preview → Confirm → Import → Log
 */
import { getGameValidator, isImportableGame } from './csvGameValidators.ts';

export const REQUIRED_HEADERS = [
  'game_code', 'question_type', 'question_text', 'answer',
];

export const OPTIONAL_HEADERS = [
  'category', 'level',
  'option_1', 'option_2', 'option_3', 'option_4',
  'explanation', 'image_url', 'audio_url', 'extra_data',
];

export const IGNORED_HEADERS = [
  'academy_id', 'owner_type', 'created_by', 'status',
  'id', 'created_date', 'updated_date', 'upload_batch_id', 'source_type',
];

export const MAX_ROWS = 5000;
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// ── CSV-02 ParseFile ──────────────────────────────────────────────

export function parseCSV(text) {
  // BOM 제거
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        rows.push(row); row = [];
      } else {
        field += c;
      }
    }
  }
  if (field || row.length > 0) { row.push(field); rows.push(row); }

  // 빈 trailing 행 제거
  while (rows.length > 0 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') {
    rows.pop();
  }
  if (rows.length === 0) return { headers: [], rows: [] };

  const headers = rows[0].map((h) => h.trim());
  const dataRows = rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] || '').trim(); });
    return obj;
  });
  return { headers, rows: dataRows };
}

// ── CSV-03 HeaderValidator ───────────────────────────────────────

export function validateHeaders(headers) {
  const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  return { valid: missing.length === 0, missing };
}

// ── CSV-04 RowValidator ───────────────────────────────────────────

export function validateRow(row, gameCode) {
  const errors = [];
  if (!row.question_text || !row.question_text.trim())
    errors.push({ column: 'question_text', error_type: 'MISSING_REQUIRED', message: 'question_text는 필수입니다.' });
  if (!row.answer || !row.answer.trim())
    errors.push({ column: 'answer', error_type: 'MISSING_REQUIRED', message: 'answer는 필수입니다.' });
  if (!row.game_code || !row.game_code.trim())
    errors.push({ column: 'game_code', error_type: 'MISSING_REQUIRED', message: 'game_code는 필수입니다.' });
  if (!row.question_type || !row.question_type.trim())
    errors.push({ column: 'question_type', error_type: 'MISSING_REQUIRED', message: 'question_type는 필수입니다.' });
  if (row.question_text && row.question_text.length > 2000)
    errors.push({ column: 'question_text', error_type: 'INVALID_TYPE', message: 'question_text는 2000자 이하여야 합니다.' });
  if (row.extra_data && row.extra_data.trim()) {
    try { JSON.parse(row.extra_data); }
    catch (e) {
      errors.push({ column: 'extra_data', error_type: 'INVALID_EXTRA_DATA', message: 'extra_data는 유효한 JSON이어야 합니다.' });
    }
  }
  // 게임별 검증
  if (gameCode) {
    const validator = getGameValidator(gameCode);
    if (validator) {
      const gr = validator(row);
      errors.push(...gr.errors);
    }
  }
  return { valid: errors.length === 0, errors };
}

// ── CSV-07 DuplicateValidator ────────────────────────────────────

export async function checkDuplicates(svc, academyId, gameCode, validRows) {
  const existing = await svc.entities.Question.filter(
    { owner_type: 'ACADEMY', academy_id: academyId, game_code: gameCode, status: 'ACTIVE' },
    '-created_date', 500
  );
  const norm = (s) => (s || '').trim().toLowerCase();
  const existingKeys = new Set(existing.map((q) => `${norm(q.question_text)}|${norm(q.answer)}`));
  const batchKeys = new Set();
  const dupIdx = new Set();
  validRows.forEach((r, idx) => {
    const key = `${norm(r.question_text)}|${norm(r.answer)}`;
    if (existingKeys.has(key) || batchKeys.has(key)) {
      dupIdx.add(idx);
    } else {
      batchKeys.add(key);
    }
  });
  return dupIdx;
}

// ── Full Pipeline ────────────────────────────────────────────────

export async function runPipeline(svc, fileUrl, academyId) {
  // Fetch file
  let response;
  try {
    response = await fetch(fileUrl);
  } catch (e) {
    return { error: { error_code: 'CSV-001', error_message: '파일을 다운로드할 수 없습니다.' } };
  }
  if (!response.ok) {
    return { error: { error_code: 'CSV-001', error_message: '파일을 다운로드할 수 없습니다.' } };
  }
  const text = await response.text();

  // Empty file
  if (!text || !text.trim()) {
    return { error: { error_code: 'CSV-002', error_message: '빈 파일입니다.' } };
  }

  // Parse
  const { headers, rows } = parseCSV(text);

  // Row limit
  if (rows.length > MAX_ROWS) {
    return { error: { error_code: 'CSV-013', error_message: `행 제한(${MAX_ROWS}) 초과: ${rows.length}행` } };
  }

  // Header validation
  const hv = validateHeaders(headers);
  if (hv.missing.length > 0) {
    return { error: { error_code: 'CSV-003', error_message: `필수 컬럼 누락: ${hv.missing.join(', ')}` } };
  }

  // Determine game_code from first row
  const gameCode = rows[0]?.game_code?.trim();
  const questionType = rows[0]?.question_type?.trim();
  if (!gameCode) {
    return { error: { error_code: 'CSV-005', error_message: 'game_code를 확인할 수 없습니다.' } };
  }

  // Game validation
  if (!isImportableGame(gameCode)) {
    return { error: { error_code: 'CSV-005', error_message: `지원하지 않는 게임: ${gameCode}. 현재 GAME-006만 CSV import 가능.` } };
  }

  // Row validation
  const validRows = [];
  const invalidRows = [];
  const errors = [];

  rows.forEach((r, idx) => {
    const rowNum = idx + 2; // header = row 1
    if (r.game_code && r.game_code.trim() !== gameCode) {
      errors.push({
        row_number: rowNum, column_name: 'game_code', error_type: 'INVALID_GAME',
        error_message: `game_code 불일치: 예상 ${gameCode}, 실제 ${r.game_code}`,
        raw_data: JSON.stringify(r).slice(0, 500),
      });
      invalidRows.push({ row: r, rowNum, errors: [{ column: 'game_code', error_type: 'INVALID_GAME', message: 'game_code 불일치' }] });
      return;
    }
    const rr = validateRow(r, gameCode);
    if (rr.valid) {
      validRows.push(r);
    } else {
      rr.errors.forEach((e) => errors.push({
        row_number: rowNum, column_name: e.column, error_type: e.error_type,
        error_message: e.message, raw_data: JSON.stringify(r).slice(0, 500),
      }));
      invalidRows.push({ row: r, rowNum, errors: rr.errors });
    }
  });

  // Duplicate check
  const dupIdx = await checkDuplicates(svc, academyId, gameCode, validRows);
  const duplicateRows = [];
  const uniqueValidRows = [];
  validRows.forEach((r, idx) => {
    if (dupIdx.has(idx)) {
      duplicateRows.push(r);
      errors.push({
        row_number: rows.indexOf(r) + 2, column_name: 'question_text',
        error_type: 'DUPLICATE', error_message: '중복 문제입니다.',
        raw_data: JSON.stringify(r).slice(0, 500),
      });
    } else {
      uniqueValidRows.push(r);
    }
  });

  return {
    game_code: gameCode,
    question_type: questionType,
    total_rows: rows.length,
    valid_rows: uniqueValidRows.length,
    invalid_rows: invalidRows.length,
    duplicate_rows: duplicateRows.length,
    errors,
    sample_valid: uniqueValidRows.slice(0, 5),
    sample_invalid: invalidRows.slice(0, 5),
    sample_duplicates: duplicateRows.slice(0, 5),
    importRows: uniqueValidRows,
  };
}

// ── CSV-10 ImportQuestions ───────────────────────────────────────

function rowToQuestion(row, academyId, batchId) {
  const q = {
    owner_type: 'ACADEMY',
    academy_id: academyId,
    source_type: 'CSV',
    upload_batch_id: batchId,
    status: 'ACTIVE',
    game_code: row.game_code,
    question_type: row.question_type,
    question_text: row.question_text,
    answer: row.answer,
  };
  if (row.category) q.category = row.category;
  if (row.level) q.level = row.level;
  if (row.option_1) q.option_1 = row.option_1;
  if (row.option_2) q.option_2 = row.option_2;
  if (row.option_3) q.option_3 = row.option_3;
  if (row.option_4) q.option_4 = row.option_4;
  if (row.explanation) q.explanation = row.explanation;
  if (row.image_url) q.image_url = row.image_url;
  if (row.audio_url) q.audio_url = row.audio_url;
  if (row.extra_data && row.extra_data.trim()) {
    try { q.extra_data = JSON.parse(row.extra_data); } catch (e) { /* skip */ }
  }
  return q;
}

export async function importValidRows(svc, fileUrl, academyId, batchId) {
  const pipeline = await runPipeline(svc, fileUrl, academyId);
  if (pipeline.error) return pipeline;

  const importRows = pipeline.importRows;
  if (importRows.length === 0) {
    return { error: { error_code: 'CSV-007', error_message: '등록할 유효한 행이 없습니다.' } };
  }

  const questions = importRows.map((r) => rowToQuestion(r, academyId, batchId));
  let imported = 0;
  let failed = 0;
  const BATCH = 100;
  for (let i = 0; i < questions.length; i += BATCH) {
    const chunk = questions.slice(i, i + BATCH);
    try {
      await svc.entities.Question.bulkCreate(chunk);
      imported += chunk.length;
    } catch (e) {
      failed += chunk.length;
    }
  }
  return { imported_rows: imported, failed_rows: failed };
}

// ── CSV-05 AcademyResolver (HQ target validation) ────────────────

export async function validateTargetAcademy(svc, academyId) {
  let academy;
  try { academy = await svc.entities.Academy.get(academyId); }
  catch (e) { return { error: { error_code: 'CSV-010', error_message: '대상 학원을 찾을 수 없습니다.' } }; }
  if (!academy) return { error: { error_code: 'CSV-010', error_message: '대상 학원을 찾을 수 없습니다.' } };
  if (academy.status === 'TERMINATED') {
    return { error: { error_code: 'CSV-010', error_message: '종료된 학원에는 업로드할 수 없습니다.' } };
  }
  return { academy };
}