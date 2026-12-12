import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';

/**
 * homework_ackReminders (Student)
 * 학생이 알림창을 열면 선생님 알림을 읽음 처리한다.
 *  - resolveStudentPlayContext() 로 본인 확인 후, 본인 알림만 갱신한다.
 */
const MAX_ACK = 50;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentPlayContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error_code, message: ctx.error_message } },
        { status: 403 }
      );
    }
    const studentId = ctx.profile.id;
    const academyId = ctx.academy.id;
    const svc = base44.asServiceRole;

    const rows = await svc.entities.HomeworkReminder.filter(
      { academy_id: academyId, student_id: studentId, read: false },
      '-created_date',
      MAX_ACK
    ).catch(() => []);

    let updated = 0;
    for (const r of rows || []) {
      try {
        await svc.entities.HomeworkReminder.update(r.id, {
          read: true,
          read_at: new Date().toISOString(),
        });
        updated += 1;
      } catch (e) {
        /* 개별 실패는 무시 — 알림창은 계속 동작 */
      }
    }

    return jsonResponse({ ok: true, data: { updated } });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: { code: 'HOMEWORK-ACK-500', message: error?.message || '알림 읽음 처리에 실패했습니다.' },
      },
      { status: 500 }
    );
  }
}
