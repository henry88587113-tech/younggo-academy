import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ, getJsonBody, fail } from '../../shared/academyQuestions.ts';

/**
 * hq_listStudents
 * HQ 관리자가 전체 학원의 학생을 중앙 조회한다.
 *
 * resolveHQ 필수: HQ_SUPER_ADMIN / HQ_ADMIN (V1: BASE44_ADMIN_BOOTSTRAP)만 호출 가능.
 * Academy Admin / Student / Teacher → 호출 시 AUTH-ACCESS-DENIED.
 *
 * academy_id는 "필터" 용도로만 사용한다 (authorization 아님).
 * HQ는 전체 tenant의 학생을 조회할 수 있다.
 *
 * 반환: { success, data: { students, page, page_size, has_more } }
 */
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;
const FETCH_BATCH = 500; // DB에서 한 번에 가져오는 최대 수 (search/filter 후 pagination)

const STUDENT_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED'];
const LINK_STATUSES = ['LINKED', 'UNLINKED'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);

    // --- Pagination params ---
    const page = Math.max(1, parseInt(body.page) || 1);
    const page_size = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(body.page_size) || DEFAULT_PAGE_SIZE));

    // --- Filter params (all optional) ---
    const academy_id = body.academy_id || null; // filter only, not authorization
    const status = body.status && STUDENT_STATUSES.includes(body.status) ? body.status : null;
    const link_status = body.link_status && LINK_STATUSES.includes(body.link_status) ? body.link_status : null;
    const search = String(body.search || '').trim().toLowerCase();

    // --- 1. Fetch academies (for search by academy name/code + enrichment) ---
    const academies = await svc.entities.Academy.list('-created_date', 500);
    const academyMap = {};
    (academies || []).forEach((a) => {
      academyMap[a.id] = a;
    });

    // --- 2. Fetch students with DB-level filters ---
    const query = {};
    if (academy_id) query.academy_id = academy_id;
    if (status) query.status = status;

    const students = await svc.entities.StudentProfile.filter(query, '-created_date', FETCH_BATCH);
    let result = students || [];

    // --- 3. Apply link_status filter (server-side) ---
    if (link_status === 'LINKED') {
      result = result.filter((s) => !!s.user_id);
    } else if (link_status === 'UNLINKED') {
      result = result.filter((s) => !s.user_id);
    }

    // --- 4. Apply search filter (server-side, using academy map) ---
    if (search) {
      result = result.filter((s) => {
        const name = (s.student_name || '').toLowerCase();
        const academy = academyMap[s.academy_id];
        const academyName = (academy?.academy_name || '').toLowerCase();
        const academyCode = (academy?.academy_code || '').toLowerCase();
        return name.includes(search) || academyName.includes(search) || academyCode.includes(search);
      });
    }

    // --- 5. Pagination ---
    const total_filtered = result.length;
    const offset = (page - 1) * page_size;
    const has_more = offset + page_size < total_filtered;
    const pageResults = result.slice(offset, offset + page_size);

    // --- 6. Enrich page results with class names ---
    const classIds = [...new Set(pageResults.map((s) => s.class_id).filter(Boolean))];
    const classMap = {};
    if (classIds.length > 0) {
      const classes = await svc.entities.AcademyClass.list('-created_date', 500);
      (classes || []).forEach((c) => {
        classMap[c.id] = c;
      });
    }

    // --- 7. Enrich page results with user emails ---
    const userIds = [...new Set(pageResults.map((s) => s.user_id).filter(Boolean))];
    const emailMap = {};
    if (userIds.length > 0) {
      const users = await svc.entities.User.list();
      (users || []).forEach((u) => {
        if (userIds.includes(u.id)) emailMap[u.id] = u.email;
      });
    }

    // --- 8. Build response rows ---
    const rows = pageResults.map((s) => {
      const academy = academyMap[s.academy_id];
      const cls = classMap[s.class_id];
      return {
        student_id: s.id,
        student_name: s.student_name || '',
        student_number: s.student_number || '',
        nickname: s.nickname || '',
        academy_id: s.academy_id || '',
        academy_code: academy?.academy_code || '',
        academy_name: academy?.academy_name || '',
        class_id: s.class_id || '',
        class_name: cls?.class_name || '',
        level: s.level || '',
        status: s.status || '',
        user_id: s.user_id || '',
        linked_email: s.user_id ? (emailMap[s.user_id] || '') : '',
        joined_at: s.joined_at || '',
        created_date: s.created_date || '',
      };
    });

    return jsonResponse({
      success: true,
      data: {
        students: rows,
        page,
        page_size,
        has_more,
        total_filtered,
      },
    });
  } catch (error) {
    return jsonResponse(fail('HQ-STUDENT-001', error.message), { status: 500 });
  }
}