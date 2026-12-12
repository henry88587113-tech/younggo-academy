import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';
import {
  analyzeHomework,
  summarizeStudentHomework,
  DEFAULT_WINDOW_DAYS,
} from '../../shared/homeworkAnalytics.ts';

/**
 * homework_getStudentAlerts (Student — READ ONLY)
 * 학생 알림창(상단 종)에 표시할 "미완료 게임 숙제 N건" + 선생님 알림.
 *
 *  - resolveStudentPlayContext() 로 학생 본인 컨텍스트 서버 결정.
 *  - body 의 student_id / academy_id 신뢰하지 않는다.
 *  - 완료 판정은 학습 이력 분석 엔진(homeworkAnalytics)에 위임.
 *  - HomeworkReminder 는 원장/관리자가 등록한 알림만 본인 것만 반환한다.
 */

const ERROR_PREFIX = 'HOMEWORK-ALERTS';
const ASSIGNMENT_LIMIT = 300;
const ITEM_LIMIT = 2000;
const SESSION_LIMIT = 1000;
const RESULT_LIMIT = 1000;
const REMINDER_LIMIT = 30;

function todayInTimezone() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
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

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentPlayContext(base44);
    if (ctx.error_code) {
      return jsonResponse(
        { ok: false, error: { code: ctx.error_code, message: ctx.error_message } },
        { status: 403 }
      );
    }

    const academyId = ctx.academy.id;
    const studentId = ctx.profile.id;
    const svc = base44.asServiceRole;

    const [assignmentsRaw, itemsRaw, sessionsRaw, resultsRaw, remindersRaw, catalogRaw, classRaw] =
      await Promise.all([
        svc.entities.LearningAssignment.filter(
          { academy_id: academyId, status: 'PUBLISHED' },
          '-published_at',
          ASSIGNMENT_LIMIT
        ),
        svc.entities.LearningAssignmentItem.filter({ academy_id: academyId }, 'sequence_no', ITEM_LIMIT),
        svc.entities.GameSession.filter({ academy_id: academyId, student_id: studentId }, '-created_date', SESSION_LIMIT),
        svc.entities.GameResult.filter({ academy_id: academyId, student_id: studentId }, '-completed_at', RESULT_LIMIT),
        svc.entities.HomeworkReminder.filter(
          { academy_id: academyId, student_id: studentId },
          '-created_date',
          REMINDER_LIMIT
        ).catch(() => []),
        svc.entities.GameCatalog.filter({}, '-created_date', 100),
        ctx.classInfo?.id
          ? Promise.resolve([{ id: ctx.classInfo.id, class_name: ctx.classInfo.class_name }])
          : Promise.resolve([]),
      ]);

    const assignments = assignmentsRaw || [];
    const assignmentIds = new Set(assignments.map((a) => a.id));
    const items = (itemsRaw || []).filter((it) => assignmentIds.has(it.assignment_id));
    const classMap: Record<string, string> = {};
    for (const c of classRaw || []) if (c && c.id) classMap[c.id] = c.class_name;
    if (ctx.classInfo?.id && !classMap[ctx.classInfo.id]) {
      classMap[ctx.classInfo.id] = ctx.classInfo.class_name || '';
    }

    const gameNames: Record<string, string> = {};
    for (const g of catalogRaw || []) gameNames[g.game_code] = g.game_name || g.game_code;

    const { students } = analyzeHomework({
      students: [
        {
          id: studentId,
          student_name: ctx.profile.student_name,
          student_number: ctx.profile.student_number,
          class_id: ctx.classInfo?.id || ctx.profile.class_id || null,
        },
      ],
      assignments,
      items,
      results: resultsRaw || [],
      sessions: sessionsRaw || [],
      classMap,
      windowDays: DEFAULT_WINDOW_DAYS,
    });

    const row = students[0] || null;
    const summary = summarizeStudentHomework(row);

    const assignmentsOut = (row?.missing || []).map((m) => ({
      assignment_id: m.assignment_id,
      title: m.title,
      due_at: m.due_at,
      assignment_date: m.assignment_date,
      status: m.status,
      overdue_days: m.overdue_days,
      progress: m.progress,
      games: m.items.map((i) => ({
        game_code: i.game_code,
        game_name: gameNames[i.game_code] || i.game_code,
        required_count: i.required_count,
        completed_count: i.completed_count,
        remaining: i.remaining,
        completed: i.completed,
        min_accuracy_percent: i.min_accuracy_percent,
      })),
    }));

    const reminders = (remindersRaw || []).map((r) => ({
      id: r.id,
      title: r.title || '선생님 알림',
      message: r.message || '',
      read: r.read === true,
      created_date: r.created_date || null,
      teacher_name: r.created_by_name || '',
    }));

    return jsonResponse({
      ok: true,
      data: {
        date: todayInTimezone(),
        student_name: ctx.profile.student_name || '',
        summary,
        assignments: assignmentsOut,
        reminders,
        has_incomplete: (row?.incomplete_assignments || 0) > 0,
      },
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: `${ERROR_PREFIX}-500`,
          message: error?.message || '숙제 알림을 불러오지 못했습니다.',
        },
      },
      { status: 500 }
    );
  }
}
