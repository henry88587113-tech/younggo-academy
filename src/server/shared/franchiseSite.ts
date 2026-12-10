/**
 * franchiseSite (shared)
 * 가맹점 신청 → 본사 승인 → 학원 사이트 자동 생성 + 주소(슬러그)·개인 도메인 설정에서
 * 함께 쓰는 검증/생성 헬퍼.
 *
 * - 학원 코드(슬러그)는 공개 주소 #/a/{code} 에 그대로 쓰이므로
 *   소문자·숫자·하이픈만 허용하고 예약어를 막는다.
 * - 개인 도메인은 "입력 + 본사 접수"까지만 자동화한다. 실제 DNS/CNAME 연결과
 *   GitHub Pages 인증서 발급은 본사가 도메인 소유를 확인한 뒤 진행한다.
 */

export const ACADEMY_CODE_MIN = 3;
export const ACADEMY_CODE_MAX = 24;

/** 공개 주소·라우터 경로와 겹치거나 오해를 부르는 코드는 쓸 수 없다. */
export const RESERVED_ACADEMY_CODES = [
  'a', 'academy', 'academies', 'admin', 'api', 'app', 'contact', 'demo',
  'features', 'franchise', 'hq', 'login', 'logout', 'mfa', 'new', 'playon',
  'register', 'reset', 'site', 'sitemap', 'student', 'students', 'teacher',
  'teachers', 'www', 'younggo',
];

export const DEFAULT_TEMPLATE_ID = 'TEMPLATE-01';
export const DEFAULT_PRIMARY_COLOR = '#1E4E8C';
export const DEFAULT_SECONDARY_COLOR = '#EEF3FB';

/** 개인 도메인을 GitHub Pages 로 연결할 때 안내하는 CNAME 값 */
export const CNAME_TARGET = 'henry88587113-tech.github.io';

export function fail(error_code: string, error_message: string) {
  return { success: false, error_code, error_message };
}

/** 입력 코드를 공개 주소에 쓸 수 있는 형태로 정리한다. (영문 소문자·숫자·하이픈) */
export function normalizeAcademyCode(input: any) {
  const raw = String(input == null ? '' : input).trim().toLowerCase();
  if (!raw) return '';
  return raw
    .normalize('NFKD')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, ACADEMY_CODE_MAX);
}

/** 정리된 코드가 규칙에 맞는지 검사한다. */
export function validateAcademyCode(code: string) {
  if (!code) return '학원 주소(코드)를 입력해 주세요.';
  if (code.length < ACADEMY_CODE_MIN) {
    return `학원 주소는 ${ACADEMY_CODE_MIN}자 이상이어야 합니다.`;
  }
  if (code.length > ACADEMY_CODE_MAX) {
    return `학원 주소는 ${ACADEMY_CODE_MAX}자 이하여야 합니다.`;
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(code)) {
    return '영문 소문자·숫자·하이픈(-)만 쓸 수 있고, 하이픈으로 시작하거나 끝날 수 없습니다.';
  }
  if (RESERVED_ACADEMY_CODES.includes(code)) {
    return `'${code}'는 플레이온 주소로 이미 쓰이고 있어 사용할 수 없습니다.`;
  }
  return '';
}

/** 같은 코드를 쓰는 학원이 있는지 확인한다. (대소문자 무시, 자기 자신 제외) */
export async function findAcademyByCode(svc: any, code: string, excludeAcademyId?: string | null) {
  const rows = await svc.entities.Academy.filter({ academy_code: code });
  const list = (rows || []).filter((a: any) => a.id !== excludeAcademyId);
  if (list.length > 0) return list[0];
  // 코드 형식이 예전에 대문자로 저장된 학원도 있으므로 한 번 더 넓게 확인한다.
  const all = await svc.entities.Academy.list('created_date', 1000);
  const lower = code.toLowerCase();
  return (
    (all || []).find(
      (a: any) => a.id !== excludeAcademyId && String(a.academy_code || '').toLowerCase() === lower
    ) || null
  );
}

/** 이메일 앞부분에서 쓸 만한 주소 후보를 만든다. (예: dohyun.kim@x.kr → dohyun-kim) */
export function codeFromEmail(email: string) {
  const local = String(email || '').split('@')[0] || '';
  const base = normalizeAcademyCode(local.replace(/[._+]+/g, '-'));
  return base && base.length >= ACADEMY_CODE_MIN ? base : '';
}

/** 후보가 비었거나 이미 쓰이면 -2, -3 … 을 붙여 빈 코드를 찾는다. */
export async function pickAvailableCode(svc: any, candidates: string[]) {
  for (const candidate of candidates) {
    const code = normalizeAcademyCode(candidate);
    if (!code) continue;
    if (validateAcademyCode(code)) continue;
    const taken = await findAcademyByCode(svc, code, null);
    if (!taken) return code;
  }
  for (let i = 2; i < 60; i += 1) {
    const base = normalizeAcademyCode(candidates[0] || '');
    const code = `${base || 'playon-academy'}-${i}`.slice(0, ACADEMY_CODE_MAX).replace(/-+$/g, '');
    if (validateAcademyCode(code)) continue;
    const taken = await findAcademyByCode(svc, code, null);
    if (!taken) return code;
  }
  return '';
}

/**
 * 새 학원의 공개 홈페이지 기본 설정.
 * 신청서에 적힌 정보만으로 "공개 상태"가 성립하도록(제목·소개·전화·주소) 채운다.
 */
export function buildDefaultSiteConfig(inquiry: any, opts: any = {}) {
  const academyName = String(inquiry.academy_name || '').trim();
  const ownerName = String(inquiry.owner_name || '').trim();
  const phone = String(inquiry.phone || '').trim();
  const address = String(inquiry.address || '').trim();
  const templateId = opts.template_id || DEFAULT_TEMPLATE_ID;

  return {
    academy_id: opts.academy_id,
    template_id: templateId,
    site_title: academyName,
    site_subtitle: '게임으로 배우는 우리 학원 영어',
    logo_url: '',
    footer_logo_url: '',
    primary_color: opts.primary_color || DEFAULT_PRIMARY_COLOR,
    secondary_color: opts.secondary_color || DEFAULT_SECONDARY_COLOR,
    intro_title: `${academyName}를 소개합니다`,
    intro_text: `${academyName}는 초등 기초부터 내신·수능까지 학생 수준에 맞춰 지도하는 영어 학원입니다. 매일의 학습 기록을 학부모님과 공유합니다. 본사 승인 직후 자동으로 만들어진 소개 문구이니, 원장님 콘솔의 [홈페이지 관리]에서 우리 학원 이야기로 자유롭게 바꿔 주세요.`,
    phone,
    address,
    business_name: academyName,
    representative_name: ownerName,
    business_registration_number: '',
    business_info_visible: false,
    show_games: true,
    show_ranking: true,
    show_student_login: true,
    show_contact: true,
    published: true,
    consultation_text: '상담 문의를 남겨 주시면 빠르게 연락드립니다.',
    consultation_phone: phone,
    kakao_url: '',
    naver_map_url: '',
    business_hours_text: '',
    instagram_url: '',
    blog_url: '',
    youtube_url: '',
    hero_image_url: '',
    programs: [],
    custom_domain: '',
    custom_domain_status: 'NONE',
    custom_domain_requested_at: null,
  };
}

/** 개인 도메인 입력값 정리 — 프로토콜/경로/공백을 지우고 소문자 호스트만 남긴다. */
export function normalizeDomain(input: any) {
  let raw = String(input == null ? '' : input).trim().toLowerCase();
  if (!raw) return '';
  raw = raw.replace(/^https?:\/\//, '');
  raw = raw.split('/')[0].split('?')[0].split('#')[0];
  raw = raw.replace(/:\d+$/, '').replace(/\.$/, '');
  return raw;
}

export function validateDomain(domain: string) {
  if (!domain) return '도메인을 입력해 주세요.';
  if (domain.length > 253) return '도메인이 너무 깁니다.';
  if (!/^[a-z0-9.-]+$/.test(domain)) {
    return '도메인은 영문 소문자·숫자·하이픈·점(.)만 쓸 수 있습니다.';
  }
  if (!domain.includes('.')) return '예) ace-english.kr 처럼 . 뒤에 최상위 도메인까지 입력해 주세요.';
  const labels = domain.split('.');
  if (labels.some((l) => !l || l.length > 63 || l.startsWith('-') || l.endsWith('-'))) {
    return '도메인 형식이 올바르지 않습니다.';
  }
  const tld = labels[labels.length - 1];
  if (tld.length < 2 || /^[0-9]+$/.test(tld)) return '최상위 도메인(.kr, .com 등)을 확인해 주세요.';
  if (domain === CNAME_TARGET || domain.endsWith('.github.io')) {
    return 'github.io 주소는 개인 도메인으로 등록할 수 없습니다. 구매하신 도메인을 입력해 주세요.';
  }
  if (labels.length < 2) return '도메인 형식이 올바르지 않습니다.';
  return '';
}

/** 접수번호 — 목록에서 눈으로 구분할 수 있는 짧은 문자열. */
export function buildReceiptNo(createdDate: string, id: string) {
  const d = new Date(createdDate || Date.now());
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `FQ-${ymd}-${String(id || '').slice(-4).toUpperCase()}`;
}
