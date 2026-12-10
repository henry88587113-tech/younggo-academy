import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQContext } from '../../shared/hqAuth.ts';
import { prepareSampleImport } from '../../shared/demoSampleCsvAdapter.ts';

/**
 * demoSample_importCsv
 * 말문클릭 CSV → PLAYON TEST Question Import (HQ 전용)
 *
 * 008-A Adapter를 재사용하여 CSV를 파싱/변환한 후
 * owner_type=TEST Question으로 저장한다.
 * /demo 게임체험 전용 — 실제 학원 학생 게임에 절대 섞이지 않는다.
 *
 * Idempotent: owner_type=TEST + game_code + question_type + question_text + answer
 *            기존 TEST Question이 있으면 SKIP, overwrite하지 않는다.
 *            Academy Question(owner_type != TEST)은 조회/변경하지 않는다.
 *
 * Partial failure: 실패 건수 보고, 이미 생성된 TEST Question rollback 없음.
 *                 재실행 시 idempotent SKIP으로 복구 가능.
 *
 * 입력: { csv_text: string }
 * 인증: HQ 관리자만 (resolveHQContext)
 */
const GAME001_CODE = 'GAME-001';
const GAME006_CODE = 'GAME-006';
const WORD_TYPING = 'WORD_TYPING';
const MULTIPLE_CHOICE = 'MULTIPLE_CHOICE';

function fail(error_code, error_message) {
  return { success: false, error_code, error_message };
}

export default async function (req) {
  try {
    // 1. HQ 인증 — DB READ/WRITE 전에 거부
    const base44 = createClientFromRequest(req);
    const hqCtx = await resolveHQContext(base44);
    if (hqCtx.error) return jsonResponse(hqCtx.error);
    const { svc } = hqCtx;

    // 2. Body 파싱
    let body;
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const csvText = body.csv_text;
    if (!csvText || typeof csvText !== 'string') {
      return jsonResponse(fail('DEMO-SAMPLE-INVALID-CSV', 'csv_text는 필수입니다.'));
    }

    // 3. Adapter: source-aware import 변환 (korean + english 통합, DB Write 전 전체 완료)
    //    CSV format 판별, vocab 추출, GAME-001/006 변환을 Adapter에 위임
    const importResult = prepareSampleImport(csvText);
    if (importResult.error) return jsonResponse(importResult.error);

    const { source_format, game001: game001Questions, game006: game006Questions, valid_vocab_rows } = importResult;

    // 5. 기존 TEST Question 조회 (owner_type=TEST 범위만 — Academy Question 미접근)
    //    game_code + question_type로 격리 후 question_text + answer로 idempotent dedup
    const existingGame001 = await svc.entities.Question.filter({
      owner_type: 'TEST',
      game_code: GAME001_CODE,
      question_type: WORD_TYPING,
    });
    const existingGame006 = await svc.entities.Question.filter({
      owner_type: 'TEST',
      game_code: GAME006_CODE,
      question_type: MULTIPLE_CHOICE,
    });

    const game001Existing = new Set(
      (existingGame001 || []).map((q) => q.question_text + '\u0001' + q.answer)
    );
    const game006Existing = new Set(
      (existingGame006 || []).map((q) => q.question_text + '\u0001' + q.answer)
    );

    // 6. Import (create missing, skip existing — overwrite 없음, rollback 없음)
    const stats = {
      GAME001: { generated: game001Questions.length, created: 0, skipped: 0, failed: 0 },
      GAME006: { generated: game006Questions.length, created: 0, skipped: 0, failed: 0 },
    };

    // GAME-001 (WORD_TYPING): 한국어 뜻 → 영어 단어 입력
    for (const q of game001Questions) {
      const key = q.question_text + '\u0001' + q.answer;
      if (game001Existing.has(key)) {
        stats.GAME001.skipped++;
        continue;
      }
      try {
        await svc.entities.Question.create({
          owner_type: 'TEST',
          question_type: WORD_TYPING,
          game_code: GAME001_CODE,
          question_text: q.question_text,
          answer: q.answer,
          category: q.category || '',
          level: q.level || '',
          source_type: 'CSV',
          status: 'ACTIVE',
          extra_data: q.extra_data || { sample_source: q.source },
        });
        stats.GAME001.created++;
      } catch (e) {
        stats.GAME001.failed++;
      }
    }

    // GAME-006 (MULTIPLE_CHOICE): 영어 단어의 뜻은? → 한국어 객관식
    for (const q of game006Questions) {
      const key = q.question_text + '\u0001' + q.answer;
      if (game006Existing.has(key)) {
        stats.GAME006.skipped++;
        continue;
      }
      try {
        const options = q.options || [];
        await svc.entities.Question.create({
          owner_type: 'TEST',
          question_type: MULTIPLE_CHOICE,
          game_code: GAME006_CODE,
          question_text: q.question_text,
          answer: q.answer,
          option_1: options[0] || '',
          option_2: options[1] || '',
          option_3: options[2] || '',
          option_4: options[3] || '',
          category: q.category || '',
          level: q.level || '',
          source_type: 'CSV',
          status: 'ACTIVE',
          extra_data: q.extra_data || { sample_source: q.source },
        });
        stats.GAME006.created++;
      } catch (e) {
        stats.GAME006.failed++;
      }
    }

    // 7. Response
    return jsonResponse({
      success: true,
      data: {
        source_format: source_format,
        valid_vocab_rows: valid_vocab_rows,
        GAME001: stats.GAME001,
        GAME006: stats.GAME006,
      },
    });
  } catch (error) {
    // 내부 stack trace 노출 금지
    return jsonResponse(
      {
        success: false,
        error_code: 'DEMO-SAMPLE-IMPORT-ERROR',
        error_message: '처리 중 오류가 발생했습니다.',
      },
      { status: 500 }
    );
  }
}