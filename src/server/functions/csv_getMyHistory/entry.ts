import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyQuestions.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);

    const batches = await ctx.svc.entities.CSVUploadBatch.filter(
      { academy_id: ctx.academy_id, source: 'ACADEMY' },
      '-created_date',
      20
    );

    return jsonResponse({ success: true, data: { batches } });
  } catch (error) {
    return jsonResponse(fail('CSV-001', error.message), { status: 500 });
  }
}