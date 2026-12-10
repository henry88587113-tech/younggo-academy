import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { findAcademyByCode } from '../../shared/academySiteAuth.ts';
import {
  ABSENCE_REASON_OPTIONS,
  absenceReasonMeta,
  daysBetween,
  isValidAbsenceDate,
  koreanDateLabel,
  todayInSeoul,
} from '../../shared/absenceReply.ts';

/**
 * absence_getContext
 * 학부모가 1초 응답 링크(#/p/absence?code=&student=&date=)를 열었을 때
 * 로그인 없이 화면을 그리는 데 필요한 최소 정보만 돌려준다.
 *
 * 공개 함수(인증 불필요):
 *   - 학원명·학생 이름·날짜·이미 남긴 사유만 노출한다.
 *   - 반 이름, 연락처, 성적 등 다른 정보는 내려주지 않는다.
 */

const ERROR_PREFIX = 'ABSENCE-CTX';

function fail(code, message, status) {
  return jsonResponse({ ok: false, error: { code, message } }, { status: status || 400 });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const studentId = typeof body.student === 'string' ? body.student.trim() : '';
    const rawDate = typeof body.date === 'string' ? body.date.trim() : '';

    if (!code || !studentId) {
      return fail(ERROR_PREFIX + '-001', '링크에 학원 코드나 학생 정보가 없습니다. 학원에 다시 링크를 요청해 주세요.');
    }

    const today = todayInSeoul();
    const date = rawDate && isValidAbsenceDate(rawDate) ? rawDate : today;
    if (date > today) {
      return fail(ERROR_PREFIX + '-002', '아직 오지 않은 날짜입니다. 링크를 다시 확인해 주세요.');
    }
    if (daysBetween(date, today) > 60) {
      return fail(ERROR_PREFIX + '-003', '오래된 링크입니다. 학원에 다시 링크를 요청해 주세요.');
    }

    const academy = await findAcademyByCode(svc, code);
    if (!academy) {
      return fail(ERROR_PREFIX + '-004', '학원 정보를 찾을 수 없습니다. 링크를 다시 확인해 주세요.', 404);
    }
    if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
      return fail(ERROR_PREFIX + '-005', '지금은 접근할 수 없는 학원입니다.', 403);
    }

    let student = null;
    try {
      student = await svc.entities.StudentProfile.get(studentId);
    } catch (e) {
      student = null;
    }
    if (!student || student.academy_id !== academy.id || student.status !== 'ACTIVE') {
      return fail(ERROR_PREFIX + '-006', '재원 중인 학생 정보를 찾을 수 없습니다. 학원에 문의해 주세요.', 404);
    }

    const existingRows = await svc.entities.AbsenceReason.filter(
      { academy_id: academy.id, student_id: student.id, attendance_date: date },
      '-created_date',
      5
    );
    const existing = (existingRows || [])[0] || null;
    const existingMeta = existing ? absenceReasonMeta(existing.reason_code) : null;

    let className = null;
    if (student.class_id) {
      try {
        const cls = await svc.entities.AcademyClass.get(student.class_id);
        if (cls && cls.academy_id === academy.id) className = cls.class_name || null;
      } catch (e) {
        className = null;
      }
    }

    return jsonResponse({
      ok: true,
      data: {
        academy: {
          name: academy.academy_name || '학원',
          code: academy.academy_code || code,
          primary_color: academy.primary_color || '#4F46E5',
        },
        student: { name: student.student_name || '학생' },
        class_name: className,
        date,
        date_label: koreanDateLabel(date, today),
        reasons: ABSENCE_REASON_OPTIONS,
        existing: existing
          ? {
              code: existing.reason_code,
              label: existingMeta ? `${existingMeta.emoji} ${existingMeta.label}` : existing.reason_code,
              memo: existing.memo || '',
              submitted_at: existing.submitted_at || existing.updated_date || existing.created_date || null,
            }
          : null,
      },
    });
  } catch (error) {
    return jsonResponse(
      { ok: false, error: { code: ERROR_PREFIX + '-500', message: error?.message || ' 정보를 불러오지 못했습니다.' } },
      { status: 500 }
    );
  }
}
