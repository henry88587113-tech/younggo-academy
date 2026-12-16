import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail } from '../../shared/academyPeople.ts';
import { buildProgressPatch, progressView } from '../../../lib/koreanProgressStore.js';

/**
 * korean_saveLearnerProgress — 로그인 없이 '이름'만 넣고 배우는 학습자(게스트)의 이력 저장
 *
 * 왜 필요한가
 *  · 코리언클릭 국제교육원은 전 세계 외국인에게 무료로 수업한다. 카훗처럼 '이름만 넣고' 들어오는
 *    학생이 대부분이라, 로그인 계정 없이도 통과 카드·게임 점수가 원장 통합관리 화면에 쌓여야 한다.
 *  · 학생 계정으로 로그인한 경우에는 korean_saveProgress 를 쓴다(그쪽이 학생 본인 이력).
 *
 * 안전장치
 *  · learner_id 는 브라우저가 만든 무작위 값(24자리)만 받는다.
 *  · 이름은 1~20자, 단계·카드 id 는 교재에 있는 것만 저장한다.
 *  · 학원은 academy_code 로 찾고, 그 학원 id 로만 저장한다.
 */
const LEARNER_ID = /^[a-z0-9]{12,32}$/;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await getJsonBody(req);

    const academy_code = String(body?.academy_code || 'koreanclick').trim();
    const learner_id = String(body?.learner_id || '').trim().toLowerCase();
    const learner_name = String(body?.learner_name || '').trim().slice(0, 20);
    if (!LEARNER_ID.test(learner_id)) {
      return jsonResponse(fail('KOREAN-010', '학습자 id 형식이 올바르지 않습니다.'));
    }
    if (!learner_name) {
      return jsonResponse(fail('KOREAN-011', '이름을 입력해 주세요.'));
    }

    const academies = await svc.entities.Academy.filter({ academy_code });
    const academy = (academies || [])[0];
    if (!academy) {
      return jsonResponse(fail('KOREAN-012', '학원을 찾을 수 없습니다.'));
    }

    const patch = buildProgressPatch(body?.stage_id, body);
    if (patch.error) return jsonResponse(patch.error);

    const student_id = `learner_${learner_id}`;
    const now = new Date().toISOString();
    const existing = await svc.entities.KoreanProgress.filter({
      academy_id: academy.id, student_id, stage_id: patch.stage_id,
    });
    const row = (existing || [])[0];
    const values = {
      academy_id: academy.id,
      student_id,
      learner_name,
      stage_id: patch.stage_id,
      known_ids: patch.known_ids,
      review_ids: patch.review_ids,
      game_best: Math.max(patch.game_best, Number(row?.game_best) || 0),
      game_plays: Math.max(patch.game_plays, Number(row?.game_plays) || 0),
      last_at: now,
      updated_date: now,
    };
    const saved = row
      ? await svc.entities.KoreanProgress.update(row.id, values)
      : await svc.entities.KoreanProgress.create({ id: `${student_id}_${patch.stage_id}`, ...values, created_date: now });

    return jsonResponse({ success: true, data: { progress: progressView(saved || values), learner_name } });
  } catch (error) {
    return jsonResponse(fail('KOREAN-013', error.message), { status: 500 });
  }
}
