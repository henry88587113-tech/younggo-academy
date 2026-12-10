import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);
    const query = { academy_id };
    if (body.status) query.status = body.status;
    if (body.class_id) query.class_id = body.class_id;
    const students = await svc.entities.StudentProfile.filter(query, '-created_date');

    // user_id가 있는 학생에 한해 연결된 User 이메일 enrichment
    const userIds = (students || []).map((s) => s.user_id).filter(Boolean);
    const emailMap = {};
    if (userIds.length > 0) {
      const users = await svc.entities.User.list();
      (users || []).forEach((u) => {
        if (userIds.includes(u.id)) emailMap[u.id] = u.email;
      });
    }
    const enriched = (students || []).map((s) => ({
      ...s,
      linked_email: s.user_id ? (emailMap[s.user_id] || '') : '',
    }));

    return jsonResponse({ success: true, data: { students: enriched } });
  } catch (error) {
    return jsonResponse(fail('STUDENT-002', error.message), { status: 500 });
  }
}