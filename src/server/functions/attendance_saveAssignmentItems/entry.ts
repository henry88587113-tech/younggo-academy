import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveAttendanceManagerContext, canManageAttendanceClass } from '../../shared/attendanceAuth.ts';

/**
 * attendance_saveAssignmentItems
 * 학습 완료형 출석 시스템 — Assignment 의 LearningAssignmentItem 목록을
 * request items 의 목표 상태로 동기화(idempotent sync)한다.
 *
 * 원칙:
 *   - attendanceAuth.resolveAttendanceManagerContext 로 인증/권한/tenant 결정.
 *   - assignment_id 는 서버에서 조회하여 academy_id 일치 + DRAFT 상태 확인.
 *   - Teacher 는 담당 반/학생 범위의 Assignment만 접근.
 *   - game_code 는 GameCatalog(ACTIVE) + AcademyGameConfig(academy enabled) 로 검증.
 *   - requirement_type = COMPLETED_SESSION_COUNT 서버 강제.
 *   - sequence_no 는 items 배열 순서대로 서버 생성.
 *   - 동일 game_code 중복 금지.
 *   - LearningAssignment Header 수정 없음. AttendanceRecord / GameResult 접근 없음.
 */

const ERROR_PREFIX = 'ATTENDANCE-ASSIGNMENT-ITEM';
const ITEMS_MIN = 1;
const ITEMS_MAX = 20;
const COUNT_MIN = 1;
const COUNT_MAX = 20;
const ACC_MIN = 0;
const ACC_MAX = 100;
const REQUIREMENT_TYPE = 'COMPLETED_SESSION_COUNT';

function fail(error_code, error_message, status) {
  return jsonResponse(
    { success: false, error_code, error_message },
    { status: status || 400 }
  );
}

function isInteger(v) {
  return typeof v === 'number' && Number.isInteger(v);
}

function itemToDTO(it) {
  return {
    id: it.id,
    game_code: it.game_code,
    requirement_type: it.requirement_type,
    required_count: it.required_count,
    min_accuracy_percent: it.min_accuracy_percent,
    sequence_no: it.sequence_no,
    is_required: it.is_required,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. 인증 / 권한 / tenant
    const ctx = await resolveAttendanceManagerContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { success: false, error_code: ctx.error_code, error_message: ctx.error_message },
        { status: 403 }
      );
    }

    const svc = base44.asServiceRole;
    const academyId = ctx.academy.id;

    // 2. body 파싱
    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    // 3. assignment_id 검증
    const assignmentId = typeof body.assignment_id === 'string' ? body.assignment_id.trim() : '';
    if (!assignmentId) {
      return fail(ERROR_PREFIX + '-001', 'assignment_id는 필수입니다.');
    }

    // 4. Assignment 서버 조회
    let assignment = null;
    try {
      assignment = await svc.entities.LearningAssignment.get(assignmentId);
    } catch (e) {
      assignment = null;
    }
    if (!assignment) {
      return fail(ERROR_PREFIX + '-002', 'Assignment를 찾을 수 없습니다. (ASSIGNMENT-NOT-FOUND)', 404);
    }
    // Cross-Academy 차단
    if (assignment.academy_id !== academyId) {
      return fail(ERROR_PREFIX + '-003', '다른 학원의 Assignment에 접근할 수 없습니다. (CROSS-ACADEMY)', 403);
    }

    // 5. DRAFT only
    if (assignment.status !== 'DRAFT') {
      return fail(ERROR_PREFIX + '-004', 'DRAFT 상태의 Assignment만 수정할 수 있습니다. (NOT-EDITABLE)', 403);
    }

    // 6. Teacher Assignment scope
    if (ctx.actorRole === 'TEACHER') {
      if (assignment.target_type === 'CLASS') {
        if (!assignment.class_id || !canManageAttendanceClass(ctx, assignment.class_id)) {
          return fail(ERROR_PREFIX + '-005', '해당 Assignment에 대한 권한이 없습니다. (CLASS-FORBIDDEN)', 403);
        }
      } else if (assignment.target_type === 'STUDENT') {
        let profile = null;
        try {
          profile = await svc.entities.StudentProfile.get(assignment.student_id);
        } catch (e) {
          profile = null;
        }
        if (!profile || profile.academy_id !== academyId || !profile.class_id || !canManageAttendanceClass(ctx, profile.class_id)) {
          return fail(ERROR_PREFIX + '-006', '해당 Assignment에 대한 권한이 없습니다. (STUDENT-FORBIDDEN)', 403);
        }
      }
    }

    // 7. items 배열 validation
    const items = body.items;
    if (!Array.isArray(items)) {
      return fail(ERROR_PREFIX + '-007', 'items는 배열이어야 합니다.');
    }
    if (items.length < ITEMS_MIN) {
      return fail(ERROR_PREFIX + '-008', 'items는 최소 ' + ITEMS_MIN + '개 이상이어야 합니다.');
    }
    if (items.length > ITEMS_MAX) {
      return fail(ERROR_PREFIX + '-009', 'items는 최대 ' + ITEMS_MAX + '개까지 허용됩니다.');
    }

    // 8. 각 item validation + duplicate game_code 검사 (WRITE 전)
    const seenGameCodes = new Set();
    const validatedItems = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it || typeof it !== 'object') {
        return fail(ERROR_PREFIX + '-010', 'items[' + i + ']가 유효하지 않습니다.');
      }

      // game_code
      const gameCode = typeof it.game_code === 'string' ? it.game_code.trim() : '';
      if (!gameCode) {
        return fail(ERROR_PREFIX + '-011', 'items[' + i + '].game_code는 필수입니다.');
      }
      if (seenGameCodes.has(gameCode)) {
        return fail(ERROR_PREFIX + '-012', '중복 game_code가 존재합니다: ' + gameCode + ' (DUPLICATE-GAME-CODE)');
      }
      seenGameCodes.add(gameCode);

      // required_count
      const requiredCount = it.required_count;
      if (!isInteger(requiredCount)) {
        return fail(ERROR_PREFIX + '-013', 'items[' + i + '].required_count는 정수여야 합니다.');
      }
      if (requiredCount < COUNT_MIN || requiredCount > COUNT_MAX) {
        return fail(ERROR_PREFIX + '-014', 'items[' + i + '].required_count는 ' + COUNT_MIN + '~' + COUNT_MAX + ' 범위여야 합니다.');
      }

      // min_accuracy_percent
      let minAccuracy = null;
      if (it.min_accuracy_percent !== undefined && it.min_accuracy_percent !== null) {
        if (typeof it.min_accuracy_percent !== 'number' || isNaN(it.min_accuracy_percent)) {
          return fail(ERROR_PREFIX + '-015', 'items[' + i + '].min_accuracy_percent는 number 또는 null이어야 합니다.');
        }
        if (it.min_accuracy_percent < ACC_MIN || it.min_accuracy_percent > ACC_MAX) {
          return fail(ERROR_PREFIX + '-016', 'items[' + i + '].min_accuracy_percent는 ' + ACC_MIN + '~' + ACC_MAX + ' 범위여야 합니다.');
        }
        minAccuracy = it.min_accuracy_percent;
      }

      // is_required
      let isRequired = true;
      if (it.is_required !== undefined && it.is_required !== null) {
        if (typeof it.is_required !== 'boolean') {
          return fail(ERROR_PREFIX + '-017', 'items[' + i + '].is_required는 boolean이어야 합니다.');
        }
        isRequired = it.is_required;
      }

      validatedItems.push({
        game_code: gameCode,
        required_count: requiredCount,
        min_accuracy_percent: minAccuracy,
        is_required: isRequired,
        sequence_no: i,
      });
    }

    // 9. game_code authoritative validation — GameCatalog(ACTIVE) + AcademyGameConfig(enabled)
    const requestedCodes = validatedItems.map((v) => v.game_code);
    const [catalogGames, academyConfigs] = await Promise.all([
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }),
      svc.entities.AcademyGameConfig.filter({ academy_id: academyId }),
    ]);

    const catalogActiveCodes = new Set((catalogGames || []).map((g) => g.game_code));
    const academyEnabledCodes = new Set(
      (academyConfigs || []).filter((c) => c.enabled === true).map((c) => c.game_code)
    );

    for (const code of requestedCodes) {
      if (!catalogActiveCodes.has(code)) {
        return fail(ERROR_PREFIX + '-018', '유효하지 않은 game_code입니다: ' + code + ' (GAME-NOT-IN-CATALOG)', 400);
      }
      if (!academyEnabledCodes.has(code)) {
        return fail(ERROR_PREFIX + '-019', '해당 학원에서 사용할 수 없는 game_code입니다: ' + code + ' (GAME-NOT-ENABLED)', 400);
      }
    }

    // 10. 기존 Item 조회 (academy_id + assignment_id)
    const existingItems = await svc.entities.LearningAssignmentItem.filter({
      academy_id: academyId,
      assignment_id: assignmentId,
    });

    const existingMap = {};
    (existingItems || []).forEach((it) => {
      existingMap[it.game_code] = it;
    });

    // 11. Idempotent Sync
    let created = 0;
    let updated = 0;
    let unchanged = 0;
    let deleted = 0;
    let failed = 0;
    const resultItems = [];
    const requestedGameCodes = new Set(validatedItems.map((v) => v.game_code));

    // 11a. create / update
    for (const v of validatedItems) {
      const existing = existingMap[v.game_code];
      if (existing) {
        // 비교 후 update 여부 결정
        const needsUpdate =
          existing.required_count !== v.required_count ||
          existing.min_accuracy_percent !== v.min_accuracy_percent ||
          existing.sequence_no !== v.sequence_no ||
          existing.is_required !== v.is_required;

        if (needsUpdate) {
          try {
            const updatedItem = await svc.entities.LearningAssignmentItem.update(existing.id, {
              required_count: v.required_count,
              min_accuracy_percent: v.min_accuracy_percent,
              sequence_no: v.sequence_no,
              is_required: v.is_required,
              // academy_id, assignment_id, game_code, requirement_type는 변경하지 않음
            });
            updated++;
            resultItems.push(itemToDTO(updatedItem));
          } catch (e) {
            failed++;
          }
        } else {
          unchanged++;
          resultItems.push(itemToDTO(existing));
        }
      } else {
        // 신규 create
        try {
          const createdItem = await svc.entities.LearningAssignmentItem.create({
            academy_id: academyId,
            assignment_id: assignmentId,
            game_code: v.game_code,
            requirement_type: REQUIREMENT_TYPE, // 서버 강제
            required_count: v.required_count,
            min_accuracy_percent: v.min_accuracy_percent,
            sequence_no: v.sequence_no,
            is_required: v.is_required,
          });
          created++;
          resultItems.push(itemToDTO(createdItem));
        } catch (e) {
          failed++;
        }
      }
    }

    // 11b. delete — request에 없는 기존 game_code
    for (const it of existingItems || []) {
      if (!requestedGameCodes.has(it.game_code)) {
        try {
          await svc.entities.LearningAssignmentItem.delete(it.id);
          deleted++;
        } catch (e) {
          failed++;
        }
      }
    }

    // 12. 응답 — sequence_no ascending 정렬
    resultItems.sort((a, b) => a.sequence_no - b.sequence_no);

    return jsonResponse({
      ok: true,
      assignment_id: assignmentId,
      summary: {
        created,
        updated,
        deleted,
        unchanged,
        failed,
      },
      items: resultItems,
    });
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error_code: ERROR_PREFIX + '-500',
        error_message: error.message || 'Assignment Item 저장에 실패했습니다.',
      },
      { status: 500 }
    );
  }
}