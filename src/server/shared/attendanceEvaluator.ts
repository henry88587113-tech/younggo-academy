/**
 * attendanceEvaluator (shared)
 * 학습 완료형 자동 출석 평가 Core 로직.
 *
 * 입력: 인증된 context에서 전달된 academyId, studentId, classId, attendanceDate
 * 출력: 평가 결과 객체 (HTTP Response 아님)
 *
 * D3/D4에서 인증 후 이 shared를 호출한다.
 * 이 모듈 자체는 인증을 수행하지 않는다.
 *
 * 010-D1 계약:
 * - GameResult에 status 필드 없음
 * - 정상 완료: GameResult 존재 + GameSession.session_status === 'COMPLETED'
 * - 완료 timestamp: GameResult.completed_at (서버 생성)
 * - 정확도: GameResult.accuracy_percent (서버 계산)
 *
 * 010-D2 구현:
 * - API Endpoint 없음 (shared logic only)
 * - 006 코드 수정 없음
 * - Entity 변경 없음
 * - Frontend 변경 없음
 */

// --- Types ---

export interface EvaluatorInput {
  base44: any;
  academyId: string;
  studentId: string;
  classId: string | null;
  attendanceDate: string; // YYYY-MM-DD
}

export interface EvaluatorResult {
  outcome: 'EVALUATED' | 'NO_REQUIREMENT' | 'INTEGRITY_ERROR' | 'ERROR';
  attendance_date: string;
  status?: string;
  computed_status?: string;
  decision_source?: string;
  required_item_count?: number;
  completed_item_count?: number;
  attendance_key?: string;
  manual_override_preserved?: boolean;
  assignments?: any[];
  error?: { code: string; message: string };
}

// --- Constants ---

const DEFAULT_TIMEZONE = 'Asia/Seoul';
const QUERY_LIMIT = 500;
const ASSIGNMENT_LIMIT = 100;
const ITEM_LIMIT = 100;
const AUTO_FINAL_STATUSES = ['PRESENT_AUTO', 'ABSENT'];

// --- Date Helpers ---

/**
 * YYYY-MM-DD 형식 검증.
 * 단순 slice(0,10) 방식 금지 — 정규식 + 범위 검증.
 */
function isValidDateString(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  return true;
}

/**
 * ISO timestamp를 지정 timezone 기준 YYYY-MM-DD로 변환.
 * Intl.DateTimeFormat formatToParts 사용 — locale 출력 문자열 의존 금지.
 */
function normalizeDateInTimezone(isoTimestamp: string, timezone: string): string {
  const dt = new Date(isoTimestamp);
  if (isNaN(dt.getTime())) return '';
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
    return '';
  }
}

function isValidTimestamp(value: any): boolean {
  if (typeof value !== 'string') return false;
  const d = new Date(value);
  return !isNaN(d.getTime());
}

// --- Error Helper ---

function integrityError(code: string, message: string): EvaluatorResult {
  return {
    outcome: 'INTEGRITY_ERROR',
    attendance_date: '',
    assignments: [],
    error: { code, message },
  };
}

// --- Main Export ---

/**
 * 학생 1명 + 학습 날짜 1일에 대해 출석 평가 수행.
 *
 * 흐름:
 *   1. 적용 Assignment 조회 (PUBLISHED + attendance_required=true + target/date match)
 *   2. 필수 Item 조회 (is_required=true)
 *   3. 정상 완료 GameResult 조회 (GameSession COMPLETED 검증)
 *   4. required_count / 정확도 판정
 *   5. 동일 GameResult 중복 소비 차단 (sequential consumption)
 *   6. 출석 상태 계산 (PENDING / IN_PROGRESS / PRESENT_AUTO / ABSENT)
 *   7. AttendanceRecord idempotent upsert
 *
 * 모든 검증 완료 후 1회 upsert.
 */
export async function evaluateAttendanceForStudent(input: EvaluatorInput): Promise<EvaluatorResult> {
  const { base44, academyId, studentId, attendanceDate } = input;
  const classId = input.classId || null;

  // --- 1. Input validation ---

  if (!academyId || typeof academyId !== 'string') {
    return integrityError('EVAL-001', 'academyId가 필요합니다.');
  }
  if (!studentId || typeof studentId !== 'string') {
    return integrityError('EVAL-002', 'studentId가 필요합니다.');
  }
  if (!isValidDateString(attendanceDate)) {
    return integrityError('EVAL-003', 'attendanceDate는 YYYY-MM-DD 형식이어야 합니다.');
  }

  const svc = base44.asServiceRole;

  try {
    // --- 2. Query applicable Assignments ---

    const assignmentsRaw = await svc.entities.LearningAssignment.filter(
      {
        academy_id: academyId,
        status: 'PUBLISHED',
        attendance_required: true,
      },
      '-created_date',
      ASSIGNMENT_LIMIT
    );
    const assignments = assignmentsRaw || [];

    if (assignments.length === ASSIGNMENT_LIMIT) {
      return integrityError('EVAL-004', 'Assignment 조회 결과가 limit에 도달했습니다. (COMPLETENESS-NOT-GUARANTEED)');
    }

    // --- 3. Filter by target + date ---

    const applicableAssignments: any[] = [];
    const timezones = new Set<string>();

    for (const a of assignments) {
      // Target filter: CLASS → class_id match, STUDENT → student_id match
      let matches = false;
      if (a.target_type === 'CLASS' && a.class_id === classId) {
        matches = true;
      } else if (a.target_type === 'STUDENT' && a.student_id === studentId) {
        matches = true;
      }
      if (!matches) continue;

      // Timezone (fallback Asia/Seoul)
      const tz = a.timezone || DEFAULT_TIMEZONE;
      timezones.add(tz);

      // Date filter: normalize assignment_date to YYYY-MM-DD in assignment timezone
      const normalizedDate = normalizeDateInTimezone(a.assignment_date, tz);
      if (!normalizedDate || normalizedDate !== attendanceDate) continue;

      applicableAssignments.push(a);
    }

    // --- 4. Timezone integrity ---

    if (timezones.size > 1) {
      return integrityError('EVAL-005', '적용 Assignment들의 timezone이 서로 다릅니다. (MIXED-TIMEZONE)');
    }

    // --- 5. NO_REQUIREMENT ---

    if (applicableAssignments.length === 0) {
      return {
        outcome: 'NO_REQUIREMENT',
        attendance_date: attendanceDate,
        required_item_count: 0,
        completed_item_count: 0,
        assignments: [],
      };
    }

    // --- 6. Assignment integrity ---

    for (const a of applicableAssignments) {
      if (!a.published_at || !isValidTimestamp(a.published_at)) {
        return integrityError('EVAL-006', `Assignment ${a.id}의 published_at이 유효하지 않습니다.`);
      }
      // attendance_required=true (from query), so due_at must exist
      if (!a.due_at || !isValidTimestamp(a.due_at)) {
        return integrityError('EVAL-007', `Assignment ${a.id}의 due_at이 유효하지 않습니다. (attendance_required=true)`);
      }
    }

    // --- 7. Query + validate Items ---

    const allRequiredItems: Array<{ item: any; assignment: any }> = [];

    for (const a of applicableAssignments) {
      const itemsRaw = await svc.entities.LearningAssignmentItem.filter(
        {
          academy_id: academyId,
          assignment_id: a.id,
        },
        '-created_date',
        ITEM_LIMIT
      );
      const items = itemsRaw || [];

      if (items.length === ITEM_LIMIT) {
        return integrityError('EVAL-008', `Assignment ${a.id}의 Item 조회 결과가 limit에 도달했습니다.`);
      }

      // Filter to required items only
      const requiredItems = items.filter((it: any) => it.is_required === true);

      // Required Item 0 integrity (PUBLISHED + attendance_required=true but no required items)
      if (requiredItems.length === 0) {
        return integrityError('EVAL-009', `Assignment ${a.id}에 필수 Item이 없습니다. (PUBLISHED + attendance_required=true)`);
      }

      // Item integrity
      for (const it of requiredItems) {
        if (it.requirement_type !== 'COMPLETED_SESSION_COUNT') {
          return integrityError('EVAL-010', `Item ${it.id}의 requirement_type이 유효하지 않습니다.`);
        }
        if (typeof it.required_count !== 'number' || !Number.isInteger(it.required_count) || it.required_count < 1 || it.required_count > 20) {
          return integrityError('EVAL-011', `Item ${it.id}의 required_count가 유효하지 않습니다.`);
        }
        if (it.min_accuracy_percent !== null && it.min_accuracy_percent !== undefined) {
          if (typeof it.min_accuracy_percent !== 'number' || isNaN(it.min_accuracy_percent) || it.min_accuracy_percent < 0 || it.min_accuracy_percent > 100) {
            return integrityError('EVAL-012', `Item ${it.id}의 min_accuracy_percent가 유효하지 않습니다.`);
          }
        }
      }

      // Add to all required items with assignment reference
      for (const it of requiredItems) {
        allRequiredItems.push({ item: it, assignment: a });
      }
    }

    // --- 8. required_item_count ---

    const requiredItemCount = allRequiredItems.length;

    // --- 9. Query GameResults + GameSessions per game_code ---

    const gameCodeSet = new Set<string>();
    for (const { item } of allRequiredItems) {
      gameCodeSet.add(item.game_code);
    }

    const allGameResults: any[] = [];
    const sessionStatusMap = new Map<string, string>();

    for (const gameCode of gameCodeSet) {
      // GameResults for this game_code
      const grRaw = await svc.entities.GameResult.filter(
        {
          academy_id: academyId,
          student_id: studentId,
          game_code: gameCode,
        },
        '-created_date',
        QUERY_LIMIT
      );
      const grs = grRaw || [];

      if (grs.length === QUERY_LIMIT) {
        return integrityError('EVAL-013', `GameResult 조회 결과가 limit에 도달했습니다. (game_code=${gameCode}, COMPLETENESS-NOT-GUARANTEED)`);
      }

      // GameSessions for this game_code
      const gsRaw = await svc.entities.GameSession.filter(
        {
          academy_id: academyId,
          student_id: studentId,
          game_code: gameCode,
        },
        '-created_date',
        QUERY_LIMIT
      );
      const gss = gsRaw || [];

      if (gss.length === QUERY_LIMIT) {
        return integrityError('EVAL-014', `GameSession 조회 결과가 limit에 도달했습니다. (game_code=${gameCode}, COMPLETENESS-NOT-GUARANTEED)`);
      }

      // Build session status map
      for (const s of gss) {
        sessionStatusMap.set(s.id, s.session_status);
      }

      // Collect GameResults
      for (const gr of grs) {
        allGameResults.push(gr);
      }
    }

    // --- 10. Filter eligible GameResults ---

    //    - GameSession.session_status === 'COMPLETED'
    //    - Deduplicate by session_id (defensive)
    //    - Validate completed_at

    const seenSessionIds = new Set<string>();
    const eligibleResults: any[] = [];

    for (const gr of allGameResults) {
      // Defensive: verify academy/student
      if (gr.academy_id !== academyId || gr.student_id !== studentId) continue;

      // GameSession COMPLETED check
      const sessionStatus = sessionStatusMap.get(gr.session_id);
      if (sessionStatus !== 'COMPLETED') continue;

      // Deduplicate by session_id
      if (seenSessionIds.has(gr.session_id)) continue;
      seenSessionIds.add(gr.session_id);

      // Validate completed_at
      if (!gr.completed_at || !isValidTimestamp(gr.completed_at)) continue;

      eligibleResults.push(gr);
    }

    // --- 11. Sort eligible results: completed_at ASC, then id (deterministic) ---

    eligibleResults.sort((a, b) => {
      const ta = new Date(a.completed_at).getTime();
      const tb = new Date(b.completed_at).getTime();
      if (ta !== tb) return ta - tb;
      return (a.id || '').localeCompare(b.id || '');
    });

    // --- 12. Sort required items ---

    //    assignment.published_at ASC → item.sequence_no ASC → assignment.id → item.id

    allRequiredItems.sort((a, b) => {
      const pa = new Date(a.assignment.published_at).getTime();
      const pb = new Date(b.assignment.published_at).getTime();
      if (pa !== pb) return pa - pb;
      const sa = a.item.sequence_no || 0;
      const sb = b.item.sequence_no || 0;
      if (sa !== sb) return sa - sb;
      const aa = (a.assignment.id || '').localeCompare(b.assignment.id || '');
      if (aa !== 0) return aa;
      return (a.item.id || '').localeCompare(b.item.id || '');
    });

    // --- 13. Sequential consumption ---

    //    같은 student + date + game_code GameResult를
    //    한 required Item에 소비되면 다른 Item에서 재사용 불가.
    //    부분 완료 시 소비된 Result는 유지 (다른 Item에서 재사용 불가).

    const consumedResultIds = new Set<string>();
    let completedItemCount = 0;

    // Per-item progress collection (no new DB query, no new evaluation logic)
    const itemProgressList: Array<{
      assignment_id: string;
      item_id: string;
      game_code: string;
      requirement_type: string;
      required_count: number;
      consumed_count: number;
      min_accuracy_percent: number | null;
      sequence_no: number;
      is_required: boolean;
      completed: boolean;
    }> = [];

    for (const { item, assignment } of allRequiredItems) {
      let consumedForThisItem = 0;

      for (const gr of eligibleResults) {
        if (consumedForThisItem >= item.required_count) break;
        if (consumedResultIds.has(gr.id)) continue;

        // game_code match
        if (gr.game_code !== item.game_code) continue;

        // Time window: completed_at >= published_at
        const completedAt = new Date(gr.completed_at).getTime();
        const publishedAt = new Date(assignment.published_at).getTime();
        if (completedAt < publishedAt) continue;

        // Time window: completed_at <= due_at (due_at exists for attendance_required=true)
        if (assignment.due_at) {
          const dueAt = new Date(assignment.due_at).getTime();
          if (completedAt > dueAt) continue;
        }

        // Accuracy check
        if (item.min_accuracy_percent !== null && item.min_accuracy_percent !== undefined) {
          if (typeof gr.accuracy_percent !== 'number' || isNaN(gr.accuracy_percent)) continue;
          if (gr.accuracy_percent < item.min_accuracy_percent) continue;
        }

        // Consume
        consumedResultIds.add(gr.id);
        consumedForThisItem++;
      }

      // Item completed if consumed >= required_count
      if (consumedForThisItem >= item.required_count) {
        completedItemCount++;
      }

      // Collect progress for this item (no new DB query, no new evaluation)
      itemProgressList.push({
        assignment_id: assignment.id,
        item_id: item.id,
        game_code: item.game_code,
        requirement_type: item.requirement_type,
        required_count: item.required_count,
        consumed_count: consumedForThisItem,
        min_accuracy_percent: item.min_accuracy_percent ?? null,
        sequence_no: item.sequence_no ?? 0,
        is_required: true,
        completed: consumedForThisItem >= item.required_count,
      });
    }

    // Build assignments array from existing data (no new DB query)
    // Sort assignments by published_at ASC, then id ASC
    const sortedAssignments = [...applicableAssignments].sort((a, b) => {
      const pa = new Date(a.published_at).getTime();
      const pb = new Date(b.published_at).getTime();
      if (pa !== pb) return pa - pb;
      return (a.id || '').localeCompare(b.id || '');
    });

    const assignmentsResult = sortedAssignments.map((a) => ({
      id: a.id,
      title: a.title,
      target_type: a.target_type,
      assignment_date: a.assignment_date,
      due_at: a.due_at,
      timezone: a.timezone || DEFAULT_TIMEZONE,
      items: itemProgressList
        .filter((ip) => ip.assignment_id === a.id)
        .sort((x, y) => {
          if (x.sequence_no !== y.sequence_no) return x.sequence_no - y.sequence_no;
          return (x.item_id || '').localeCompare(y.item_id || '');
        })
        .map((ip) => ({
          item_id: ip.item_id,
          game_code: ip.game_code,
          requirement_type: ip.requirement_type,
          required_count: ip.required_count,
          consumed_count: ip.consumed_count,
          min_accuracy_percent: ip.min_accuracy_percent,
          sequence_no: ip.sequence_no,
          is_required: ip.is_required,
          completed: ip.completed,
        })),
    }));

    // --- 14. Compute auto status ---

    let computedStatus: string;
    if (completedItemCount === 0) {
      computedStatus = 'PENDING';
    } else if (completedItemCount >= requiredItemCount) {
      computedStatus = 'PRESENT_AUTO';
    } else {
      computedStatus = 'IN_PROGRESS';
    }

    // --- 15. ABSENT rule ---

    //    적용되는 모든 Attendance Assignment의 due_at이 서버 현재 시각보다 과거
    //    AND completed < required → ABSENT
    //    하나라도 due_at >= now → PENDING 또는 IN_PROGRESS 유지

    const now = Date.now();
    const allDeadlinesPassed = applicableAssignments.every((a) => {
      if (!a.due_at) return false;
      return new Date(a.due_at).getTime() < now;
    });

    if (allDeadlinesPassed && completedItemCount < requiredItemCount) {
      computedStatus = 'ABSENT';
    }

    // --- 16. Attendance key (server-generated, deterministic) ---

    const attendanceKey = `${academyId}:${studentId}:${attendanceDate}`;

    // --- 17. Check existing AttendanceRecord ---

    const existingRecordsRaw = await svc.entities.AttendanceRecord.filter(
      { attendance_key: attendanceKey },
      '-created_date',
      10
    );
    const existingRecords = existingRecordsRaw || [];
    const existingRecord = existingRecords.length > 0 ? existingRecords[0] : null;

    // --- 18. Upsert AttendanceRecord ---

    //    모든 READ/Validation/Computation 완료 후 1회 WRITE.
    //    Manual override 절대 보호.
    //    Finalized AUTO status 보호.

    const nowIso = new Date().toISOString();
    const attendanceDateIso = `${attendanceDate}T00:00:00.000Z`;

    let savedStatus: string;
    let decisionSource: string;
    let manualOverridePreserved = false;

    if (existingRecord) {
      // --- Manual override protection ---
      if (existingRecord.decision_source === 'MANUAL') {
        manualOverridePreserved = true;
        savedStatus = existingRecord.status;
        decisionSource = 'MANUAL';

        // status, decision_source, qualified_at, finalized_at,
        // override_by_user_id, override_by_role, override_reason 보존
        // counts + last_evaluated_at + class_id만 갱신
        const updateData: any = {
          required_item_count: requiredItemCount,
          completed_item_count: completedItemCount,
          last_evaluated_at: nowIso,
        };
        if (classId !== null) {
          updateData.class_id = classId;
        }

        await svc.entities.AttendanceRecord.update(existingRecord.id, updateData);
      } else {
        // --- AUTO record ---

        // Finalized protection: PRESENT_AUTO or ABSENT with finalized_at
        const isFinalized =
          AUTO_FINAL_STATUSES.includes(existingRecord.status) && existingRecord.finalized_at;

        if (isFinalized) {
          // status 보존, counts만 갱신
          savedStatus = existingRecord.status;
          decisionSource = 'AUTO';

          const updateData: any = {
            required_item_count: requiredItemCount,
            completed_item_count: completedItemCount,
            last_evaluated_at: nowIso,
          };
          if (classId !== null) {
            updateData.class_id = classId;
          }

          await svc.entities.AttendanceRecord.update(existingRecord.id, updateData);
        } else {
          // Normal auto update
          savedStatus = computedStatus;
          decisionSource = 'AUTO';

          const updateData: any = {
            status: computedStatus,
            decision_source: 'AUTO',
            required_item_count: requiredItemCount,
            completed_item_count: completedItemCount,
            last_evaluated_at: nowIso,
          };
          if (classId !== null) {
            updateData.class_id = classId;
          }

          // qualified_at: PRESENT_AUTO가 처음 된 시각만 기록 (기존 값 보존)
          if (computedStatus === 'PRESENT_AUTO') {
            updateData.qualified_at = existingRecord.qualified_at || nowIso;
            updateData.finalized_at = nowIso;
          } else if (computedStatus === 'ABSENT') {
            updateData.finalized_at = nowIso;
          } else {
            // PENDING or IN_PROGRESS
            updateData.finalized_at = null;
          }

          await svc.entities.AttendanceRecord.update(existingRecord.id, updateData);
        }
      }
    } else {
      // --- Create new record ---

      savedStatus = computedStatus;
      decisionSource = 'AUTO';

      const createData: any = {
        attendance_key: attendanceKey,
        academy_id: academyId,
        student_id: studentId,
        class_id: classId,
        attendance_date: attendanceDateIso,
        status: computedStatus,
        decision_source: 'AUTO',
        required_item_count: requiredItemCount,
        completed_item_count: completedItemCount,
        last_evaluated_at: nowIso,
      };

      if (computedStatus === 'PRESENT_AUTO') {
        createData.qualified_at = nowIso;
        createData.finalized_at = nowIso;
      } else if (computedStatus === 'ABSENT') {
        createData.finalized_at = nowIso;
      }

      await svc.entities.AttendanceRecord.create(createData);
    }

    // --- 19. Return result ---

    return {
      outcome: 'EVALUATED',
      attendance_date: attendanceDate,
      status: savedStatus,
      computed_status: computedStatus,
      decision_source: decisionSource,
      required_item_count: requiredItemCount,
      completed_item_count: completedItemCount,
      attendance_key: attendanceKey,
      manual_override_preserved: manualOverridePreserved,
      assignments: assignmentsResult,
    };
  } catch (error) {
    return {
      outcome: 'ERROR',
      attendance_date: attendanceDate,
      assignments: [],
      error: {
        code: 'EVAL-500',
        message: error.message || '출석 평가 중 오류가 발생했습니다.',
      },
    };
  }
}