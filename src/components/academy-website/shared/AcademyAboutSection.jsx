import React from 'react';
import { GraduationCap } from 'lucide-react';
import SectionBadge from './SectionBadge';

/**
 * AcademyAboutSection
 * TEMPLATE-01~06 공통 ABOUT 섹션.
 * variant: 'center' (가운데 정렬) | 'left' (좌측 정렬)
 */
export default function AcademyAboutSection({ config, primaryText, secondaryBg, variant = 'center' }) {
  const alignCls = variant === 'left' ? 'text-left' : 'text-center';
  const maxW = variant === 'left' ? 'max-w-3xl' : 'max-w-3xl mx-auto';

  return (
    <section className="py-16 sm:py-20 bg-white">
      <div className={`max-w-5xl mx-auto px-4 sm:px-6 ${alignCls}`}>
        <div className={variant === 'left' ? '' : 'flex justify-center'}>
          <SectionBadge icon={GraduationCap} label="ABOUT" primaryText={primaryText} secondaryBg={secondaryBg} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
          {config.intro_title || '학원 소개'}
        </h2>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed whitespace-pre-line">
          {config.intro_text || ''}
        </p>
      </div>
    </section>
  );
}