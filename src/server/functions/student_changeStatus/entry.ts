import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy } from '../../shared/academyPeople.ts';

const STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const id = body.id;
    if (!id) return jsonResponse(fail('STUDENT-001', '학생 ID가 필요합니다.'));
    const own = await assertOwnAcademy(svc, 'StudentProfile', id, academy_id, 'STUDENT-001', 'STUDENT-004');
    if (own.error) return jsonResponse(own.error);

    if (!STATUSES.includes(body.status)) {
      return jsonResponse(fail('STUDENT-002', '유효하지 않은 상태입니다.'));
    }
    const updated = await svc.entities.StudentProfile.update(id, { status: body.status });
    return jsonResponse({ success: true, data: { student: updated } });
  } catch (error) {
    return jsonResponse(fail('STUDENT-002', error.message), { status: 500 });
  }
}