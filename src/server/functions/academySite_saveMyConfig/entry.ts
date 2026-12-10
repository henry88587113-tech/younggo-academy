import { createClientFromRequest, jsonResponse } from '../../rt.js';
import {
  resolveSiteAdminContext,
  getOrCreateConfig,
  validateForPublish,
  validateSiteUrls,
  sanitizePrograms,
} from '../../shared/academySiteAuth.ts';

/**
 * academySite_saveMyConfig
 * 현재 로그인한 학원 관리자의 AcademySiteConfig를 저장한다.
 * academy_id는 membership에서 결정하며 body의 academy_id를 신뢰하지 않는다.
 * published=true로 변경 시 필수 필드 validation을 수행한다.
 * 외부 URL 필드는 http/https만 허용한다.
 */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const ctx = await resolveSiteAdminContext(base44);
    if (ctx.error) {
      return jsonResponse({
        success: false,
        error_code: ctx.error.error_code,
        error_message: ctx.error.error_message,
      });
    }

    let body = {};
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }

    // body.academy_id가 membership과 다르면 명시적 차단
    if (body.academy_id && body.academy_id !== ctx.academy_id) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-002',
        error_message: '다른 학원 데이터에 대한 접근이 거부되었습니다. (CROSS-ACADEMY)',
      });
    }

    const existing = await getOrCreateConfig(ctx.svc, ctx.academy_id);

    // URL validation (새 필드 포함)
    const merged = { ...existing, ...body };
    const urlErrors = validateSiteUrls(merged);
    if (urlErrors.length > 0) {
      return jsonResponse({
        success: false,
        error_code: 'SITE-005',
        error_message: urlErrors.join(' '),
      });
    }

    // published=true로 변경하려면 validation 선행
    const willPublish = body.published === true;
    if (willPublish) {
      const missing = validateForPublish(merged);
      if (missing.length > 0) {
        return jsonResponse({
          success: false,
          error_code: 'SITE-003',
          error_message: '공개하려면 필수 정보가 필요합니다: ' + missing.join(', '),
        });
      }
    }

    const ALLOWED = [
      'template_id', 'site_title', 'site_subtitle',
      'logo_url', 'footer_logo_url',
      'primary_color', 'secondary_color',
      'intro_title', 'intro_text',
      'phone', 'address',
      'business_name', 'representative_name', 'business_registration_number',
      'business_info_visible',
      'show_games', 'show_ranking', 'show_student_login', 'show_contact',
      'published',
      // 운영 콘텐츠 필드
      'consultation_text', 'consultation_phone',
      'kakao_url', 'naver_map_url',
      'business_hours_text',
      'instagram_url', 'blog_url', 'youtube_url',
      'hero_image_url',
      'programs',
    ];

    const update = {};
    for (const k of ALLOWED) {
      if (body[k] !== undefined) update[k] = body[k];
    }

    // programs 정규화
    if (update.programs !== undefined) {
      update.programs = sanitizePrograms(update.programs);
    }

    const updated = await ctx.svc.entities.AcademySiteConfig.update(existing.id, update);

    return jsonResponse({ success: true, data: { config: updated } });
  } catch (error) {
    return jsonResponse(
      { success: false, error_code: 'SITE-004', error_message: error.message },
      { status: 500 }
    );
  }
}