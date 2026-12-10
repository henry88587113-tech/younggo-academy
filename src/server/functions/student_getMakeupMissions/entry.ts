import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';

/**
 * student_getMakeupMissions
 * 학생 본인에게 발급된 "결석 보강 미션"([보강] 숙제)을 반환한다.
 *
 * 원칙:
 *   - resolveStudentPlayContext() 로 student/academy 서버 결정 (body 신뢰 금지)
 *   - READ ONLY
 *   - 출석 판정용(attendance_required=true) 숙제와 분리해, 보강 미션만 따로 보여 준다.
 */

const LOOKBACK_DAYS = 14;

function dateOnly(value) {
  if (!value) return '';
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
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

    const svc = base44.asServiceRole;
    const academyId = ctx.academy.id;
    const studentId = ctx.profile.id;

    const assignments = await svc.entities.LearningAssignment.filter(
      { academy_id: academyId, student_id: studentId, target_type: 'STUDENT', status: 'PUBLISHED' },
      '-assignment_date',
      50
    );

    const now = Date.now();
    const missions = (assignments || []).filter((a) => {
      if (!String(a.title || '').startsWith('[보강]')) return false;
      const due = a.due_at ? new Date(a.due_at).getTime() : null;
      if (due && due < now - LOOKBACK_DAYS * 24 * 60 * 60 * 1000) return false;
      return true;
    });

    if (missions.length === 0) {
      return jsonResponse({ ok: true, missions: [] });
    }

    const [itemRows, catalog] = await Promise.all([
      svc.entities.LearningAssignmentItem.filter({ academy_id: academyId }, 'sequence_no', 500),
      svc.entities.GameCatalog.filter({ status: 'ACTIVE' }, '-created_date', 100),
    ]);

    const nameByCode = {};
    for (const g of catalog || []) nameByCode[g.game_code] = g.game_name || g.game_code;

    const itemsByAssignment = {};
    for (const it of itemRows || []) {
      if (!it.assignment_id) continue;
      if (!itemsByAssignment[it.assignment_id]) itemsByAssignment[it.assignment_id] = [];
      itemsByAssignment[it.assignment_id].push(it);
    }

    return jsonResponse({
      ok: true,
      missions: missions.map((a) => ({
        id: a.id,
        title: a.title,
        assignment_date: dateOnly(a.assignment_date),
        due_at: a.due_at || null,
        items: (itemsByAssignment[a.id] || [])
          .slice()
          .sort((x, y) => (x.sequence_no || 0) - (y.sequence_no || 0))
          .map((it) => ({
            game_code: it.game_code,
            game_name: nameByCode[it.game_code] || it.game_code,
            required_count: it.required_count || 1,
            min_accuracy_percent:
              typeof it.min_accuracy_percent === 'number' ? it.min_accuracy_percent : null,
          })),
      })),
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: 'STUDENT-MAKEUP-500',
          message: error?.message || '보강 미션을 불러오지 못했습니다.',
        },
      },
      { status: 500 }
    );
  }
}
