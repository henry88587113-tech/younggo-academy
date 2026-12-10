import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAttendanceManagerContext,
  canManageAttendanceClass,
} from '../../shared/attendanceAuth.ts';
import { evaluateAttendanceForStudent } from '../../shared/attendanceEvaluator.ts';

/**
 * attendance_listDaily
 * 원장 / 관리자 / 선생님이 특정 날짜의 학생 출석 현황을 조회한다.
 *
 * 원칙:
 *   - resolveAttendanceManagerContext() 로 관리자 권한/범위 서버 결정.
 *   - 출석 판정은 evaluateAttendanceForStudent() 에 전적으로 위임.
 *   - GameResult / GameSession / AttendanceRecord 직접 접근 없음.
 *   - Question / GameSessionQuestion / QuestionResult 접근 없음.
 *   - 500 hard-cap: 정확히 500건 반환 시 완전성 보장 불가 → BLOCK.
 *   - Evaluator 순차 실행, 학생당 1회, 최대 25회.
 *   - 개별 학생 오류 격리.
 *   - Summary는 현재 page 학생만 (summary_scope: "PAGE").
 */

const ERROR_PREFIX = 'ATTENDANCE';

const STUDENT_FETCH_LIMIT = 500;
const MAX_PAGE_SIZE = 25;
const DEFAULT_PAGE_SIZE = 25;

/**
 * 서버 기준 오늘 날짜 (Asia/Seoul) 생성.
 * Intl.DateTimeFormat formatToParts 사용 — locale 출력 문자열 의존 금지.
 */
function getTodayInTimezone(timezone: string): string {
  const dt = new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(dt);
    let year = '', month = '', day = '';
    for (const part of parts) {
      if (part.type === 'year') year = part.value;
      else if (part.type === 'month') month = part.value;
      else if (part.type === 'day') day = part.value;
    }
    return `${year}-${month}-${day}`;
  } catch (e) {
    return getTodayInTimezone('Asia/Seoul');
  }
}

/**
 * YYYY-MM-DD 형식 및 유효 날짜 검증.
 */
function isValidDateString(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const re = /^(\d{4})-(\d{2})-(\d{2})$/;
  const m = dateStr.match(re);
  if (!m) return false;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  // 윤년 및 일수 검증
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return false;
  }
  return true;
}

function fail(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 400 }
  );
}

/**
 * getJsonBody — request body JSON 파싱 helper.
 */
async function getJsonBody(req): Promise<any> {
  try {
    if (req.body) {
      const text = await req.text();
      if (text) {
        return JSON.parse(text);
      }
    }
  } catch (e) {
    // body parse error — empty object
  }
  return {};
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Manager auth — server-resolved context
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return fail(ctx.error_code, ctx.error_message, 403);
    }

    const academyId = ctx.academy.id;
    const actorRole = ctx.actorRole;
    const allowedClassIds = ctx.allowedClassIds; // null for OWNER/ADMIN, array for TEACHER
    const svc = base44.asServiceRole;

    // 2. Parse input
    const body = await getJsonBody(req);

    // 3. Attendance date
    let attendanceDate: string;
    const rawDate = body.attendance_date;
    if (!rawDate) {
      attendanceDate = getTodayInTimezone('Asia/Seoul');
    } else {
      if (!isValidDateString(rawDate)) {
        return fail(ERROR_PREFIX + '-DATE-001', '올바른 날짜 형식이 아닙니다. (YYYY-MM-DD)', 400);
      }
      attendanceDate = rawDate;
    }

    // 4. Future date block
    const todayStr = getTodayInTimezone('Asia/Seoul');
    if (attendanceDate > todayStr) {
      return fail(ERROR_PREFIX + '-FUTURE-DATE', '미래 날짜의 출석은 조회할 수 없습니다.', 400);
    }

    // 5. class_id validation
    const classId = body.class_id || null;
    if (classId) {
      let classEntity = null;
      try {
        classEntity = await svc.entities.AcademyClass.get(classId);
      } catch (e) {
        classEntity = null;
      }
      if (!classEntity) {
        return fail(ERROR_PREFIX + '-CLASS-001', '존재하지 않는 반입니다.', 400);
      }
      if (classEntity.academy_id !== academyId) {
        return fail(ERROR_PREFIX + '-CLASS-002', '해당 반은 다른 학원의 반입니다.', 403);
      }
      if (actorRole === 'TEACHER') {
        if (!canManageAttendanceClass(ctx, classId)) {
          return fail(ERROR_PREFIX + '-CLASS-003', '담당하지 않는 반입니다.', 403);
        }
      }
    }

    // 6. Pagination params
    const page = Math.max(1, parseInt(body.page) || 1);
    const requestedPageSize = parseInt(body.page_size) || DEFAULT_PAGE_SIZE;
    if (requestedPageSize > MAX_PAGE_SIZE) {
      return fail(
        ERROR_PREFIX + '-PAGE-001',
        `page_size는 최대 ${MAX_PAGE_SIZE}까지 가능합니다.`,
        400
      );
    }
    const pageSize = Math.max(1, Math.min(MAX_PAGE_SIZE, requestedPageSize));

    // 7. Student scope 결정
    let students: any[] = [];

    if (actorRole === 'ACADEMY_OWNER' || actorRole === 'ACADEMY_ADMIN') {
      if (classId) {
        const query = { academy_id: academyId, status: 'ACTIVE', class_id: classId };
        const result = await svc.entities.StudentProfile.filter(query, 'student_name', STUDENT_FETCH_LIMIT);
        students = result || [];
        if (students.length === STUDENT_FETCH_LIMIT) {
          return fail(
            ERROR_PREFIX + '-STUDENT-SCOPE-TOO-LARGE',
            '조회 범위가 안전 조회 한도에 도달했습니다. 반을 선택하여 조회해주세요.',
            400
          );
        }
      } else {
        const query = { academy_id: academyId, status: 'ACTIVE' };
        const result = await svc.entities.StudentProfile.filter(query, 'student_name', STUDENT_FETCH_LIMIT);
        students = result || [];
        if (students.length === STUDENT_FETCH_LIMIT) {
          return fail(
            ERROR_PREFIX + '-STUDENT-SCOPE-TOO-LARGE',
            '조회 범위가 안전 조회 한도에 도달했습니다. 반을 선택하여 조회해주세요.',
            400
          );
        }
      }
    } else if (actorRole === 'TEACHER') {
      if (classId) {
        const query = { academy_id: academyId, status: 'ACTIVE', class_id: classId };
        const result = await svc.entities.StudentProfile.filter(query, 'student_name', STUDENT_FETCH_LIMIT);
        students = result || [];
        if (students.length === STUDENT_FETCH_LIMIT) {
          return fail(
            ERROR_PREFIX + '-STUDENT-SCOPE-TOO-LARGE',
            '조회 범위가 안전 조회 한도에 도달했습니다. 반을 선택하여 조회해주세요.',
            400
          );
        }
      } else {
        const targetClassIds = allowedClassIds || [];
        for (const cId of targetClassIds) {
          const query = { academy_id: academyId, status: 'ACTIVE', class_id: cId };
          const result = await svc.entities.StudentProfile.filter(query, 'student_name', STUDENT_FETCH_LIMIT);
          const batch = result || [];
          if (batch.length === STUDENT_FETCH_LIMIT) {
            return fail(
              ERROR_PREFIX + '-STUDENT-SCOPE-TOO-LARGE',
              '조회 범위가 안전 조회 한도에 도달했습니다. 반을 선택하여 조회해주세요.',
              400
            );
          }
          students = students.concat(batch);
        }
        const seen = new Set<string>();
        students = students.filter((s) => {
          if (seen.has(s.id)) return false;
          seen.add(s.id);
          return true;
        });
      }
    } else {
      return fail(ERROR_PREFIX + '-AUTH-001', '출석 관리 권한이 필요합니다.', 403);
    }

    // 8. 500 hard-cap — individual query guards already applied above;
    //    merged total may legitimately reach/exceed 500 when each class query is complete.

    // 9. Deterministic sort: student_name ASC → student_number ASC → id ASC
    students.sort((a, b) => {
      const nameA = (a.student_name || '').toLowerCase();
      const nameB = (b.student_name || '').toLowerCase();
      if (nameA !== nameB) return nameA.localeCompare(nameB);
      const numA = a.student_number || '';
      const numB = b.student_number || '';
      if (numA !== numB) return numA.localeCompare(numB);
      return (a.id || '').localeCompare(b.id || '');
    });

    // 10. Pagination (in-memory, after complete scope confirmed)
    const totalStudents = students.length;
    const totalPages = Math.max(1, Math.ceil(totalStudents / pageSize));
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const pageStudents = students.slice(start, end);
    const hasMore = page < totalPages;

    // 11. Class name map for page students
    const pageClassIds = [...new Set(pageStudents.map((s) => s.class_id).filter(Boolean))];
    const classMap: Record<string, string> = {};
    for (const cId of pageClassIds) {
      try {
        const c = await svc.entities.AcademyClass.get(cId);
        if (c && c.academy_id === academyId) {
          classMap[cId] = c.class_name || '';
        }
      } catch (e) {
        // class not found — skip
      }
    }

    // 12. Sequential Evaluator calls for page students
    const studentRows: any[] = [];
    const summary = {
      total: 0,
      present_auto: 0,
      present_manual: 0,
      excused: 0,
      absent: 0,
      in_progress: 0,
      pending: 0,
      no_requirement: 0,
      evaluation_error: 0,
      parent_reason_count: 0,
    };

    // 12-1. 학부모 1초 결석 사유 응답 (같은 날짜 · 학원 단위 1회 조회)
    const reasonByStudent = {};
    try {
      const reasonRows = await svc.entities.AbsenceReason.filter(
        { academy_id: academyId, attendance_date: attendanceDate },
        '-submitted_at',
        500
      );
      for (const r of reasonRows || []) {
        if (r && r.student_id && !reasonByStudent[r.student_id]) reasonByStudent[r.student_id] = r;
      }
    } catch (e) {
      // 결석 사유 조회가 실패해도 출석 현황은 그대로 보여준다
    }
    const reasonFor = (studentId) => {
      const r = reasonByStudent[studentId];
      if (!r) return null;
      return {
        reason_code: r.reason_code || '',
        reason_label: r.reason_label || r.reason_code || '',
        reason_emoji: r.reason_emoji || '',
        memo: r.memo || '',
        submitted_at: r.submitted_at || r.updated_date || r.created_date || null,
      };
    };

    for (const student of pageStudents) {
      const studentId = student.id;
      const studentClassId = student.class_id || null;
      const studentClassName = studentClassId ? (classMap[studentClassId] || null) : null;

      try {
        const evalResult = await evaluateAttendanceForStudent({
          base44,
          academyId,
          studentId,
          classId: studentClassId,
          attendanceDate,
        });

        if (evalResult.outcome === 'EVALUATED') {
          const status = evalResult.status || 'PENDING';
          studentRows.push({
            student_id: student.id,
            student_name: student.student_name || '',
            student_number: student.student_number || '',
            class_id: studentClassId,
            class_name: studentClassName,
            attendance: {
              outcome: 'EVALUATED',
              status: status,
              computed_status: evalResult.computed_status || status,
              decision_source: evalResult.decision_source || 'AUTO',
              required_item_count: evalResult.required_item_count || 0,
              completed_item_count: evalResult.completed_item_count || 0,
              manual_override_preserved: evalResult.manual_override_preserved || false,
              parent_reason: reasonFor(student.id),
            },
          });

          summary.total++;
          if (status === 'PRESENT_AUTO') summary.present_auto++;
          else if (status === 'PRESENT_MANUAL') summary.present_manual++;
          else if (status === 'EXCUSED') summary.excused++;
          else if (status === 'ABSENT') summary.absent++;
          else if (status === 'IN_PROGRESS') summary.in_progress++;
          else if (status === 'PENDING') summary.pending++;
        } else if (evalResult.outcome === 'NO_REQUIREMENT') {
          studentRows.push({
            student_id: student.id,
            student_name: student.student_name || '',
            student_number: student.student_number || '',
            class_id: studentClassId,
            class_name: studentClassName,
            attendance: {
              outcome: 'NO_REQUIREMENT',
              status: 'NO_REQUIREMENT',
              required_item_count: 0,
              completed_item_count: 0,
              parent_reason: reasonFor(student.id),
            },
          });
          summary.total++;
          summary.no_requirement++;
        } else {
          studentRows.push({
            student_id: student.id,
            student_name: student.student_name || '',
            student_number: student.student_number || '',
            class_id: studentClassId,
            class_name: studentClassName,
            attendance: {
              outcome: evalResult.outcome,
            },
          });
          summary.total++;
          summary.evaluation_error++;
        }
      } catch (evalError) {
        studentRows.push({
          student_id: student.id,
          student_name: student.student_name || '',
          student_number: student.student_number || '',
          class_id: studentClassId,
          class_name: studentClassName,
          attendance: {
            outcome: 'ERROR',
          },
        });
        summary.total++;
        summary.evaluation_error++;
      }
    }

    // 13. Return safe response
    summary.parent_reason_count = Object.keys(reasonByStudent).length;

    return jsonResponse({
      ok: true,
      date: attendanceDate,
      summary_scope: 'PAGE',
      summary,
      students: studentRows,
      pagination: {
        page,
        page_size: pageSize,
        total_students: totalStudents,
        total_pages: totalPages,
        has_more: hasMore,
      },
    });
  } catch (error) {
    return fail(ERROR_PREFIX + '-500', error.message || '출석 현황을 불러오지 못했습니다.', 500);
  }
}