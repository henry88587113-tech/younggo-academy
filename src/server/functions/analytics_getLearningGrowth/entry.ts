import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveAcademy,
  getJsonBody,
  fail,
  fetchAcademyGameResults,
  buildStudentMap,
  buildClassMap,
  buildGameCatalogMap,
  validateClassInAcademy,
} from '../../shared/learningAnalytics.ts';
import { buildGrowth } from '../../shared/learningGrowth.ts';

/**
 * analytics_getLearningGrowth (Academy Admin)
 * "학습 효과 상승 그래프" — 회차별/주간별 점수·정답률 추이 + 개인별/반별 성장 요약.
 *
 *  - resolveAcademy() 로 OWNER/ADMIN 권한 + academy_id 서버 결정.
 *  - GameResult 원장 기반 실시간 집계 (별도 통계 테이블 저장 없음).
 *  - weeks(4|8|12) · class_id · game_code 필터.
 *
 * 출력:
 *   data: { summary, weekly[], classes[], students[], class_options[], has_data }
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveAcademy(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { academy_id, svc } = ctx;
    const body = await getJsonBody(req);

    const weeksRaw = Number(body.weeks) || 4;
    const weeks = [4, 8, 12].includes(weeksRaw) ? weeksRaw : 4;
    const class_id = body.class_id || null;
    const game_code = body.game_code || null;

    if (class_id) {
      const classCheck = await validateClassInAcademy(svc, class_id, academy_id);
      if (classCheck.error) return jsonResponse(classCheck.error);
    }

    const date_filter = weeks >= 8 ? '90d' : '30d';

    const [allResults, studentMap, classMapRaw] = await Promise.all([
      fetchAcademyGameResults(svc, academy_id, { date_filter, game_code }),
      buildStudentMap(svc, academy_id),
      buildClassMap(svc, academy_id),
    ]);

    // buildClassMap 은 { class_name, class_code, ... } 객체 맵이다.
    // 성장 엔진은 class_id → 반 이름(문자열) 맵을 기대하므로 여기서 변환한다.
    const classMap: Record<string, string> = {};
    for (const [id, c] of Object.entries(classMapRaw || {})) {
      classMap[id] = (c && c.class_name) || '반';
    }

    let students = Object.entries(studentMap).map(([id, s]) => ({
      id,
      student_name: s.student_name,
      student_number: s.student_number,
      class_id: s.class_id,
      status: s.status,
    }));
    // 재원생 우선 (INACTIVE 는 과거 기록만 남은 경우)
    students = students.filter((s) => s.status !== 'INACTIVE');

    if (class_id) students = students.filter((s) => s.class_id === class_id);
    const allowed = new Set(students.map((s) => s.id));
    const scoped = allResults.filter((r) => allowed.has(r.student_id));

    const gameCodes = [...new Set(scoped.map((r) => r.game_code).filter(Boolean))];
    const gameNames = await buildGameCatalogMap(svc, gameCodes);

    const growth = buildGrowth({
      results: scoped,
      students,
      classMap,
      weeks,
      gameNames,
    });

    const classOptions = Object.entries(classMap)
      .map(([id, name]) => ({ class_id: id, class_name: name }))
      .sort((a, b) => String(a.class_name).localeCompare(String(b.class_name), 'ko'));

    return jsonResponse({
      success: true,
      data: {
        ...growth,
        class_options: classOptions,
        weeks,
        date_filter,
        has_data: scoped.length > 0,
      },
    });
  } catch (error) {
    return jsonResponse(fail('GROWTH-500', error?.message || '성장 그래프를 불러오지 못했습니다.'), {
      status: 500,
    });
  }
}
