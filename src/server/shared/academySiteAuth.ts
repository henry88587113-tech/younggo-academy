/**
 * academySiteAuth (shared)
 * AcademySiteConfig 백엔드 함수 공용 헬퍼.
 * - admin: resolveAcademyContext 로 academy_id 도출 (body 무시)
 * - public: academy_code 로 Academy 조회
 * - URL validation for external link fields
 */
import { resolveAcademyContext } from './academyAuth.ts';

export async function resolveSiteAdminContext(base44) {
  const result = await resolveAcademyContext(base44);
  if (result.error_code) {
    return { error: result };
  }
  const academy_id = result.membership.academy_id;
  const svc = base44.asServiceRole;
  return { academy_id, svc, academy: result.academy, user: result.user };
}

export async function findAcademyByCode(svc, academy_code) {
  const academies = await svc.entities.Academy.filter({ academy_code });
  if (!academies || academies.length === 0) return null;
  return academies[0];
}

export async function getOrCreateConfig(svc, academy_id) {
  const existing = await svc.entities.AcademySiteConfig.filter({ academy_id });
  if (existing && existing.length > 0) return existing[0];
  const created = await svc.entities.AcademySiteConfig.create({
    academy_id,
    template_id: 'TEMPLATE-01',
  });
  return created;
}

export function validateForPublish(config) {
  const errors = [];
  if (!config.site_title || !config.site_title.trim()) {
    errors.push('사이트 제목');
  }
  if (!config.intro_title || !config.intro_title.trim()) {
    errors.push('소개 제목');
  }
  if (!config.intro_text || !config.intro_text.trim()) {
    errors.push('소개 문구');
  }
  if (!config.phone || !config.phone.trim()) {
    errors.push('전화번호');
  }
  if (!config.address || !config.address.trim()) {
    errors.push('주소');
  }
  return errors;
}

/**
 * URL validation for external link fields.
 * 허용: http://, https://
 * 거부: javascript:, data:, file:, 기타
 */
const URL_FIELD_LABELS: Record<string, string> = {
  kakao_url: '카카오 상담 링크',
  naver_map_url: '네이버 지도 링크',
  instagram_url: '인스타그램',
  blog_url: '블로그',
  youtube_url: '유튜브',
};

export function isValidHttpUrl(url: string): boolean {
  if (!url || !url.trim()) return true;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateSiteUrls(config: Record<string, any>): string[] {
  const errors: string[] = [];
  for (const [key, label] of Object.entries(URL_FIELD_LABELS)) {
    if (config[key] && !isValidHttpUrl(config[key])) {
      errors.push(`${label}은(는) http:// 또는 https:// 로 시작하는 올바른 URL이어야 합니다.`);
    }
  }
  return errors;
}

/**
 * programs 배열 정규화: 최대 6개, title/description/badge만 허용.
 */
export function sanitizePrograms(programs: any): any[] {
  if (!Array.isArray(programs)) return [];
  return programs
    .slice(0, 6)
    .map((p) => ({
      title: typeof p?.title === 'string' ? p.title : '',
      description: typeof p?.description === 'string' ? p.description : '',
      badge: typeof p?.badge === 'string' ? p.badge : '',
    }))
    .filter((p) => p.title.trim());
}