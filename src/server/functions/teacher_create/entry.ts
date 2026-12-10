import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const teacher_name = (body.teacher_name || '').trim();
    if (!teacher_name) return jsonResponse(fail('TEACHER-002', '강사 이름은 필수입니다.'));

    // V1: TeacherProfile은 로그인 계정 없이 생성 (user_id: null)
    // 로그인 계정 연결은 teacher_linkAccount Function을 통해서만 수행된다.
    // 클라이언트가 body.user_id를 보내더라도 무시한다.
    const created = await svc.entities.TeacherProfile.create({
      academy_id,
      user_id: null,
      teacher_name,
      teacher_code: (body.teacher_code || '').trim(),
      status: body.status || 'ACTIVE',
    });
    return jsonResponse({ success: true, data: { teacher: created } });
  } catch (error) {
    return jsonResponse(fail('TEACHER-002', error.message), { status: 500 });
  }
}