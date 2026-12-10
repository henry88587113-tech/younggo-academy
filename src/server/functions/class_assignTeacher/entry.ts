import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy, assertTeacherInAcademy } from '../../shared/academyPeople.ts';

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

    const teacherCheck = await assertTeacherInAcademy(svc, body.teacher_id || null, academy_id);
    if (teacherCheck.error) return jsonResponse(teacherCheck.error);

    const updated = await svc.entities.AcademyClass.update(id, { teacher_id: teacherCheck.teacher_id || null });
    return jsonResponse({ success: true, data: { class: updated } });
  } catch (error) {
    return jsonResponse(fail('CLASS-002', error.message), { status: 500 });
  }
}