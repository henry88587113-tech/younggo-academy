/**
 * useAcademyBrand
 * TEMPLATE-01~06 공통 brand helper.
 * config/academy에서 primary/secondary/logo/footerLogo/academyName + CSS vars를 도출한다.
 * 각 템플릿은 이 값을 받아 표현만 다르게 한다.
 */
export function useAcademyBrand({ academy, config }) {
  if (!config || !academy) return null;

  const primary = config.primary_color || '#2563EB';
  const secondary = config.secondary_color || '#FFFFFF';
  const logo = config.logo_url || academy.logo_url;
  const footerLogo = config.footer_logo_url || config.logo_url || academy.logo_url;
  const academyName = academy.academy_name || config.site_title || '';
  const initial = academyName.charAt(0) || '?';

  const cssVars = {
    '--academy-primary': primary,
    '--academy-secondary': secondary,
  };

  const primaryBg = { backgroundColor: 'var(--academy-primary)' };
  const primaryText = { color: 'var(--academy-primary)' };
  const primaryBorder = { borderColor: 'var(--academy-primary)' };
  const secondaryBg = { backgroundColor: 'var(--academy-secondary)' };

  return {
    primary, secondary, logo, footerLogo, academyName, initial,
    cssVars, primaryBg, primaryText, primaryBorder, secondaryBg,
  };
}