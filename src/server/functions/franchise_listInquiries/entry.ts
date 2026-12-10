import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { buildReceiptNo, fail } from '../../shared/franchiseSite.ts';

/**
 * franchise_listInquiries
 * 본사 관리자 '가맹신청 관리' 목록. (HQ 권한 필요)
 *
 * - status: ALL | NEW | APPROVED | REJECTED 필터
 * - 승인된 신청은 연결된 학원의 이름·공개 주소를 함께 내려준다
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const body = await getJsonBody(req);
    const status = String(body.status || 'ALL').toUpperCase();

    const rows = await svc.entities.FranchiseInquiry.list('-created_date', 500);
    const academies = await svc.entities.Academy.list('created_date', 500);
    const academyById = new Map((academies || []).map((a: any) => [a.id, a]));

    const all = (rows || []).map((row: any) => {
      const academy = row.academy_id ? academyById.get(row.academy_id) : null;
      return {
        ...row,
        receipt_no: buildReceiptNo(row.created_date, row.id),
        academy_name_linked: academy?.academy_name || null,
        academy_code_linked: academy?.academy_code || row.assigned_code || null,
      };
    });

    const counts = {
      ALL: all.length,
      NEW: all.filter((r) => r.status === 'NEW').length,
      APPROVED: all.filter((r) => r.status === 'APPROVED').length,
      REJECTED: all.filter((r) => r.status === 'REJECTED').length,
    };

    const inquiries = status === 'ALL' ? all : all.filter((r) => r.status === status);

    return jsonResponse({ success: true, data: { inquiries, counts } });
  } catch (error: any) {
    return jsonResponse(fail('FRANCHISE-020', error?.message || '신청 목록을 불러오지 못했습니다.'), {
      status: 500,
    });
  }
}
