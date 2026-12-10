import React from 'react';
import AcademyLogo from './AcademyLogo';
import AcademySocialLinks from './AcademySocialLinks';

/**
 * AcademyFooter
 * TEMPLATE-01~06 공통 Footer.
 * business_info_visible=true일 때만 사업자정보 표시.
 * SNS 링크(instagram/blog/youtube)가 있을 때만 표시.
 * Powered by PLAYON은 항상 유지.
 *
 * variant: 'dark' (slate-900 bg) | 'light' (slate-50 bg) | 'tinted' (secondary bg)
 */
export default function AcademyFooter({
  config, academyName, footerLogo, initial, primaryBg, primaryText,
  variant = 'dark',
}) {
  const variantCls = {
    dark: 'bg-slate-900 text-slate-300',
    light: 'bg-slate-50 text-slate-600 border-t border-slate-200',
    tinted: 'text-slate-700',
  };

  const subTextCls = {
    dark: 'text-slate-400',
    light: 'text-slate-400',
    tinted: 'text-slate-500',
  };

  const borderCls = {
    dark: 'border-slate-800',
    light: 'border-slate-200',
    tinted: 'border-black/10',
  };

  const poweredCls = {
    dark: 'text-slate-500',
    light: 'text-slate-400',
    tinted: 'text-slate-500',
  };

  const socialVariant = variant === 'dark' ? 'dark' : 'light';

  return (
    <footer className={variantCls[variant]} style={variant === 'tinted' ? { backgroundColor: 'var(--academy-secondary)' } : undefined}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row gap-8 mb-8">
          <div className="flex items-center gap-3">
            <AcademyLogo logo={footerLogo} academyName={academyName} initial={initial} primaryBg={primaryBg} size="md" />
            <div>
              <p className={`font-bold text-sm ${variant === 'dark' ? 'text-white' : 'text-slate-900'}`}>{academyName}</p>
              {config.site_subtitle && (
                <p className={`text-xs ${subTextCls[variant]}`}>{config.site_subtitle}</p>
              )}
            </div>
          </div>
          <div className="sm:ml-auto flex items-center">
            <AcademySocialLinks config={config} variant={socialVariant} />
          </div>
        </div>

        {config.business_info_visible && (
          <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs ${subTextCls[variant]} mb-8 pt-6 border-t ${borderCls[variant]}`}>
            {config.business_name && <p>사업자명: {config.business_name}</p>}
            {config.representative_name && <p>대표자: {config.representative_name}</p>}
            {config.business_registration_number && <p>사업자등록번호: {config.business_registration_number}</p>}
            {config.address && <p>주소: {config.address}</p>}
            {config.phone && <p>전화: {config.phone}</p>}
          </div>
        )}

        <div className={`pt-6 border-t ${borderCls[variant]} text-center`}>
          <p className={`text-xs ${poweredCls[variant]}`}>
            Powered by <span className="font-semibold">PLAYON</span>
          </p>
        </div>
      </div>
    </footer>
  );
}