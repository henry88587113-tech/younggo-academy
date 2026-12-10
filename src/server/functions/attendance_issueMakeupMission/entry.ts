import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAttendanceManagerContext,
  canManageAttendanceClass,
} from '../../shared/attendanceAuth.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { buildAbsenceReplyLink } from '../../shared/absenceReply.ts';

/**
 * attendance_issueMakeupMission
 * 원장/관리자/담당강사가 결석 학생에게 "게임 보강 미션(숙제)"을 원클릭 발급한다.
 *
 * 처리:
 *   1. resolveAttendanceManagerContext 로 권한/tenant 결정 (body.academy_id 신뢰 금지)
 *   2. 학생 / 반 / 날짜 검증 (같은 academy, 강사는 담당 반만)
 *   3. 해당 반의 그 날짜 게시 숙제 항목을 복사해 STUDENT 대상 보강 미션 생성
 *      (항목이 없으면 학원에서 사용 중인 게임 3종으로 기본 세트 구성)
 *   4. mark_absent=true 이면 AttendanceRecord 를 MANUAL ABSENT 로 기록
 *      (이미 있으면 수동 처리로 덮어쓴다 — evaluator 는 MANUAL 을 보존한다)
 *   5. 학부모 안내 문구 + 미션 요약을 반환
 *
 * 멱등성: 같은 학생/같은 날짜의 보강 미션이 이미 있으면 새로 만들지 않고 반환한다.
 */

const ERROR_PREFIX = 'ATTENDANCE-MAKEUP';
const TITLE_PREFIX = '[보강]';
const DEFAULT_TIMEZONE = 'Asia/Seoul';
const MAX_ITEMS = 5;

function fail(error_code, message, status) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

function todayInTimezone() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: DEFAULT_TIMEZONE,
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

function isValidDateString(value) {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !isNaN(d.getTime());
}

function dateOnly(value) {
  if (!value) return '';
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function formatKoreanDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return `${y}년 ${m}월 ${d}일`;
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
    const academyName = ctx.academy.academy_name || '학원';
    const academyCode = ctx.academy.academy_code || '';

    const body = await getJsonBody(req);
    const studentId = typeof body.student_id === 'string' ? body.student_id.trim() : '';
    const markAbsent = body.mark_absent !== false;

    if (!studentId) {
      return fail(ERROR_PREFIX + '-001', 'student_id는 필수입니다.');
    }

    const today = todayInTimezone();
    const attendanceDate =
      typeof body.attendance_date === 'string' && body.attendance_date
        ? body.attendance_date.slice(0, 10)
        : today;
    if (!isValidDateString(attendanceDate)) {
      return fail(ERROR_PREFIX + '-002', 'attendance_date는 YYYY-MM-DD 형식이어야 합니다.');
    }
    if (attendanceDate > today) {
      return fail(ERROR_PREFIX + '-003', '미래 날짜에는 보강 미션을 발급할 수 없습니다.');
    }

    /* 1. 학생 검증 */
    let student = null;
    try {
      student = await svc.entities.StudentProfile.get(studentId);
    } catch (e) {
      student = null;
    }
    if (!student) {
      return fail(ERROR_PREFIX + '-004', '학생을 찾을 수 없습니다.', 404);
    }
    if (student.academy_id !== academyId) {
      return fail(ERROR_PREFIX + '-005', '다른 학원 학생에게는 발급할 수 없습니다.', 403);
    }
    if (student.status !== 'ACTIVE') {
      return fail(ERROR_PREFIX + '-006', '활성 상태가 아닌 학생입니다.');
    }
    if (ctx.actorRole === 'TEACHER') {
      if (!student.class_id || !canManageAttendanceClass(ctx, student.class_id)) {
        return fail(ERROR_PREFIX + '-007', '담당하지 않는 학생입니다.', 403);
      }
    }

    /* 2. 이미 발급된 보강 미션 확인 (멱등) */
    const existingAssignments = await svc.entities.LearningAssignment.filter(
      { academy_id: academyId, student_id: studentId, target_type: 'STUDENT' },
      '-created_date',
      100
    );
    const already = (existingAssignments || []).find(
      (a) =>
        typeof a.title === 'string' &&
        a.title.startsWith(TITLE_PREFIX) &&
        dateOnly(a.assignment_date) === attendanceDate &&
        a.status !== 'CANCELLED'
    );
    if (already) {
      const replyLink = buildAbsenceReplyLink({
        academyCode,
        studentId: student.id,
        date: attendanceDate,
      });
      return jsonResponse({
        ok: true,
        already_issued: true,
        message: `이미 ${formatKoreanDate(attendanceDate)} 보강 미션이 발급되어 있습니다.`,
        assignment: {
          id: already.id,
          title: already.title,
          due_at: already.due_at,
          items: [],
        },
        absence_reply_link: replyLink,
        parent_message: buildParentMessage({
          academyName,
          studentName: student.student_name,
          dateLabel: attendanceDate === today ? '오늘' : formatKoreanDate(attendanceDate),
          missionTitle: already.title,
          itemNames: [],
          dueLabel: already.due_at ? String(already.due_at).slice(0, 10) : '',
          replyLink,
        }),
      });
    }

    /* 3. 복사할 항목 정하기 — 그 반의 그 날짜 게시 숙제 */
    const classAssignments = student.class_id
      ? await svc.entities.LearningAssignment.filter(
          { academy_id: academyId, class_id: student.class_id, status: 'PUBLISHED' },
          '-assignment_date',
          100
        )
      : [];
    const source = (classAssignments || []).find(
      (a) => dateOnly(a.assignment_date) === attendanceDate
    );

    let sourceItems = [];
    if (source) {
      const rows = await svc.entities.LearningAssignmentItem.filter(
        { academy_id: academyId, assignment_id: source.id },
        'sequence_no',
        20
      );
      sourceItems = (rows || [])
        .filter((it) => it.is_required !== false)
        .slice(0, MAX_ITEMS)
        .map((it) => ({
          game_code: it.game_code,
          required_count: Math.max(1, Number(it.required_count) || 1),
          min_accuracy_percent:
            typeof it.min_accuracy_percent === 'number' ? it.min_accuracy_percent : null,
        }));
    }

    if (sourceItems.length === 0) {
      const [catalog, configs] = await Promise.all([
        svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'created_date', 50),
        svc.entities.AcademyGameConfig.filter({ academy_id: academyId, enabled: true }, 'created_date', 50),
      ]);
      const enabledCodes = new Set((configs || []).map((c) => c.game_code));
      sourceItems = (catalog || [])
        .filter((g) => enabledCodes.size === 0 || enabledCodes.has(g.game_code))
        .slice(0, 3)
        .map((g) => ({
          game_code: g.game_code,
          required_count: 1,
          min_accuracy_percent: 80,
        }));
    }

    if (sourceItems.length === 0) {
      return fail(
        ERROR_PREFIX + '-008',
        '보강 미션에 넣을 게임을 찾지 못했습니다. 게임관리에서 사용할 게임을 켜 주세요.'
      );
    }

    /* 4. 보강 미션(숙제) 생성 */
    const missionTitle = `${TITLE_PREFIX} ${formatKoreanDate(attendanceDate)} 결석 보강 미션 · ${student.student_name}`;
    const assignmentDate = `${attendanceDate}T00:30:00.000+09:00`;
    const dueDate = new Date(new Date(`${attendanceDate}T00:00:00Z`).getTime() + 2 * 24 * 60 * 60 * 1000);
    const dueAt = `${dueDate.toISOString().slice(0, 10)}T23:59:59.000+09:00`;

    const created = await svc.entities.LearningAssignment.create({
      academy_id: academyId,
      title: missionTitle,
      target_type: 'STUDENT',
      class_id: student.class_id || null,
      student_id: student.id,
      assignment_date: assignmentDate,
      attendance_required: false,
      status: 'PUBLISHED',
      timezone: DEFAULT_TIMEZONE,
      published_at: new Date().toISOString(),
      due_at: dueAt,
      created_by_user_id: ctx.user.id,
      created_by_role: ctx.actorRole,
      note: '결석 보강 자동 발급',
    });

    const createdItems = await svc.entities.LearningAssignmentItem.bulkCreate(
      sourceItems.map((it, idx) => ({
        academy_id: academyId,
        assignment_id: created.id,
        game_code: it.game_code,
        requirement_type: 'COMPLETED_SESSION_COUNT',
        required_count: it.required_count,
        min_accuracy_percent: it.min_accuracy_percent,
        sequence_no: idx,
        is_required: true,
      }))
    );

    /* 5. 결석 처리 (MANUAL ABSENT) */
    let attendanceStatus = null;
    if (markAbsent) {
      const nowIso = new Date().toISOString();
      const records = await svc.entities.AttendanceRecord.filter(
        { academy_id: academyId, student_id: student.id },
        '-created_date',
        200
      );
      const match = (records || []).find((r) => dateOnly(r.attendance_date) === attendanceDate);
      if (match) {
        await svc.entities.AttendanceRecord.update(match.id, {
          status: 'ABSENT',
          decision_source: 'MANUAL',
          override_by_user_id: ctx.user.id,
          override_by_role: ctx.actorRole,
          override_reason: '결석 처리 및 보강 미션 발급',
          finalized_at: nowIso,
          last_evaluated_at: nowIso,
        });
      } else {
        await svc.entities.AttendanceRecord.create({
          attendance_key: `${academyId}:${student.id}:${attendanceDate}`,
          academy_id: academyId,
          student_id: student.id,
          class_id: student.class_id || null,
          attendance_date: `${attendanceDate}T00:00:00.000Z`,
          status: 'ABSENT',
          decision_source: 'MANUAL',
          required_item_count: sourceItems.reduce((a, it) => a + it.required_count, 0),
          completed_item_count: 0,
          override_by_user_id: ctx.user.id,
          override_by_role: ctx.actorRole,
          override_reason: '결석 처리 및 보강 미션 발급',
          qualified_at: null,
          finalized_at: nowIso,
          last_evaluated_at: nowIso,
        });
      }
      attendanceStatus = 'ABSENT';
    }

    /* 6. 게임 이름 (안내 문구용) */
    const gameCodes = sourceItems.map((it) => it.game_code);
    const catalogRows = await svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, 'created_date', 50);
    const nameByCode = {};
    for (const g of catalogRows || []) nameByCode[g.game_code] = g.game_name;
    const itemNames = gameCodes.map((code) => nameByCode[code] || code);

    const dueLabel = `${Number(dueAt.slice(5, 7))}월 ${Number(dueAt.slice(8, 10))}일 23:59`;
    const absenceReplyLink = buildAbsenceReplyLink({
      academyCode,
      studentId: student.id,
      date: attendanceDate,
    });
    const parentMessage = buildParentMessage({
      academyName,
      studentName: student.student_name,
      dateLabel: attendanceDate === today ? '오늘' : formatKoreanDate(attendanceDate),
      missionTitle,
      itemNames,
      dueLabel,
      replyLink: absenceReplyLink,
    });

    return jsonResponse({
      ok: true,
      already_issued: false,
      attendance_status: attendanceStatus,
      assignment: {
        id: created.id,
        title: created.title,
        due_at: created.due_at,
        items: createdItems.map((it) => ({
          game_code: it.game_code,
          game_name: nameByCode[it.game_code] || it.game_code,
          required_count: it.required_count,
          min_accuracy_percent: it.min_accuracy_percent,
        })),
      },
      parent_message: parentMessage,
      absence_reply_link: absenceReplyLink,
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: ERROR_PREFIX + '-500',
          message: error?.message || '보강 미션 발급에 실패했습니다.',
        },
      },
      { status: 500 }
    );
  }
}

function buildParentMessage({ academyName, studentName, dateLabel, missionTitle, itemNames, dueLabel, replyLink }) {
  const gameText = itemNames.length > 0
    ? `${itemNames[0]}${itemNames.length > 1 ? ` 외 ${itemNames.length - 1}개` : ''}`
    : '오늘의 단어·문장 게임';
  const lines = [
    `[${academyName}] ${dateLabel} 결석한 ${studentName} 학생에게 집에서 10분 복습할 수 있는 보강 게임 미션이 자동 발송되었습니다.`,
    `· 미션: ${gameText}`,
    `· 기한: ${dueLabel}`,
    '· PLAYON 학생 앱 > 보강 미션에서 바로 시작할 수 있습니다.',
  ];
  if (replyLink) {
    lines.push(
      '',
      `${studentName} 학생의 ${dateLabel} 결석 사유를 1초로 알려주세요.`,
      `${replyLink}`,
      '※ 로그인 없이 위 링크에서 사유 버튼 하나만 누르면 됩니다.'
    );
  }
  return lines.join('\n');
}
