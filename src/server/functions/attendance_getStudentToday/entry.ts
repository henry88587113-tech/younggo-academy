import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';
import { evaluateAttendanceForStudent } from '../../shared/attendanceEvaluator.ts';

/**
 * attendance_getStudentToday
 * 학생 본인의 오늘 필수 학습 + 출석 상태를 반환한다.
 *
 * 원칙:
 *   - resolveStudentPlayContext() 로 student context 서버 결정.
 *   - body의 student_id / academy_id / class_id / date 신뢰하지 않는다.
 *   - 출석 평가 로직은 evaluateAttendanceForStudent() 에 위임.
 *   - GameResult / GameSession / AttendanceRecord 직접 접근 없음.
 *   - Question / GameSessionQuestion / QuestionResult 접근 없음.
 *   - GameCatalog 에서 game_name 조회만 수행.
 */

const ERROR_PREFIX = 'STUDENT-TODAY';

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

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // 1. Student auth — server-resolved context
    const ctx = await resolveStudentPlayContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error_code, message: ctx.error_message } },
        { status: 403 }
      );
    }

    const academyId = ctx.academy.id;
    const studentId = ctx.profile.id;
    const classId = ctx.classInfo?.id || ctx.profile.class_id || null;

    // 2. Server-generated today date (Asia/Seoul)
    const todayDate = getTodayInTimezone('Asia/Seoul');

    // 3. Evaluate attendance — single call to Evaluator
    const evalResult = await evaluateAttendanceForStudent({
      base44,
      academyId,
      studentId,
      classId,
      attendanceDate: todayDate,
    });

    // 4. Handle INTEGRITY_ERROR
    if (evalResult.outcome === 'INTEGRITY_ERROR') {
      return jsonResponse(
        {
          ok: false,
          error: {
            code: evalResult.error?.code || 'EVAL-INTEGRITY',
            message: evalResult.error?.message || '출석 데이터 무결성 오류입니다.',
          },
        },
        { status: 409 }
      );
    }

    // 5. Handle ERROR
    if (evalResult.outcome === 'ERROR') {
      return jsonResponse(
        {
          ok: false,
          error: {
            code: evalResult.error?.code || 'EVAL-ERROR',
            message: evalResult.error?.message || '출석 평가 중 오류가 발생했습니다.',
          },
        },
        { status: 500 }
      );
    }

    // 6. Build game name map from GameCatalog (authoritative source)
    const gameCodes = new Set<string>();
    if (evalResult.assignments) {
      for (const a of evalResult.assignments) {
        for (const item of a.items || []) {
          gameCodes.add(item.game_code);
        }
      }
    }

    const gameNameMap = new Map<string, string>();
    if (gameCodes.size > 0) {
      const svc = base44.asServiceRole;
      const allGames = await svc.entities.GameCatalog.filter({}, '-created_date', 100);
      for (const g of allGames || []) {
        gameNameMap.set(g.game_code, g.game_name || g.game_code);
      }
    }

    // 7. Build safe response assignments
    const assignments = (evalResult.assignments || []).map((a) => ({
      id: a.id,
      title: a.title,
      target_type: a.target_type,
      due_at: a.due_at,
      timezone: a.timezone,
      items: (a.items || []).map((item) => ({
        game_code: item.game_code,
        game_name: gameNameMap.get(item.game_code) || item.game_code,
        required_count: item.required_count,
        completed_count: item.consumed_count,
        completed: item.completed,
        min_accuracy_percent: item.min_accuracy_percent,
        sequence_no: item.sequence_no,
      })),
    }));

    // 8. Return NO_REQUIREMENT
    if (evalResult.outcome === 'NO_REQUIREMENT') {
      return jsonResponse({
        ok: true,
        date: todayDate,
        attendance: {
          outcome: 'NO_REQUIREMENT',
          status: 'NO_REQUIREMENT',
          required_item_count: 0,
          completed_item_count: 0,
        },
        assignments: [],
      });
    }

    // 9. Return EVALUATED
    return jsonResponse({
      ok: true,
      date: todayDate,
      attendance: {
        outcome: 'EVALUATED',
        status: evalResult.status,
        computed_status: evalResult.computed_status,
        decision_source: evalResult.decision_source,
        required_item_count: evalResult.required_item_count,
        completed_item_count: evalResult.completed_item_count,
        manual_override_preserved: evalResult.manual_override_preserved,
      },
      assignments,
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: ERROR_PREFIX + '-500',
          message: error.message || '오늘의 학습 정보를 불러오지 못했습니다.',
        },
      },
      { status: 500 }
    );
  }
}