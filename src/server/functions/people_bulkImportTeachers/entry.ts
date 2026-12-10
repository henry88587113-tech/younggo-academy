import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAcademy, getJsonBody } from '../../shared/academyPeople.ts';

/**
 * people_bulkImportTeachers
 * 학원 강사 roster 대량 등록 (account linking 없이 TeacherProfile 생성만 수행).
 *
 * 정책:
 * 1. OWNER / ADMIN만 허용 (resolveAcademy가 ACADEMY_OWNER/ACADEMY_ADMIN 멤버십만 통과)
 * 2. academy_id는 서버 membership에서 결정. body의 academy_id/user_id/role 무시.
 * 3. TEACHER / STUDENT / HQ 멤버십은 resolveAcademy 단에서 거부됨.
 * 4. 입력: { rows: [{ teacher_name, teacher_code }] }
 *    - row 필드는 teacher_create 실제 contract를 그대로 따른다 (필드명 추측 금지).
 *    - 담당반 배정은 이 기능에서 수행하지 않는다 (AcademyClass 전선과 분리).
 * 5. CSV 파싱은 Frontend에서 수행. Backend는 rows 검증 + 저장만.
 * 6. 전체 rows를 먼저 검증. 하나라도 error면 생성 0건.
 * 7. account linking 금지 — User / AcademyMember 생성·수정 절대 없음.
 *    teacher_linkAccount 호출 금지.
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
        errors: [{ row: 0, field: 'rows', message: '등록할 강사 데이터가 없습니다.' }],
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

    // --- 사전 로드: 학원의 기존 TeacherProfile teacher_code 집합 (중복 검증용) ---
    const existingProfiles = await svc.entities.TeacherProfile.filter({ academy_id });
    const existingCodes = new Set(
      (existingProfiles || [])
        .map((p) => (p.teacher_code || '').trim())
        .filter(Boolean)
    );

    // --- 전체 rows 검증 ---
    const errors = [];
    const seenCodes = new Set();
    const validatedRows = [];

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] || {};
      const rowNo = i + 1;

      const teacher_name = String(raw.teacher_name || '').trim();
      const teacher_code = String(raw.teacher_code || '').trim();

      // 1. teacher_name 필수
      if (!teacher_name) {
        errors.push({ row: rowNo, field: 'teacher_name', message: '강사 이름은 필수입니다.' });
      }

      // 2. teacher_code 필수
      if (!teacher_code) {
        errors.push({ row: rowNo, field: 'teacher_code', message: '강사 번호/코드는 필수입니다.' });
      }

      // 3. CSV 내부 teacher_code 중복
      if (teacher_code) {
        if (seenCodes.has(teacher_code)) {
          errors.push({
            row: rowNo,
            field: 'teacher_code',
            message: 'CSV 내부에 중복된 강사 번호가 있습니다. (' + teacher_code + ')',
          });
        } else {
          seenCodes.add(teacher_code);
        }
      }

      // 4. 기존 academy TeacherProfile teacher_code 중복
      if (teacher_code && existingCodes.has(teacher_code)) {
        errors.push({
          row: rowNo,
          field: 'teacher_code',
          message: '이미 등록된 강사 번호입니다. (' + teacher_code + ')',
        });
      }

      validatedRows.push({
        teacher_name,
        teacher_code,
      });
    }

    // --- 하나라도 error면 write 없이 거부 ---
    if (errors.length > 0) {
      return jsonResponse({ ok: false, errors });
    }

    // --- 일괄 생성 (account linking 없이 TeacherProfile만) ---
    const records = validatedRows.map((r) => ({
      academy_id,
      user_id: null,
      teacher_name: r.teacher_name,
      teacher_code: r.teacher_code,
      status: 'ACTIVE',
    }));

    const created = await svc.entities.TeacherProfile.bulkCreate(records);

    return jsonResponse({ ok: true, created_count: created.length });
  } catch (error) {
    return jsonResponse(
      { ok: false, errors: [{ row: 0, field: 'server', message: error.message || '서버 오류' }] },
      { status: 500 }
    );
  }
}