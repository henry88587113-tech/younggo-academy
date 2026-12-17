import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { getJsonBody, fail, resolveAcademy } from '../../shared/academyPeople.ts';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { KOREAN_RECRUIT, KOREAN_RECRUIT_CLASS_IDS } from '../../../data/koreanRecruit2027.js';
import { setApplyCounter } from '../../../lib/koreanApplyCounter.js';

/**
 * korean_applications — 2027년 모집 신청자 관리 (원장 · 본사)
 *
 * body
 *   scope  'academy' | 'hq'   academy = 로그인한 원장의 학원, hq = academy_code 로 지정한 학원
 *   action 'list' | 'status' | 'delete'
 *
 * 원칙
 *  · academy_id 는 로그인 멤버십(원장) 또는 본사 권한에서만 도출한다. 요청 body 의 academy_id 는 쓰지 않는다.
 *  · 목록에는 그 학원의 2027 신청서만 나온다(다른 학원 신청서는 읽지도 않는다).
 *  · 상태는 접수(received) / 승인(approved) / 대기(waiting) 세 가지뿐이다.
 */

const STATUS_IDS = new Set(KOREAN_RECRUIT.statuses.map((s) => s.id));

async function resolveScope(base44, body) {
  const scope = body?.scope === 'hq' ? 'hq' : 'academy';
  if (scope === 'hq') {
    const ctx = await resolveHQ(base44);
    if (ctx.error) return { error: ctx.error };
    const code = String(body?.academy_code || 'koreanclick').trim();
    const rows = await ctx.svc.entities.Academy.filter({ academy_code: code });
    const academy = (rows || [])[0];
    if (!academy) return { error: fail('KOREAN-040', '학원을 찾을 수 없습니다.') };
    return { scope, svc: ctx.svc, academy };
  }
  const ctx = await resolveAcademy(base44);
  if (ctx.error) return { error: ctx.error };
  let academy = null;
  try { academy = await ctx.svc.entities.Academy.get(ctx.academy_id); } catch (e) { academy = null; }
  if (!academy) return { error: fail('KOREAN-041', '학원 정보를 찾을 수 없습니다.') };
  return { scope, svc: ctx.svc, academy };
}

function summarize(rows) {
  const counts = { beginner: 0, intermediate: 0 };
  for (const row of rows || []) if (counts[row.class_id] !== undefined) counts[row.class_id] += 1;
  return {
    capacity: KOREAN_RECRUIT.capacity_per_class,
    total: (rows || []).length,
    classes: KOREAN_RECRUIT_CLASS_IDS.reduce((out, id) => {
      const count = counts[id] || 0;
      out[id] = {
        id,
        label: KOREAN_RECRUIT.classes[id].label,
        time_label: KOREAN_RECRUIT.classes[id].time_label,
        capacity: KOREAN_RECRUIT.capacity_per_class,
        applied: count,
        left: Math.max(0, KOREAN_RECRUIT.capacity_per_class - count),
        full: count >= KOREAN_RECRUIT.capacity_per_class,
      };
      return out;
    }, {}),
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await getJsonBody(req);
    const ctx = await resolveScope(base44, body);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, academy, scope } = ctx;
    const action = String(body?.action || 'list');

    if (action === 'list') {
      const rows = await svc.entities.KoreanApplication.filter(
        { academy_id: academy.id, cohort: KOREAN_RECRUIT.cohort },
        '-applied_at',
      );
      const list = (rows || []).map((row) => ({
        id: row.id,
        application_no: row.application_no || '',
        name: row.name || '',
        nationality: row.nationality || '',
        gender: row.gender || '',
        phone: row.phone || '',
        whatsapp: row.whatsapp || '',
        whatsapp_link: row.whatsapp_link || '',
        email: row.email || '',
        class_id: row.class_id || 'beginner',
        class_label: row.class_label || KOREAN_RECRUIT.classes[row.class_id]?.label || '',
        class_time: row.class_time || '',
        level_score: Number(row.level_score) || 0,
        domains: row.domains || {},
        source: row.source || 'test',
        status: row.status || 'received',
        applied_at: row.applied_at || row.created_date || '',
      }));
      const summary = summarize(list);
      // 공개 인원 카운트를 실제 접수 내용으로 다시 맞춘다(모집공고 화면이 읽는 유일한 곳).
      // KoreanApplication 본문은 이제 원장·본사만 읽을 수 있으므로, 인원은 이 문서에 따로 남긴다.
      const countsForCounter = { beginner: summary.classes.beginner?.applied || 0, intermediate: summary.classes.intermediate?.applied || 0 };
      await setApplyCounter(academy.id, KOREAN_RECRUIT.cohort, countsForCounter);
      return jsonResponse({
        success: true,
        data: {
          scope,
          academy: { id: academy.id, academy_code: academy.academy_code, academy_name: academy.academy_name },
          cohort: KOREAN_RECRUIT.cohort,
          cohort_label: KOREAN_RECRUIT.label,
          summary,
          applications: list,
        },
      });
    }

    if (action === 'status' || action === 'delete') {
      const id = String(body?.id || '').trim();
      if (!id) return jsonResponse(fail('KOREAN-042', '신청서를 찾을 수 없습니다.'));
      let row = null;
      try { row = await svc.entities.KoreanApplication.get(id); } catch (e) { row = null; }
      if (!row || row.academy_id !== academy.id || row.cohort !== KOREAN_RECRUIT.cohort) {
        return jsonResponse(fail('KOREAN-043', '이 학원의 2027 신청서가 아닙니다.'));
      }

      if (action === 'delete') {
        await svc.entities.KoreanApplication.delete(id);
        return jsonResponse({ success: true, data: { deleted: id } });
      }

      const status = String(body?.status || '').trim();
      if (!STATUS_IDS.has(status)) return jsonResponse(fail('KOREAN-044', '상태 값이 올바르지 않습니다.'));
      const saved = await svc.entities.KoreanApplication.update(id, { status, updated_date: new Date().toISOString() });
      return jsonResponse({ success: true, data: { application: saved } });
    }

    return jsonResponse(fail('KOREAN-045', '알 수 없는 요청입니다.'));
  } catch (error) {
    return jsonResponse(fail('KOREAN-046', error.message), { status: 500 });
  }
}
