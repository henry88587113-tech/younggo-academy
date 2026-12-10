import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { findAcademyByCode } from '../../shared/academySiteAuth.ts';
import {
  ABSENCE_MEMO_MAX,
  absenceReasonMeta,
  daysBetween,
  isValidAbsenceDate,
  koreanDateLabel,
  todayInSeoul,
} from '../../shared/absenceReply.ts';

/**
 * absence_submitReason
 * 학부모가 사유 버튼 하나를 눌렀을 때 저장한다. (공개 함수 · 인증 불필요)
 *
 * - 같은 학생 + 같은 날짜에 이미 응답이 있으면 덮어쓴다(사유 변경 허용).
 * - 저장 위치: AbsenceReason (academy_id, student_id, attendance_date)
 * - 원장님 출석관리 행과 원장님 AI 비서가 이 레코드를 바로 읽는다.
 */

const ERROR_PREFIX = 'ABSENCE-SUBMIT';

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
    const reasonCode = typeof body.reason_code === 'string' ? body.reason_code.trim().toUpperCase() : '';
    const memoRaw = typeof body.memo === 'string' ? body.memo : '';

    if (!code || !studentId) {
      return fail(ERROR_PREFIX + '-001', '링크에 학원 코드나 학생 정보가 없습니다. 학원에 다시 링크를 요청해 주세요.');
    }

    const meta = absenceReasonMeta(reasonCode);
    if (!meta) {
      return fail(ERROR_PREFIX + '-002', '사유를 선택해 주세요.');
    }

    const memo = memoRaw.replace(/\s+/g, ' ').trim();
    if (memo.length > ABSENCE_MEMO_MAX) {
      return fail(ERROR_PREFIX + '-003', `메모는 ${ABSENCE_MEMO_MAX}자까지 남길 수 있습니다.`);
    }

    const today = todayInSeoul();
    const date = rawDate && isValidAbsenceDate(rawDate) ? rawDate : today;
    if (date > today) {
      return fail(ERROR_PREFIX + '-004', '아직 오지 않은 날짜에는 사유를 남길 수 없습니다.');
    }
    if (daysBetween(date, today) > 60) {
      return fail(ERROR_PREFIX + '-005', '오래된 링크입니다. 학원에 다시 링크를 요청해 주세요.');
    }

    const academy = await findAcademyByCode(svc, code);
    if (!academy) {
      return fail(ERROR_PREFIX + '-006', '학원 정보를 찾을 수 없습니다. 링크를 다시 확인해 주세요.', 404);
    }
    if (academy.status === 'SUSPENDED' || academy.status === 'TERMINATED') {
      return fail(ERROR_PREFIX + '-007', '지금은 접근할 수 없는 학원입니다.', 403);
    }

    let student = null;
    try {
      student = await svc.entities.StudentProfile.get(studentId);
    } catch (e) {
      student = null;
    }
    if (!student || student.academy_id !== academy.id || student.status !== 'ACTIVE') {
      return fail(ERROR_PREFIX + '-008', '재원 중인 학생 정보를 찾을 수 없습니다. 학원에 문의해 주세요.', 404);
    }

    const nowIso = new Date().toISOString();
    const existingRows = await svc.entities.AbsenceReason.filter(
      { academy_id: academy.id, student_id: student.id, attendance_date: date },
      '-created_date',
      5
    );
    const existing = (existingRows || [])[0] || null;

    const payload = {
      academy_id: academy.id,
      student_id: student.id,
      student_name: student.student_name || '',
      class_id: student.class_id || null,
      attendance_date: date,
      reason_code: meta.code,
      reason_label: meta.label,
      reason_emoji: meta.emoji,
      memo,
      submitted_at: nowIso,
      submitted_by: 'PARENT_LINK',
    };

    let saved = null;
    if (existing) {
      saved = await svc.entities.AbsenceReason.update(existing.id, {
        ...payload,
        updated_at: nowIso,
        change_count: (Number(existing.change_count) || 1) + 1,
      });
    } else {
      saved = await svc.entities.AbsenceReason.create({
        ...payload,
        created_at: nowIso,
        change_count: 1,
      });
    }

    return jsonResponse({
      ok: true,
      data: {
        student_name: student.student_name || '',
        date,
        date_label: koreanDateLabel(date, today),
        reason: { code: meta.code, label: meta.label, emoji: meta.emoji },
        memo: saved?.memo || memo,
        submitted_at: nowIso,
        replaced: !!existing,
        message: existing
          ? '사유를 새로 바꿔서 저장했어요.'
          : '사유가 원장님께 바로 전달됐어요.',
      },
    });
  } catch (error) {
    return jsonResponse(
      { ok: false, error: { code: ERROR_PREFIX + '-500', message: error?.message || '사유를 저장하지 못했습니다.' } },
      { status: 500 }
    );
  }
}
