import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import { importValidRows } from '../../shared/csvPipeline.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);
    const batch_id = body.batch_id;
    if (!batch_id) return jsonResponse(fail('CSV-001', 'batch_id는 필수입니다.'));

    let svc;
    let batch;
    try { batch = await base44.asServiceRole.entities.CSVUploadBatch.get(batch_id); }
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

    if (batch.status !== 'READY') {
      return jsonResponse(fail('CSV-011', '배치가 READY 상태가 아닙니다. 먼저 검증을 완료하세요.'));
    }

    // IMPORTING
    await svc.entities.CSVUploadBatch.update(batch_id, { status: 'IMPORTING' });

    // Import
    const result = await importValidRows(svc, batch.file_url, batch.academy_id, batch_id);
    if (result.error) {
      await svc.entities.CSVUploadBatch.update(batch_id, {
        status: 'FAILED',
        error_summary: result.error.error_message,
        completed_at: new Date().toISOString(),
      });
      return jsonResponse(result.error);
    }

    // Determine final status
    // PARTIAL: some rows had validation errors/duplicates (even if all valid rows imported)
    let finalStatus = 'COMPLETED';
    if (batch.invalid_rows > 0 || batch.duplicate_rows > 0 || result.failed_rows > 0) finalStatus = 'PARTIAL';
    if (result.imported_rows === 0) finalStatus = 'FAILED';

    await svc.entities.CSVUploadBatch.update(batch_id, {
      status: finalStatus,
      imported_rows: result.imported_rows,
      error_summary: result.failed_rows > 0 ? `${result.failed_rows}행 저장 실패` : '',
      completed_at: new Date().toISOString(),
    });

    return jsonResponse({
      success: true,
      data: {
        batch_id,
        imported_rows: result.imported_rows,
        failed_rows: result.failed_rows,
        status: finalStatus,
      },
    });
  } catch (error) {
    return jsonResponse(fail('CSV-008', error.message), { status: 500 });
  }
}