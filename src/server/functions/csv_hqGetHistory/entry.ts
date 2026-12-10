import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);
    const hqCtx = await resolveHQ(base44);
    if (hqCtx.error) return jsonResponse(hqCtx.error);

    const query = {};
    if (body.academy_id) query.academy_id = body.academy_id;

    const batches = await hqCtx.svc.entities.CSVUploadBatch.filter(
      query,
      '-created_date',
      50
    );

    return jsonResponse({ success: true, data: { batches } });
  } catch (error) {
    return jsonResponse(fail('CSV-001', error.message), { status: 500 });
  }
}