import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext } from '../../shared/attendanceAuth.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import {
  ABSENCE_REASON_OPTIONS,
  absenceReasonMeta,
  isValidAbsenceDate,
  koreanDateLabel,
  todayInSeoul,
} from '../../shared/absenceReply.ts';

/**
 * absence_listResponses
 * 원장/관리자/담당강사가 특정 날짜의 학부모 결석 사유 응답을 모아 본다.
 * (출석관리 페이지 요약 + 원장님 AI 비서 "결석 사유 응답 모아보기" 공용)
 *
 * 권한: resolveAttendanceManagerContext (academy 는 서버가 결정)
 *   - OWNER/ADMIN → 학원 전체
 *   - TEACHER     → 담당 반 학생만
 */

const ERROR_PREFIX = 'ABSENCE-LIST';
const MAX_RESPONSES = 500;
const MAX_STUDENTS = 500;

function fail(code, message, status) {
  return jsonResponse({ ok: false, error: { code, message } }, { status: status || 400 });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return fail(ctx.error_code, ctx.error_message, 403);
    }

    const svc = base44.asServiceRole;
    const academyId = ctx.academy.id;
    const body = await getJsonBody(req);

    const today = todayInSeoul();
    const rawDate = typeof body.attendance_date === 'string' ? body.attendance_date.slice(0, 10) : '';
    const date = rawDate && isValidAbsenceDate(rawDate) ? rawDate : today;

    const rows = await svc.entities.AbsenceReason.filter(
      { academy_id: academyId, attendance_date: date },
      '-submitted_at',
      MAX_RESPONSES
    );
    if ((rows || []).length === MAX_RESPONSES) {
      return fail(ERROR_PREFIX + '-001', '응답이 너무 많습니다. 날짜를 나눠서 확인해 주세요.', 400);
    }

    /* 담당 강사는 자기 반 학생 응답만 본다 */
    let classById = {};
    if (ctx.actorRole === 'TEACHER') {
      const students = await svc.entities.StudentProfile.filter(
        { academy_id: academyId, status: 'ACTIVE' },
        'student_name',
        MAX_STUDENTS
      );
      for (const s of students || []) classById[s.id] = s.class_id || null;
    }

    const visible = (rows || []).filter((r) => {
      if (ctx.actorRole !== 'TEACHER') return true;
      const classId = r.class_id || classById[r.student_id] || null;
      if (!classId) return false;
      return (ctx.allowedClassIds || []).includes(classId);
    });

    const classNameCache = {};
    const resolveClassName = async (classId) => {
      if (!classId) return null;
      if (classNameCache[classId] !== undefined) return classNameCache[classId];
      let name = null;
      try {
        const cls = await svc.entities.AcademyClass.get(classId);
        if (cls && cls.academy_id === academyId) name = cls.class_name || null;
      } catch (e) {
        name = null;
      }
      classNameCache[classId] = name;
      return name;
    };

    const responses = [];
    for (const r of visible) {
      const meta = absenceReasonMeta(r.reason_code);
      const classId = r.class_id || classById[r.student_id] || null;
      responses.push({
        id: r.id,
        student_id: r.student_id,
        student_name: r.student_name || '',
        class_id: classId,
        class_name: await resolveClassName(classId),
        reason_code: r.reason_code,
        reason_label: meta ? meta.label : r.reason_label || r.reason_code,
        reason_emoji: meta ? meta.emoji : r.reason_emoji || '',
        memo: r.memo || '',
        submitted_at: r.submitted_at || r.updated_date || r.created_date || null,
      });
    }

    const summary = { total: responses.length };
    for (const opt of ABSENCE_REASON_OPTIONS) {
      summary[opt.code] = responses.filter((r) => r.reason_code === opt.code).length;
    }

    return jsonResponse({
      ok: true,
      date,
      date_label: koreanDateLabel(date, today),
      summary,
      responses,
      reasons: ABSENCE_REASON_OPTIONS,
    });
  } catch (error) {
    return jsonResponse(
      { ok: false, error: { code: ERROR_PREFIX + '-500', message: error?.message || '결석 사유 응답을 불러오지 못했습니다.' } },
      { status: 500 }
    );
  }
}
