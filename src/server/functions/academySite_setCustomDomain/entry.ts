import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveSiteAdminContext, getOrCreateConfig } from '../../shared/academySiteAuth.ts';
import { getJsonBody } from '../../shared/academyPeople.ts';
import { writeAuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES } from '../../shared/auditLog.ts';
import {
  normalizeDomain,
  validateDomain,
  CNAME_TARGET,
  fail,
} from '../../shared/franchiseSite.ts';

/**
 * academySite_setCustomDomain
 * 원장님이 개인 도메인(예: ace-english.kr)을 입력하면 '본사 접수' 상태로 저장한다.
 *
 * 자동으로 도메인이 붙지는 않는다. 실제 연결은
 *   1) 원장님이 도메인 구매 + DNS(CNAME) 설정
 *   2) 본사가 소유 확인 후 GitHub Pages Custom domain 등록·인증서 발급
 * 순서가 필요하므로, 이 함수는 접수·상태 기록까지만 담당한다.
 *
 * domain 이 빈 문자열이면 접수를 취소한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveSiteAdminContext(base44);
    if (ctx.error) {
      return jsonResponse(fail(ctx.error.error_code, ctx.error.error_message));
    }
    const { svc, academy_id, academy, user } = ctx;

    const body = await getJsonBody(req);
    const raw = String(body.domain == null ? '' : body.domain).trim();
    const config = await getOrCreateConfig(svc, academy_id);

    if (!raw) {
      const cleared = await svc.entities.AcademySiteConfig.update(config.id, {
        custom_domain: '',
        custom_domain_status: 'NONE',
        custom_domain_requested_at: null,
      });
      return jsonResponse({
        success: true,
        data: { config: cleared, domain: '', status: 'NONE', cname_target: CNAME_TARGET },
      });
    }

    const domain = normalizeDomain(raw);
    const domainError = validateDomain(domain);
    if (domainError) return jsonResponse(fail('SITE-050', domainError));

    const alreadyConnected =
      config.custom_domain_status === 'CONNECTED' &&
      String(config.custom_domain || '').toLowerCase() === domain;

    const updated = await svc.entities.AcademySiteConfig.update(config.id, {
      custom_domain: domain,
      custom_domain_status: alreadyConnected ? 'CONNECTED' : 'REQUESTED',
      custom_domain_requested_at: alreadyConnected
        ? config.custom_domain_requested_at || new Date().toISOString()
        : new Date().toISOString(),
    });

    if (!alreadyConnected) {
      await writeAuditLog(svc, {
        actor: { id: user.id, email: user.email, role: 'ACADEMY_OWNER' },
        action: AUDIT_ACTIONS.SITE_DOMAIN_REQUESTED,
        targetType: AUDIT_TARGET_TYPES.ACADEMY_SITE,
        targetId: config.id,
        targetLabel: `${academy?.academy_name || ''} · ${domain}`,
        academyId: academy_id,
        before: { custom_domain: config.custom_domain || '', status: config.custom_domain_status || 'NONE' },
        after: { custom_domain: domain, status: 'REQUESTED' },
        metadata: { cname_target: CNAME_TARGET },
      });
    }

    return jsonResponse({
      success: true,
      data: {
        config: updated,
        domain,
        status: updated.custom_domain_status,
        cname_target: CNAME_TARGET,
      },
    });
  } catch (error: any) {
    return jsonResponse(fail('SITE-051', error?.message || '도메인 접수에 실패했습니다.'), {
      status: 500,
    });
  }
}
