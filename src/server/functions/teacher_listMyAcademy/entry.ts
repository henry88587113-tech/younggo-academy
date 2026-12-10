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
    const teachers = await svc.entities.TeacherProfile.filter(query, '-created_date');

    // user_id가 있는 강사에 한해 연결된 User 이메일 enrichment
    const userIds = (teachers || []).map((t) => t.user_id).filter(Boolean);
    const emailMap = {};
    if (userIds.length > 0) {
      const users = await svc.entities.User.list();
      (users || []).forEach((u) => {
        if (userIds.includes(u.id)) emailMap[u.id] = u.email;
      });
    }
    const enriched = (teachers || []).map((t) => ({
      ...t,
      linked_email: t.user_id ? (emailMap[t.user_id] || '') : '',
    }));

    return jsonResponse({ success: true, data: { teachers: enriched } });
  } catch (error) {
    return jsonResponse(fail('TEACHER-002', error.message), { status: 500 });
  }
}