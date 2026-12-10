import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import {
  useAcademyBrand,
  AcademyLogo,
  AcademyFooter,
  AcademyGameSection,
  AcademyGrowthSection,
  AcademyContactSection,
  AcademyRankingSection,
  AcademyAboutSection,
  AcademyLoginCta,
  AcademyHeroCta,
  AcademyProgramsSection,
  AcademyHeroImage,
  PreviewBanner,
  SectionBadge,
} from './shared';

/**
 * Template04Premium
 * TEMPLATE-04 / PREMIUM — 고급, 절제, 프리미엄 어학원.
 * 차분한 레이아웃, 큰 여백, 고급스러운 제목 배치. 과도한 gradient/animation 금지.
 */
export default function Template04Premium({ academy, config, enabled_games, is_preview }) {
  const b = useAcademyBrand({ academy, config });
  if (!b) return null;
  const { cssVars, primaryBg, primaryText, secondaryBg, logo, academyName, initial } = b;

  return (
    <div style={cssVars} className="min-h-screen bg-white">
      <PreviewBanner is_preview={is_preview} />

      {/* HEADER — 고급스러운 얇은 border */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between">
          <Link to={`/a/${academy.academy_code}`} className="flex items-center gap-3 min-w-0">
            <AcademyLogo logo={logo} academyName={academyName} initial={initial} primaryBg={primaryBg} size="md" />
            <span className="font-semibold text-slate-900 text-base truncate tracking-wide">{academyName}</span>
          </Link>
          <AcademyLoginCta config={config} primaryBg={primaryBg} variant="outline" />
        </div>
      </header>

      {/* HERO — 절제된 고급 배치, accent line */}
      <section className="bg-white">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 py-24 sm:py-32 text-center">
          <div className="w-16 h-px mx-auto mb-10" style={primaryBg} />
          <h1 className="text-4xl sm:text-5xl font-semibold text-slate-900 leading-tight mb-6 tracking-tight">
            {config.site_title || academyName}
          </h1>
          {config.site_subtitle && (
            <p className="text-lg sm:text-xl text-slate-500 mb-12 max-w-2xl mx-auto font-light leading-relaxed">
              {config.site_subtitle}
            </p>
          )}
          <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="dark" />
          <AcademyHeroImage imageUrl={config.hero_image_url} variant="premium" />
        </div>
      </section>

      {/* ABOUT — 고급스러운 중앙 배치 */}
      <section className="py-24 sm:py-32" style={{ backgroundColor: 'var(--academy-secondary)' }}>
        <div className="max-w-3xl mx-auto px-6 sm:px-8 text-center">
          <div className="w-12 h-px mx-auto mb-8" style={primaryBg} />
          <p className="text-xs font-semibold uppercase tracking-widest mb-4" style={primaryText}>ABOUT</p>
          <h2 className="text-3xl sm:text-4xl font-semibold text-slate-900 mb-8 tracking-tight">
            {config.intro_title || '학원 소개'}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-loose whitespace-pre-line">
            {config.intro_text || ''}
          </p>
        </div>
      </section>

      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="premium" />

      {/* PLAYON LEARNING — 절제된 카드 */}
      <AcademyGameSection config={config} enabled_games={enabled_games} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="cards" />

      <AcademyRankingSection academy={academy} config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="light" />

      <AcademyContactSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} />

      <AcademyGrowthSection
        academy={academy}
        primaryBg={primaryBg}
        primaryText={primaryText}
        secondaryBg={secondaryBg}
      />

      <AcademyFooter
        config={config} academyName={academyName} footerLogo={b.footerLogo} initial={initial}
        primaryBg={primaryBg} primaryText={primaryText} variant="dark"
      />
    </div>
  );
}