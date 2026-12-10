import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy, assertClassInAcademy } from '../../shared/academyPeople.ts';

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

    const classCheck = await assertClassInAcademy(svc, body.class_id || null, academy_id);
    if (classCheck.error) return jsonResponse(classCheck.error);

    const updated = await svc.entities.StudentProfile.update(id, { class_id: classCheck.class_id || null });
    return jsonResponse({ success: true, data: { student: updated } });
  } catch (error) {
    return jsonResponse(fail('STUDENT-002', error.message), { status: 500 });
  }
}