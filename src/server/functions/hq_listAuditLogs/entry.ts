import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

/**
 * hq_listAuditLogs
 * HQ 관리자용 감사 로그 조회 (READ ONLY).
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Student / Teacher → AUTH-ACCESS-DENIED.
 *
 * 필터:
 *   - date_filter: ALL | 7d | 30d
 *   - action: 특정 action constant
 *   - academy_id: 특정 학원
 *   - actor_user_id: 특정 관리자
 *   - target_type: 특정 대상 타입
 *   - search: actor_email, target_label, academy_name, metadata(game_code) 검색
 *
 * Pagination:
 *   - page (default 1)
 *   - page_size (default 50, max 100)
 *   - newest first (created_date DESC)
 *
 * N+1 방지: Academy map은 1회 batch fetch로 구성.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);

    // --- 필터 파싱 ---
    const date_filter = String(body.date_filter || 'ALL');
    const action_filter = body.action || null;
    const academy_filter = body.academy_id || null;
    const actor_filter = body.actor_user_id || null;
    const target_type_filter = body.target_type || null;
    const search = String(body.search || '').trim().toLowerCase();

    // --- Pagination ---
    const page = Math.max(1, parseInt(body.page) || 1);
    const page_size = Math.min(100, Math.max(1, parseInt(body.page_size) || 50));

    // --- Date cutoff ---
    let cutoff: string | null = null;
    if (date_filter === '7d') {
      cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    } else if (date_filter === '30d') {
      cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }

    // --- Build filter query ---
    const query: Record<string, any> = {};
    if (action_filter) query.action = action_filter;
    if (academy_filter) query.academy_id = academy_filter;
    if (actor_filter) query.actor_user_id = actor_filter;
    if (target_type_filter) query.target_type = target_type_filter;

    // --- Fetch logs (newest first, up to 500) ---
    const limit = 500;
    let logs = await svc.entities.AuditLog.filter(query, '-created_date', limit);

    // --- Academy map (1회 batch fetch, N+1 방지) ---
    const allAcademies = await svc.entities.Academy.list('-created_date', 500);
    const academyMap: Record<string, { academy_name: string; academy_code: string }> = {};
    for (const a of allAcademies || []) {
      academyMap[a.id] = { academy_name: a.academy_name, academy_code: a.academy_code };
    }

    // --- Date filter (server-side) ---
    if (cutoff) {
      logs = logs.filter((l: any) => l.created_date && l.created_date >= cutoff);
    }

    // --- Search filter (server-side) ---
    if (search) {
      logs = logs.filter((l: any) => {
        const email = (l.actor_email || '').toLowerCase();
        const label = (l.target_label || '').toLowerCase();
        const academyName = l.academy_id && academyMap[l.academy_id]
          ? (academyMap[l.academy_id].academy_name || '').toLowerCase()
          : '';
        const meta = JSON.stringify(l.metadata || {}).toLowerCase();
        return email.includes(search) || label.includes(search) || academyName.includes(search) || meta.includes(search);
      });
    }

    // --- Enrich logs with academy info ---
    const enriched = logs.map((l: any) => ({
      id: l.id,
      created_date: l.created_date,
      actor_user_id: l.actor_user_id,
      actor_email: l.actor_email,
      actor_role: l.actor_role,
      action: l.action,
      target_type: l.target_type,
      target_id: l.target_id,
      target_label: l.target_label,
      academy_id: l.academy_id,
      academy_name: l.academy_id && academyMap[l.academy_id] ? academyMap[l.academy_id].academy_name : null,
      academy_code: l.academy_id && academyMap[l.academy_id] ? academyMap[l.academy_id].academy_code : null,
      before_data: l.before_data,
      after_data: l.after_data,
      metadata: l.metadata,
    }));

    // --- Paginate ---
    const total = enriched.length;
    const start = (page - 1) * page_size;
    const paged = enriched.slice(start, start + page_size);

    return jsonResponse({
      success: true,
      data: {
        logs: paged,
        total,
        page,
        page_size,
        has_more: start + page_size < total,
      },
    });
  } catch (error) {
    return jsonResponse(fail('AUDIT-001', error.message), { status: 500 });
  }
}