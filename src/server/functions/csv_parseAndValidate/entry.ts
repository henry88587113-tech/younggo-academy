import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { runPipeline } from '../../shared/csvPipeline.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);
    const batch_id = body.batch_id;
    if (!batch_id) return jsonResponse(fail('CSV-001', 'batch_id는 필수입니다.'));

    let svc;
    const userClient = base44.asServiceRole;
    let batch;
    try { batch = await userClient.entities.CSVUploadBatch.get(batch_id); }
    catch (e) { return jsonResponse(fail('CSV-001', '배치를 찾을 수 없습니다.')); }
    if (!batch) return jsonResponse(fail('CSV-001', '배치를 찾을 수 없습니다.'));

    if (batch.source === 'HEADQUARTERS') {
      const hqCtx = await resolveHQ(base44);
      if (hqCtx.error) return jsonResponse(hqCtx.error);
      svc = hqCtx.svc;
    } else {
      const ctx = await resolveAcademy(base44);
      if (ctx.error) return jsonResponse(ctx.error);
      if (ctx.academy_id !== batch.academy_id) {
        return jsonResponse(fail('CSV-009', '다른 학원 데이터에 접근할 수 없습니다.'));
      }
      svc = ctx.svc;
    }

    // VALIDATING
    await svc.entities.CSVUploadBatch.update(batch_id, { status: 'VALIDATING' });

    // Delete old errors
    await svc.entities.CSVUploadError.deleteMany({ batch_id });

    // Run pipeline
    const pipeline = await runPipeline(svc, batch.file_url, batch.academy_id);
    if (pipeline.error) {
      await svc.entities.CSVUploadBatch.update(batch_id, {
        status: 'FAILED',
        error_summary: pipeline.error.error_message,
        completed_at: new Date().toISOString(),
      });
      return jsonResponse(pipeline.error);
    }

    // Create error records
    if (pipeline.errors.length > 0) {
      const errorRecords = pipeline.errors.map((e) => ({
        batch_id,
        row_number: e.row_number,
        column_name: e.column_name || '',
        error_type: e.error_type,
        error_message: e.error_message,
        raw_data: e.raw_data || '',
      }));
      try { await svc.entities.CSVUploadError.bulkCreate(errorRecords); }
      catch (e) { /* non-fatal */ }
    }

    // Determine status
    const status = pipeline.valid_rows > 0 ? 'READY' : 'FAILED';

    await svc.entities.CSVUploadBatch.update(batch_id, {
      status,
      game_code: pipeline.game_code,
      question_type: pipeline.question_type,
      total_rows: pipeline.total_rows,
      valid_rows: pipeline.valid_rows,
      invalid_rows: pipeline.invalid_rows,
      duplicate_rows: pipeline.duplicate_rows,
      preview_data: {
        sample_valid: pipeline.sample_valid,
        sample_invalid: pipeline.sample_invalid,
        sample_duplicates: pipeline.sample_duplicates,
      },
      error_summary: pipeline.valid_rows === 0 ? '유효한 행이 없습니다.' : '',
    });

    return jsonResponse({
      success: true,
      data: {
        batch_id,
        game_code: pipeline.game_code,
        question_type: pipeline.question_type,
        total_rows: pipeline.total_rows,
        valid_rows: pipeline.valid_rows,
        invalid_rows: pipeline.invalid_rows,
        duplicate_rows: pipeline.duplicate_rows,
        sample_valid: pipeline.sample_valid,
        sample_invalid: pipeline.sample_invalid,
        sample_duplicates: pipeline.sample_duplicates,
        errors: pipeline.errors,
        status,
      },
    });
  } catch (error) {
    return jsonResponse(fail('CSV-008', error.message), { status: 500 });
  }
}