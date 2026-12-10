import React from 'react';

/**
 * AcademyLogo
 * TEMPLATE-01~06 공통 로고 렌더링.
 * logo_url → Academy.logo_url → 학원명 initial fallback.
 * size: 'sm' | 'md' | 'lg'
 */
export default function AcademyLogo({ logo, academyName, initial, primaryBg, size = 'md' }) {
  const sizes = {
    sm: 'h-8 w-8 rounded-lg text-sm',
    md: 'h-9 w-9 rounded-lg text-sm',
    lg: 'h-12 w-12 rounded-xl text-lg',
  };
  const cls = sizes[size] || sizes.md;

  if (logo) {
    return (
      <img
        src={logo}
        alt={academyName}
        className={`${cls} object-cover border border-slate-200 shrink-0`}
      />
    );
  }
  return (
    <div className={`${cls} flex items-center justify-center shrink-0`} style={primaryBg}>
      <span className="text-white font-bold">{initial}</span>
    </div>
  );
}