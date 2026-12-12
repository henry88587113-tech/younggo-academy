import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody } from '../../shared/academyPeople.ts';

/**
 * homework_sendReminder (Academy Owner/Admin)
 * 원장님 화면에서 "알림 등록" 버튼을 누르면 학생 앱 알림창(종)에 뜨는
 * 게임 숙제 독촉 알림을 등록한다.
 *
 *  - resolveAcademy() 로 OWNER/ADMIN 권한 + academy_id 서버 결정.
 *  - student_ids 는 이 학원 소속 ACTIVE 학생만 허용 (테넌시 격리).
 *  - 같은 학생/같은 문구를 하루에 여러 번 쌓지 않도록 오늘 등록분은 건너뛴다.
 *  - 실제 문자/카톡 발송이 아니라 "앱 안 알림" 이다. (안내 문구 복사는 화면에서 처리)
 */

const ERROR_PREFIX = 'HOMEWORK-REMIND';
const MAX_STUDENTS = 200;
const MAX_MESSAGE = 500;

function fail(code, message, status) {
  return jsonResponse({ ok: false, error: { code, message } }, { status: status || 400 });
}

function todayInTimezone() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = f.formatToParts(new Date());
    let y = '';
    let m = '';
    let d = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') d = p.value;
    }
    return `${y}-${m}-${d}`;
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error.error_code, message: ctx.error.error_message } },
        { status: 403 }
      );
    }
    const { academy_id, svc } = ctx;

    const body = await getJsonBody(req);
    const studentIds = Array.isArray(body.student_ids)
      ? [...new Set(body.student_ids.filter((v) => typeof v === 'string' && v))]
      : [];
    if (studentIds.length === 0) return fail('HOMEWORK-REMIND-001', '알림을 보낼 학생을 선택해주세요.');
    if (studentIds.length > MAX_STUDENTS) {
      return fail('HOMEWORK-REMIND-002', `한 번에 최대 ${MAX_STUDENTS}명까지 보낼 수 있습니다.`);
    }

    const title = String(body.title || '게임 숙제 알림').slice(0, 60);
    const message = String(body.message || '').trim().slice(0, MAX_MESSAGE);
    if (!message) return fail('HOMEWORK-REMIND-003', '알림 문구가 비어 있습니다.');

    const allStudents = await svc.entities.StudentProfile.filter({ academy_id }, 'student_name', 500);
    const allowed = new Map();
    for (const s of allStudents || []) {
      if (s.status !== 'ACTIVE') continue;
      allowed.set(s.id, s);
    }
    const targets = studentIds.filter((id) => allowed.has(id));
    if (targets.length === 0) {
      return fail('HOMEWORK-REMIND-004', '이 학원 소속 학생이 아닙니다.');
    }

    const today = todayInTimezone();
    const existing = await svc.entities.HomeworkReminder.filter(
      { academy_id, reminder_date: today },
      '-created_date',
      500
    ).catch(() => []);
    const already = new Set((existing || []).map((r) => r.student_id));

    const nowIso = new Date().toISOString();
    const created = [];
    const skipped = [];
    for (const id of targets) {
      if (already.has(id)) {
        skipped.push(id);
        continue;
      }
      const student = allowed.get(id);
      const row = await svc.entities.HomeworkReminder.create({
        academy_id,
        student_id: id,
        class_id: student.class_id || null,
        type: 'HOMEWORK_INCOMPLETE',
        title,
        message,
        reminder_date: today,
        read: false,
        created_by_user_id: ctx.user?.id || null,
        created_by_name: ctx.user?.full_name || ctx.user?.email || '학원',
        created_at: nowIso,
      });
      created.push(row?.id || id);
    }

    return jsonResponse({
      ok: true,
      data: {
        requested: targets.length,
        created: created.length,
        skipped_already_sent_today: skipped.length,
        reminder_date: today,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: `${ERROR_PREFIX}-500`,
          message: error?.message || '알림을 등록하지 못했습니다.',
        },
      },
      { status: 500 }
    );
  }
}
