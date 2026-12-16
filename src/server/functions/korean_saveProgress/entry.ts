import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveStudentForLearning, getJsonBody, fail } from '../../shared/learningHistory.ts';
import { buildProgressPatch, progressView } from '../../shared/koreanProgress.ts';

/**
 * korean_saveProgress
 * 학생이 [알아요(통과)]·[더 외우기]를 누르거나 단계 게임을 마칠 때 그 단계의 진행을 저장한다.
 * 한 학생 × 한 단계당 문서 1개(id = student_id_stage_id)를 갱신한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentForLearning(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, student_id, academy_id } = ctx;

    const body = await getJsonBody(req);
    const patch = buildProgressPatch(body?.stage_id, body);
    if (patch.error) return jsonResponse(patch.error);

    const now = new Date().toISOString();
    const docId = `${student_id}_${patch.stage_id}`;
    const existing = await svc.entities.KoreanProgress.filter({ student_id, academy_id, stage_id: patch.stage_id });
    const row = (existing || [])[0];

    const values = {
      academy_id,
      student_id,
      stage_id: patch.stage_id,
      known_ids: patch.known_ids,
      review_ids: patch.review_ids,
      game_best: Math.max(patch.game_best, Number(row?.game_best) || 0),
      game_plays: Math.max(patch.game_plays, Number(row?.game_plays) || 0),
      last_at: now,
      updated_date: now,
    };

    let saved;
    if (row) {
      saved = await svc.entities.KoreanProgress.update(row.id, values);
    } else {
      saved = await svc.entities.KoreanProgress.create({
        id: docId,
        ...values,
        created_date: now,
      });
    }

    return jsonResponse({ success: true, data: { progress: progressView(saved || values) } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-003', error.message), { status: 500 });
  }
}
