import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext } from '../../shared/attendanceAuth.ts';

/**
 * teacher_getOperationsOptions
 * TEACHER 전용 READ-ONLY selector source (숙제/출석 화면용).
 *
 * 절대 원칙:
 *   - resolveAttendanceManagerContext() 재사용. 새 auth helper 생성 금지.
 *   - actorRole === "TEACHER" 일 때만 성공. OWNER/ADMIN/STUDENT 거부.
 *   - 모든 context 서버 결정. 클라이언트 payload(academy_id/teacher_id/class_id/role) 신뢰/수용 금지.
 *   - allowedClassIds 서버 도출값 그대로 사용. 직접 academy 전체 class 조회 후 필터 금지.
 *   - DB WRITE 0. Entity create/update/delete 0.
 *   - 기존 class_listMyAcademy / student_listMyAcademy / academyPeople / academyAuth 수정 금지.
 *
 * Per-query completeness (attendance_listDaily 원칙 동일):
 *   - 개별 class StudentProfile query 결과가 정확히 500 → 완전성 보장 불가 → BLOCK.
 *   - 여러 반 결과 합친 총합이 500 이상인 것은 자체로 오류 아님.
 */

const ERROR_PREFIX = 'TEACHER-OPTIONS';
const STUDENT_FETCH_LIMIT = 500;

function fail(error_code: string, message: string, status: number) {
  return jsonResponse(
    { ok: false, error: { code: error_code, message } },
    { status: status || 403 }
  );
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. attendanceAuth 재사용 — 서버 context 결정
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return fail(ctx.error_code, ctx.error_message, 403);
    }

    // 2. TEACHER only
    if (ctx.actorRole !== 'TEACHER') {
      return fail(
        ERROR_PREFIX + '-001',
        '강사 전용 옵션 조회입니다. (ROLE-NOT-TEACHER)',
        403
      );
    }

    // 3. allowedClassIds 서버 도출값 — 빈 배열 우회 금지 (attendanceAuth 정책 준수)
    const allowedClassIds: string[] = ctx.allowedClassIds || [];
    if (!Array.isArray(allowedClassIds) || allowedClassIds.length === 0) {
      return fail(
        ERROR_PREFIX + '-002',
        '담당 반이 없습니다. (NO-ASSIGNED-CLASSES)',
        403
      );
    }

    const academyId = ctx.academy.id;
    const svc = base44.asServiceRole;

    // 4. Classes — allowedClassIds에 포함된 AcademyClass만, ACTIVE 우선
    const classes: any[] = [];
    for (const cId of allowedClassIds) {
      let classEntity: any = null;
      try {
        classEntity = await svc.entities.AcademyClass.get(cId);
      } catch (e) {
        classEntity = null;
      }
      if (!classEntity) continue;
      if (classEntity.academy_id !== academyId) continue; // cross-academy 방어
      if (classEntity.status && classEntity.status !== 'ACTIVE') continue;
      classes.push({
        id: classEntity.id,
        class_name: classEntity.class_name,
        class_code: classEntity.class_code || null,
      });
    }
    // class name natural sort
    classes.sort((a, b) => {
      const na = (a.class_name || '').toLowerCase();
      const nb = (b.class_name || '').toLowerCase();
      if (na < nb) return -1;
      if (na > nb) return 1;
      return 0;
    });

    const validClassIdSet = new Set(classes.map((c) => c.id));

    // 5. Students — same academy, ACTIVE, class_id ∈ allowedClassIds
    //    개별 class query per-query 500 guard (attendance_listDaily 원칙 동일)
    let students: any[] = [];
    for (const cId of validClassIdSet) {
      const query = { academy_id: academyId, status: 'ACTIVE', class_id: cId };
      const result = await svc.entities.StudentProfile.filter(query, 'student_name', STUDENT_FETCH_LIMIT);
      const batch = result || [];
      if (batch.length === STUDENT_FETCH_LIMIT) {
        return fail(
          ERROR_PREFIX + '-SCOPE-TOO-LARGE',
          '담당 반 학생 조회 범위가 안전 조회 한도에 도달했습니다. (PER-CLASS-500)',
          400
        );
      }
      students = students.concat(batch);
    }

    // 6. Dedupe by StudentProfile.id
    const seen = new Set<string>();
    students = students.filter((s) => {
      if (!s || !s.id) return false;
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });

    // 7. Class-Student 일치 — 담당 외 class 학생 0 보장
    students = students.filter((s) => validClassIdSet.has(s.class_id));

    // 8. Sort — class name → student name (안정적)
    const classOrder = new Map<string, string>();
    for (const c of classes) classOrder.set(c.id, (c.class_name || '').toLowerCase());
    students.sort((a, b) => {
      const ca = classOrder.get(a.class_id) || '';
      const cb = classOrder.get(b.class_id) || '';
      if (ca < cb) return -1;
      if (ca > cb) return 1;
      const na = (a.student_name || '').toLowerCase();
      const nb = (b.student_name || '').toLowerCase();
      if (na < nb) return -1;
      if (na > nb) return 1;
      return 0;
    });

    // 9. Safe DTO — selector 최소 필드만
    const safeClasses = classes.map((c) => ({
      id: c.id,
      class_name: c.class_name,
      class_code: c.class_code,
    }));
    const safeStudents = students.map((s) => ({
      id: s.id,
      student_name: s.student_name,
      student_number: s.student_number || null,
      class_id: s.class_id,
    }));

    return jsonResponse({
      ok: true,
      classes: safeClasses,
      students: safeStudents,
      class_count: safeClasses.length,
      student_count: safeStudents.length,
    });
  } catch (error) {
    return fail(
      ERROR_PREFIX + '-000',
      error.message || '강사 운영 옵션 조회에 실패했습니다.',
      500
    );
  }
}