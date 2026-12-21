import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertTeacherInAcademy } from '../../shared/academyPeople.ts';

const DAY_KEYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
function normalizeDays(value) {
  if (!Array.isArray(value)) return [];
  const set = new Set(value.filter((d) => DAY_KEYS.includes(d)));
  return DAY_KEYS.filter((d) => set.has(d));
}
function cleanTime(value) {
  const v = String(value || '').trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
}
function badTimeRange(start, end) {
  return !!start && !!end && start >= end;
}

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

    // 주간 시간표용 선택 필드 (월·수·금 15:00~16:00) — 없어도 기존처럼 생성된다
    const days = normalizeDays(body.days);
    const start_time = cleanTime(body.start_time);
    const end_time = cleanTime(body.end_time);
    if (badTimeRange(start_time, end_time)) {
      return jsonResponse(fail('CLASS-004', '종료 시간은 시작 시간보다 늦어야 합니다.'));
    }
    const room = String(body.room || '').trim().slice(0, 30);

    const created = await svc.entities.AcademyClass.create({
      academy_id,
      class_name,
      class_code: (body.class_code || '').trim(),
      teacher_id: teacherCheck.teacher_id || null,
      status: body.status || 'ACTIVE',
      days,
      start_time,
      end_time,
      room,
    });
    return jsonResponse({ success: true, data: { class: created } });
  } catch (error) {
    return jsonResponse(fail('CLASS-002', error.message), { status: 500 });
  }
}