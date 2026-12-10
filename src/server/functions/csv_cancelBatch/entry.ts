import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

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

    if (batch.status === 'IMPORTING' || batch.status === 'COMPLETED' || batch.status === 'CANCELLED') {
      return jsonResponse(fail('CSV-011', `현재 상태(${batch.status})에서는 취소할 수 없습니다.`));
    }

    await svc.entities.CSVUploadBatch.update(batch_id, {
      status: 'CANCELLED',
      completed_at: new Date().toISOString(),
    });

    return jsonResponse({ success: true, data: { batch_id, status: 'CANCELLED' } });
  } catch (error) {
    return jsonResponse(fail('CSV-001', error.message), { status: 500 });
  }
}