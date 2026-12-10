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

    if (body.student_name !== undefined && !String(body.student_name).trim()) {
      return jsonResponse(fail('STUDENT-002', '학생 이름은 필수입니다.'));
    }
    if (body.student_number) {
      const dup = await svc.entities.StudentProfile.filter({ academy_id, student_number: body.student_number });
      if (dup && dup.some((s) => s.id !== id)) {
        return jsonResponse(fail('STUDENT-003', '이미 존재하는 학생 번호입니다. (STUDENT-DUPLICATE-NUMBER)'));
      }
    }

    const classCheck = await assertClassInAcademy(svc, body.class_id !== undefined ? body.class_id : own.record.class_id, academy_id);
    if (classCheck.error) return jsonResponse(classCheck.error);

    const update = {
      student_number: body.student_number !== undefined ? body.student_number : own.record.student_number,
      student_name: body.student_name !== undefined ? String(body.student_name).trim() : own.record.student_name,
      nickname: body.nickname !== undefined ? body.nickname : own.record.nickname,
      class_id: classCheck.class_id || null,
      level: body.level !== undefined ? body.level : own.record.level,
      status: body.status || own.record.status,
    };
    const updated = await svc.entities.StudentProfile.update(id, update);
    return jsonResponse({ success: true, data: { student: updated } });
  } catch (error) {
    return jsonResponse(fail('STUDENT-002', error.message), { status: 500 });
  }
}