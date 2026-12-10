import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertTeacherInAcademy } from '../../shared/academyPeople.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const class_name = (body.class_name || '').trim();
    if (!class_name) return jsonResponse(fail('CLASS-002', '반 이름은 필수입니다.'));

    const teacherCheck = await assertTeacherInAcademy(svc, body.teacher_id || null, academy_id);
    if (teacherCheck.error) return jsonResponse(teacherCheck.error);

    const created = await svc.entities.AcademyClass.create({
      academy_id,
      class_name,
      class_code: (body.class_code || '').trim(),
      teacher_id: teacherCheck.teacher_id || null,
      status: body.status || 'ACTIVE',
    });
    return jsonResponse({ success: true, data: { class: created } });
  } catch (error) {
    return jsonResponse(fail('CLASS-002', error.message), { status: 500 });
  }
}