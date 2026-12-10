import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody, fail } from '../../shared/academyPeople.ts';

/**
 * people_bulkImportStudents
 * 학원 학생 roster 대량 등록 (account linking 없이 StudentProfile 생성만 수행).
 *
 * 정책:
 * 1. OWNER / ADMIN만 허용 (resolveAcademy가 ACADEMY_OWNER/ACADEMY_ADMIN 멤버십만 통과)
 * 2. academy_id는 서버 membership에서 결정. body의 academy_id/user_id/role 무시.
 * 3. TEACHER / STUDENT / HQ 멤버십은 resolveAcademy 단에서 거부됨.
 * 4. 입력: { rows: [{ name, student_code, class_id, nickname?, level? }] }
 * 5. CSV 파싱은 Frontend에서 수행. Backend는 rows 검증 + 저장만.
 * 6. 전체 rows를 먼저 검증. 하나라도 error면 생성 0건.
 * 7. account linking 금지 — User / AcademyMember 생성·수정 절대 없음.
 * 8. 한 번에 최대 100명. 초과 시 write 없이 거부.
 *
 * Response DTO:
 *   성공: { ok: true, created_count: N }
 *   실패: { ok: false, errors: [{ row, field, message }] }
 */

const MAX_ROWS = 100;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;

    const body = await getJsonBody(req);
    const rows = Array.isArray(body.rows) ? body.rows : null;

    if (!rows) {
      return jsonResponse({
        ok: false,
        errors: [{ row: 0, field: 'rows', message: 'rows 배열이 필요합니다.' }],
      });
    }

    if (rows.length === 0) {
      return jsonResponse({
        ok: false,
        errors: [{ row: 0, field: 'rows', message: '등록할 학생 데이터가 없습니다.' }],
      });
    }

    if (rows.length > MAX_ROWS) {
      return jsonResponse({
        ok: false,
        errors: [
          {
            row: 0,
            field: 'rows',
            message: '한 번에 최대 ' + MAX_ROWS + '명까지 등록할 수 있습니다. (입력: ' + rows.length + '명)',
          },
        ],
      });
    }

    // --- 사전 로드: 학원의 반 전체 조회 (cross-academy / inactive 검증용) ---
    const academyClasses = await svc.entities.AcademyClass.filter({ academy_id });
    const classMap = {};
    (academyClasses || []).forEach((c) => {
      classMap[c.id] = c;
    });

    // --- 사전 로드: 학원의 기존 StudentProfile student_number 집합 (중복 검증용) ---
    const existingProfiles = await svc.entities.StudentProfile.filter({ academy_id });
    const existingNumbers = new Set(
      (existingProfiles || []).map((p) => (p.student_number || '').trim()).filter(Boolean)
    );

    // --- 전체 rows 검증 ---
    const errors = [];
    const seenNumbers = new Set();
    const validatedRows = [];

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] || {};
      const rowNo = i + 1;

      const name = String(raw.name || '').trim();
      const student_code = String(raw.student_code || '').trim();
      const class_id = String(raw.class_id || '').trim();
      const nickname = String(raw.nickname || '').trim();
      const level = String(raw.level || '').trim();

      // 1. name 필수
      if (!name) {
        errors.push({ row: rowNo, field: 'name', message: '학생 이름은 필수입니다.' });
      }

      // 2. student_code 필수
      if (!student_code) {
        errors.push({ row: rowNo, field: 'student_code', message: '학생 번호는 필수입니다.' });
      }

      // 3. class_id 필수 + 소속 + 활성
      if (!class_id) {
        errors.push({ row: rowNo, field: 'class_id', message: '반(class_id)은 필수입니다.' });
      } else if (!classMap[class_id]) {
        errors.push({
          row: rowNo,
          field: 'class_id',
          message: '존재하지 않거나 다른 학원의 반입니다. (CROSS-ACADEMY-CLASS-DENIED)',
        });
      } else if (classMap[class_id].status !== 'ACTIVE') {
        errors.push({
          row: rowNo,
          field: 'class_id',
          message: '비활성 반에는 학생을 등록할 수 없습니다. (반 상태: ' + classMap[class_id].status + ')',
        });
      }

      // 4. CSV 내부 student_code 중복
      if (student_code) {
        if (seenNumbers.has(student_code)) {
          errors.push({
            row: rowNo,
            field: 'student_code',
            message: 'CSV 내부에 중복된 학생 번호가 있습니다. (' + student_code + ')',
          });
        } else {
          seenNumbers.add(student_code);
        }
      }

      // 5. 기존 academy StudentProfile student_number 중복
      if (student_code && existingNumbers.has(student_code)) {
        errors.push({
          row: rowNo,
          field: 'student_code',
          message: '이미 등록된 학생 번호입니다. (' + student_code + ')',
        });
      }

      validatedRows.push({
        student_name: name,
        student_number: student_code,
        class_id: class_id || null,
        nickname,
        level,
      });
    }

    // --- 하나라도 error면 write 없이 거부 ---
    if (errors.length > 0) {
      return jsonResponse({ ok: false, errors });
    }

    // --- 일괄 생성 (account linking 없이 StudentProfile만) ---
    const nowIso = new Date().toISOString();
    const records = validatedRows.map((r) => ({
      academy_id,
      user_id: null,
      student_number: r.student_number,
      student_name: r.student_name,
      nickname: r.nickname,
      class_id: r.class_id,
      level: r.level,
      status: 'ACTIVE',
      joined_at: nowIso,
      last_active_at: null,
    }));

    const created = await svc.entities.StudentProfile.bulkCreate(records);

    return jsonResponse({ ok: true, created_count: created.length });
  } catch (error) {
    return jsonResponse(
      { ok: false, errors: [{ row: 0, field: 'server', message: error.message || '서버 오류' }] },
      { status: 500 }
    );
  }
}