import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';
import { fail } from '../../shared/franchiseSite.ts';

/**
 * franchise_rejectInquiry
 * 가맹 신청 반려 (HQ 권한 필요). 학원·계정은 만들지 않고 사유만 남긴다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;

    const body = await getJsonBody(req);
    const inquiry_id = String(body.inquiry_id || '').trim();
    const reason = String(body.reason || '').trim();
    if (!inquiry_id) return jsonResponse(fail('FRANCHISE-040', '신청 건을 선택해 주세요.'));

    let inquiry: any = null;
    try {
      inquiry = await svc.entities.FranchiseInquiry.get(inquiry_id);
    } catch (e) {
      inquiry = null;
    }
    if (!inquiry) return jsonResponse(fail('FRANCHISE-040', '신청 건을 찾을 수 없습니다.'));
    if (inquiry.status === 'APPROVED') {
      return jsonResponse(fail('FRANCHISE-041', '이미 승인된 신청은 반려할 수 없습니다.'));
    }

    const updated = await svc.entities.FranchiseInquiry.update(inquiry.id, {
      status: 'REJECTED',
      rejection_reason: reason,
      rejected_at: new Date().toISOString(),
      rejected_by: user?.email || '',
    });

    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.FRANCHISE_REJECTED,
      targetType: AUDIT_TARGET_TYPES.FRANCHISE_INQUIRY,
      targetId: inquiry.id,
      targetLabel: inquiry.academy_name,
      before: { status: inquiry.status },
      after: { status: 'REJECTED' },
      metadata: { has_reason: !!reason },
    });

    return jsonResponse({ success: true, data: { inquiry: updated } });
  } catch (error: any) {
    return jsonResponse(fail('FRANCHISE-042', error?.message || '반려 처리 중 오류가 발생했습니다.'), {
      status: 500,
    });
  }
}
