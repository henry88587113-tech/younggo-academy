import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy } from '../../shared/academyPeople.ts';

const STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const id = body.id;
    if (!id) return jsonResponse(fail('TEACHER-001', '강사 ID가 필요합니다.'));
    const own = await assertOwnAcademy(svc, 'TeacherProfile', id, academy_id, 'TEACHER-001', 'TEACHER-003');
    if (own.error) return jsonResponse(own.error);

    if (!STATUSES.includes(body.status)) {
      return jsonResponse(fail('TEACHER-002', '유효하지 않은 상태입니다.'));
    }
    const updated = await svc.entities.TeacherProfile.update(id, { status: body.status });
    return jsonResponse({ success: true, data: { teacher: updated } });
  } catch (error) {
    return jsonResponse(fail('TEACHER-002', error.message), { status: 500 });
  }
}