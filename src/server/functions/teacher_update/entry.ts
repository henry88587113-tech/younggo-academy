import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy } from '../../shared/academyPeople.ts';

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

    if (body.teacher_name !== undefined && !String(body.teacher_name).trim()) {
      return jsonResponse(fail('TEACHER-002', '강사 이름은 필수입니다.'));
    }

    const update = {
      teacher_name: body.teacher_name !== undefined ? String(body.teacher_name).trim() : own.record.teacher_name,
      teacher_code: body.teacher_code !== undefined ? body.teacher_code : own.record.teacher_code,
      status: body.status || own.record.status,
    };
    const updated = await svc.entities.TeacherProfile.update(id, update);
    return jsonResponse({ success: true, data: { teacher: updated } });
  } catch (error) {
    return jsonResponse(fail('TEACHER-002', error.message), { status: 500 });
  }
}