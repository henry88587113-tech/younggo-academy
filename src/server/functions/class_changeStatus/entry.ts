import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy } from '../../shared/academyPeople.ts';

const STATUSES = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const id = body.id;
    if (!id) return jsonResponse(fail('CLASS-001', '반 ID가 필요합니다.'));
    const own = await assertOwnAcademy(svc, 'AcademyClass', id, academy_id, 'CLASS-001', 'CLASS-003');
    if (own.error) return jsonResponse(own.error);

    if (!STATUSES.includes(body.status)) {
      return jsonResponse(fail('CLASS-002', '유효하지 않은 상태입니다.'));
    }
    const updated = await svc.entities.AcademyClass.update(id, { status: body.status });
    return jsonResponse({ success: true, data: { class: updated } });
  } catch (error) {
    return jsonResponse(fail('CLASS-002', error.message), { status: 500 });
  }
}