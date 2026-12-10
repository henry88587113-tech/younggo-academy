import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertClassInAcademy } from '../../shared/academyPeople.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const student_name = (body.student_name || '').trim();
    if (!student_name) return jsonResponse(fail('STUDENT-002', '학생 이름은 필수입니다.'));

    const student_number = (body.student_number || '').trim();
    if (student_number) {
      const dup = await svc.entities.StudentProfile.filter({ academy_id, student_number });
      if (dup && dup.length > 0) {
        return jsonResponse(fail('STUDENT-003', '이미 존재하는 학생 번호입니다. (STUDENT-DUPLICATE-NUMBER)'));
      }
    }

    const classCheck = await assertClassInAcademy(svc, body.class_id || null, academy_id);
    if (classCheck.error) return jsonResponse(classCheck.error);

    // V1: StudentProfile은 로그인 계정 없이 생성 (user_id: null)
    // 로그인 계정 연결은 student_linkAccount Function을 통해서만 수행된다.
    // 클라이언트가 body.user_id를 보내더라도 무시한다.
    const created = await svc.entities.StudentProfile.create({
      academy_id,
      user_id: null,
      student_number,
      student_name,
      nickname: (body.nickname || '').trim(),
      class_id: classCheck.class_id || null,
      level: (body.level || '').trim(),
      status: body.status || 'ACTIVE',
      joined_at: new Date().toISOString(),
      last_active_at: null,
    });
    return jsonResponse({ success: true, data: { student: created } });
  } catch (error) {
    return jsonResponse(fail('STUDENT-002', error.message), { status: 500 });
  }
}