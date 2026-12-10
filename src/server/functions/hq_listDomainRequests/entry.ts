import { createClientFromRequest, jsonResponse } from '../../rt.js';
import { resolveHQ } from '../../shared/academyQuestions.ts';
import { CNAME_TARGET, fail } from '../../shared/franchiseSite.ts';

/**
 * hq_listDomainRequests
 * 원장님이 접수한 개인 도메인 연결 요청 목록 (HQ 권한 필요).
 * 실제 연결(도메인 소유 확인 → GitHub Pages Custom domain 등록 → 인증서 발급)은 본사가 진행한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveHQ(base44);
    if (ctx.error) return jsonResponse(ctx.error);
    const { svc } = ctx;

    const configs = await svc.entities.AcademySiteConfig.list('-created_date', 1000);
    const academies = await svc.entities.Academy.list('created_date', 500);
    const byId = new Map((academies || []).map((a) => [a.id, a]));

    const requests = (configs || [])
      .filter((c) => String(c.custom_domain || '').trim())
      .map((c) => {
        const academy = byId.get(c.academy_id);
        return {
          config_id: c.id,
          academy_id: c.academy_id,
          academy_name: academy?.academy_name || '(삭제된 학원)',
          academy_code: academy?.academy_code || '',
          domain: c.custom_domain,
          status: c.custom_domain_status || 'REQUESTED',
          requested_at: c.custom_domain_requested_at || c.updated_date || c.created_date,
        };
      });

    return jsonResponse({
      success: true,
      data: {
        requests,
        counts: {
          REQUESTED: requests.filter((r) => r.status === 'REQUESTED').length,
          CONNECTED: requests.filter((r) => r.status === 'CONNECTED').length,
        },
        cname_target: CNAME_TARGET,
      },
    });
  } catch (error: any) {
    return jsonResponse(fail('SITE-060', error?.message || '도메인 요청을 불러오지 못했습니다.'), {
      status: 500,
    });
  }
}
