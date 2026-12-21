import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail, assertOwnAcademy, assertTeacherInAcademy } from '../../shared/academyPeople.ts';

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

    if (body.class_name !== undefined && !String(body.class_name).trim()) {
      return jsonResponse(fail('CLASS-002', '반 이름은 필수입니다.'));
    }

    const teacherCheck = await assertTeacherInAcademy(svc, body.teacher_id !== undefined ? body.teacher_id : own.record.teacher_id, academy_id);
    if (teacherCheck.error) return jsonResponse(teacherCheck.error);

    // 주간 시간표용 선택 필드 — 요청에 없으면 기존 값을 그대로 둔다
    const prev = own.record || {};
    const days = body.days !== undefined ? normalizeDays(body.days) : normalizeDays(prev.days);
    const start_time = body.start_time !== undefined ? cleanTime(body.start_time) : (prev.start_time || '');
    const end_time = body.end_time !== undefined ? cleanTime(body.end_time) : (prev.end_time || '');
    if (start_time && end_time && start_time >= end_time) {
      return jsonResponse(fail('CLASS-004', '종료 시간은 시작 시간보다 늦어야 합니다.'));
    }
    const room = body.room !== undefined ? String(body.room || '').trim().slice(0, 30) : (prev.room || '');

    const update = {
      class_name: body.class_name !== undefined ? String(body.class_name).trim() : own.record.class_name,
      class_code: body.class_code !== undefined ? body.class_code : own.record.class_code,
      teacher_id: teacherCheck.teacher_id || null,
      status: body.status || own.record.status,
      days,
      start_time,
      end_time,
      room,
    };
    const updated = await svc.entities.AcademyClass.update(id, update);
    return jsonResponse({ success: true, data: { class: updated } });
  } catch (error) {
    return jsonResponse(fail('CLASS-002', error.message), { status: 500 });
  }
}