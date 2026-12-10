import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';
import {
  aggregateGameResults,
  resolveDateRange,
  filterByDate,
} from '../../shared/learningAnalytics.ts';

/**
 * hq_getDashboardOverview
 * HQ Dashboard 운영 현황 중앙 조회 (READ ONLY).
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Student / Teacher → AUTH-ACCESS-DENIED.
 *
 * academy_id는 "필터" 용도 (authorization 아님).
 * academy_id가 제공되면 서버에서 해당 Academy 존재 검증.
 *
 * 재사용 (새 중복 구현 금지):
 *   - aggregateGameResults, resolveDateRange, filterByDate (learningAnalytics.ts)
 *
 * 성능:
 *   - 5개 배치 fetch (Promise.all) + AuditLog 별도 graceful fetch
 *   - N+1 없음 (학원 수 × function 호출 방식 금지)
 *   - 한계: GameResult 5000, StudentProfile 5000, AcademyGameConfig 5000 cap
 *   - TECH DEBT: cursor pagination 도입 전 cap 존재
 *
 * AuditLog graceful fallback:
 *   - AuditLog 조회 실패 시 빈 배열로 처리, Dashboard 전체 깨지지 않음.
 *
 * 반환: { success, data: { scope, selected_academy, academy_overview, counts, learning_7d, recent_activity, recent_academies } }
 */
const MAX_ACADEMIES = 500;
const MAX_STUDENTS = 5000;
const MAX_GAME_RESULTS = 5000;
const MAX_CONFIGS = 5000;
const MAX_AUDIT_LOGS = 500;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);
    const academy_id = body.academy_id || null;

    // --- 1. Batch fetch critical data (N+1 금지) ---
    let academies, students, gameResults, gameConfigs, gameCatalog;
    try {
      [academies, students, gameResults, gameConfigs, gameCatalog] = await Promise.all([
        svc.entities.Academy.list('-created_date', MAX_ACADEMIES),
        svc.entities.StudentProfile.list('-created_date', MAX_STUDENTS),
        svc.entities.GameResult.list('-created_date', MAX_GAME_RESULTS),
        svc.entities.AcademyGameConfig.list('-created_date', MAX_CONFIGS),
        svc.entities.GameCatalog.list('-created_date', 100),
      ]);
    } catch (e) {
      return jsonResponse(
        fail('HQ-DASHBOARD-001', e?.message || '데이터 조회에 실패했습니다.'),
        { status: 500 }
      );
    }

    // --- 2. AuditLog graceful fetch (실패해도 Dashboard 깨지지 않음) ---
    let auditLogs = [];
    try {
      auditLogs = await svc.entities.AuditLog.list('-created_date', MAX_AUDIT_LOGS);
    } catch {
      // graceful fallback — AuditLog 조회 실패 시 빈 배열
    }

    // --- 3. Validate academy_id if provided ---
    const academyList = academies || [];
    let selectedAcademy = null;
    if (academy_id) {
      selectedAcademy = academyList.find((a) => a.id === academy_id);
      if (!selectedAcademy) {
        return jsonResponse(
          fail('HQ-DASHBOARD-002', '존재하지 않는 학원입니다.'),
          { status: 400 }
        );
      }
    }

    // --- 4. Build maps ---
    const academyMap = {};
    academyList.forEach((a) => {
      academyMap[a.id] = a;
    });
    const gameCatalogMap = {};
    (gameCatalog || []).forEach((g) => {
      gameCatalogMap[g.game_code] = g.game_name;
    });

    // --- 5. Filter by academy_id (filter only, not authorization) ---
    let filteredStudents = students || [];
    let filteredGameResults = gameResults || [];
    let filteredConfigs = gameConfigs || [];
    let filteredAuditLogs = auditLogs || [];

    if (academy_id) {
      filteredStudents = filteredStudents.filter((s) => s.academy_id === academy_id);
      filteredGameResults = filteredGameResults.filter((r) => r.academy_id === academy_id);
      filteredConfigs = filteredConfigs.filter((c) => c.academy_id === academy_id);
      filteredAuditLogs = filteredAuditLogs.filter((l) => l.academy_id === academy_id);
    }

    // --- 6. Academy Overview (항상 전체 기준) ---
    const totalAcademies = academyList.length;
    const activeAcademies = academyList.filter((a) => a.status === 'ACTIVE').length;
    const trialAcademies = academyList.filter((a) => a.contract_status === 'TRIAL').length;
    const suspendedAcademies = academyList.filter((a) => a.status === 'SUSPENDED').length;

    // --- 7. Operational Counts (선택 학원 필터 적용) ---
    const totalStudents = filteredStudents.length;
    const activeGameConfigs = filteredConfigs.filter((c) => c.enabled !== false).length;
    const totalGameResults = filteredGameResults.length;

    // --- 8. Learning 7d (reuse resolveDateRange, filterByDate, aggregateGameResults) ---
    const { cutoff: cutoff7d } = resolveDateRange('7d');
    const recentResults = filterByDate(filteredGameResults, cutoff7d);
    const recentAgg = aggregateGameResults(recentResults);
    const participatingStudentIds = [
      ...new Set(recentResults.map((r) => r.student_id).filter(Boolean)),
    ];
    const participatingStudentCount = participatingStudentIds.length;

    // Top game (most played in last 7 days)
    const byGame = {};
    recentResults.forEach((r) => {
      const gc = r.game_code;
      if (!gc) return;
      if (!byGame[gc]) byGame[gc] = 0;
      byGame[gc]++;
    });
    let topGame = null;
    let topGamePlays = 0;
    for (const [gc, count] of Object.entries(byGame)) {
      if (count > topGamePlays) {
        topGamePlays = count;
        topGame = {
          game_code: gc,
          game_name: gameCatalogMap[gc] || gc,
          plays: count,
        };
      }
    }

    // --- 9. Recent Activity (AuditLog, max 5, READ ONLY) ---
    const recentActivity = filteredAuditLogs.slice(0, 5).map((l) => ({
      id: l.id,
      created_date: l.created_date,
      action: l.action,
      target_type: l.target_type,
      target_label: l.target_label,
      actor_email: l.actor_email,
      academy_id: l.academy_id,
      academy_name:
        l.academy_id && academyMap[l.academy_id]
          ? academyMap[l.academy_id].academy_name
          : null,
    }));

    // --- 10. Recent Academies (max 5, 항상 전체 기준) ---
    const recentAcademies = academyList.slice(0, 5).map((a) => ({
      id: a.id,
      academy_code: a.academy_code,
      academy_name: a.academy_name,
      status: a.status,
      contract_status: a.contract_status,
      primary_color: a.primary_color,
      created_date: a.created_date,
    }));

    return jsonResponse({
      success: true,
      data: {
        scope: academy_id ? 'selected' : 'all',
        selected_academy: selectedAcademy
          ? {
              id: selectedAcademy.id,
              academy_code: selectedAcademy.academy_code,
              academy_name: selectedAcademy.academy_name,
            }
          : null,
        academy_overview: {
          total_academies: totalAcademies,
          active_academies: activeAcademies,
          trial_academies: trialAcademies,
          suspended_academies: suspendedAcademies,
        },
        counts: {
          students: totalStudents,
          active_game_configs: activeGameConfigs,
          total_game_results: totalGameResults,
        },
        learning_7d: {
          plays: recentAgg.total_plays,
          participating_students: participatingStudentCount,
          avg_accuracy: recentAgg.overall_accuracy,
          top_game: topGame,
        },
        recent_activity: recentActivity,
        recent_academies: recentAcademies,
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-DASHBOARD-001', error.message), { status: 500 });
  }
}