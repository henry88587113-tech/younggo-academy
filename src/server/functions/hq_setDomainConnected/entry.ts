import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';
import { CNAME_TARGET, fail } from '../../shared/franchiseSite.ts';

/**
 * hq_setDomainConnected
 * 본사가 개인 도메인 요청을 '연결 완료'로 표시하거나 접수를 취소한다. (HQ 권한 필요)
 * status: CONNECTED | REQUESTED | NONE(접수 취소)
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc, user, role } = ctx;

    const body = await getJsonBody(req);
    const config_id = String(body.config_id || '').trim();
    const status = String(body.status || '').toUpperCase();
    if (!config_id) return jsonResponse(fail('SITE-061', '설정을 선택해 주세요.'));
    if (!['CONNECTED', 'REQUESTED', 'NONE'].includes(status)) {
      return jsonResponse(fail('SITE-062', '처리 상태가 올바르지 않습니다.'));
    }

    let config: any = null;
    try {
      config = await svc.entities.AcademySiteConfig.get(config_id);
    } catch (e) {
      config = null;
    }
    if (!config) return jsonResponse(fail('SITE-061', '도메인 설정을 찾을 수 없습니다.'));

    const patch: any = { custom_domain_status: status };
    if (status === 'NONE') {
      patch.custom_domain = '';
      patch.custom_domain_requested_at = null;
    }
    if (status === 'CONNECTED') {
      patch.custom_domain_connected_at = new Date().toISOString();
    }

    const updated = await svc.entities.AcademySiteConfig.update(config.id, patch);

    await writeAuditLog(svc, {
      actor: { id: user.id, email: user.email, role },
      action: AUDIT_ACTIONS.SITE_DOMAIN_STATUS_CHANGED,
      targetType: AUDIT_TARGET_TYPES.ACADEMY_SITE,
      targetId: config.id,
      targetLabel: config.custom_domain || '',
      academyId: config.academy_id,
      before: { status: config.custom_domain_status || 'NONE' },
      after: { status },
      metadata: { cname_target: CNAME_TARGET },
    });

    return jsonResponse({ success: true, data: { config: updated, status } });
  } catch (error: any) {
    return jsonResponse(fail('SITE-063', error?.message || '도메인 상태 변경에 실패했습니다.'), {
      status: 500,
    });
  }
}
