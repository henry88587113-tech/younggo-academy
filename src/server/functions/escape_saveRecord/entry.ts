import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import { resolveStudentPlayContext } from '../../shared/studentPlayAuth.ts';
import {
  validateEscapeRecordInput,
  buildEscapeRanking,
} from '../../../lib/escapeRanking.js';

/**
 * escape_saveRecord (Student)
 * 방탈출(미로) 완주 기록을 방탈출 전용 컬렉션 EscapeRecord 에 저장한다.
 *  · 일반 게임 누적 랭킹(GameResult · ranking_score 합산)에는 넣지 않는다.
 *  · academy_id / student_id 는 서버가 로그인한 학생(Student)에게서 결정한다 (body 무시).
 *  · 같은 완주(run_id)는 두 번 저장하지 않는다(재시도 멱등).
 *
 * 입력: course(초등|중등|고등|수능), escape_ms, score, doors, correct, wrong, mode(solo|duel|class), run_id
 * 출력: record, rank(그 코스에서의 내 순위), best_ms(내 최단), escape_count(내 탈출 횟수)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveStudentPlayContext(base44);
    if (ctx.error_code) {
      return jsonResponse(fail(ctx.error_code, ctx.error_message));
    }
    const { profile, academy } = ctx;
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);
    const checked = validateEscapeRecordInput(body);
    if (!checked.ok) {
      return jsonResponse(fail(checked.error_code, checked.error_message));
    }
    const v = checked.value;

    // 같은 완주를 두 번 저장하지 않는다 (네트워크 재시도 대비)
    if (v.run_id) {
      const existing = await svc.entities.EscapeRecord.filter({ run_id: v.run_id }, null, 1);
      if (existing && existing.length) {
        let summary = null;
        try {
          const all = await svc.entities.EscapeRecord.filter({ academy_id: academy.id }, '-created_date', 20000);
          const mine = buildEscapeRanking(all, { course: v.course }).find((e) => e.student_id === profile.id);
          if (mine) summary = { rank: mine.rank, best_ms: mine.best_ms, escape_count: mine.escape_count };
        } catch (e) { /* 요약을 못 만들어도 저장 결과는 돌려준다 */ }
        return jsonResponse({ success: true, data: { record: existing[0], duplicate: true, ...(summary || {}) } });
      }
    }

    const record = await svc.entities.EscapeRecord.create({
      academy_id: academy.id,
      student_id: profile.id,
      course: v.course,
      escape_ms: v.escape_ms,
      score: v.score,
      doors: v.doors,
      correct: v.correct,
      wrong: v.wrong,
      mode: v.mode,
      run_id: v.run_id || '',
      completed_at: new Date().toISOString(),
    });

    // 저장 직후 이 코스에서의 내 순위·최단 기록·탈출 횟수 (결과 화면 안내용)
    let summary = { rank: 1, best_ms: record.escape_ms, escape_count: 1 };
    try {
      const all = await svc.entities.EscapeRecord.filter({ academy_id: academy.id }, '-created_date', 20000);
      const mine = buildEscapeRanking(all, { course: v.course }).find((e) => e.student_id === profile.id);
      if (mine) summary = { rank: mine.rank, best_ms: mine.best_ms, escape_count: mine.escape_count };
    } catch (e) { /* 요약을 못 만들어도 저장 결과는 돌려준다 */ }

    return jsonResponse({ success: true, data: { record, ...summary } });
  } catch (error) {
    return jsonResponse(
      fail('ESCAPE-RANK-004', error?.message || '방탈출 기록 저장에 실패했습니다.'),
      { status: 500 },
    );
  }
}
