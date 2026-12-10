import React from 'react';
import { Link } from 'react-router-dom';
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
} from './shared';

/**
 * Template01Classic
 * TEMPLATE-01 / CLASSIC — 깔끔하고 신뢰감 있는 영어학원 템플릿.
 */
export default function Template01Classic({ academy, config, enabled_games, is_preview }) {
  const b = useAcademyBrand({ academy, config });
  if (!b) return null;
  const { cssVars, primaryBg, primaryText, secondaryBg, logo, academyName, initial } = b;

  return (
    <div style={cssVars} className="min-h-screen bg-white">
      <PreviewBanner is_preview={is_preview} />

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to={`/a/${academy.academy_code}`} className="flex items-center gap-2.5 min-w-0">
            <AcademyLogo logo={logo} academyName={academyName} initial={initial} primaryBg={primaryBg} size="md" />
            <span className="font-bold text-slate-900 text-sm truncate">{academyName}</span>
          </Link>
          <AcademyLoginCta config={config} primaryBg={primaryBg} variant="solid" />
        </div>
      </header>

      {/* HERO */}
      <section
        className="relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, var(--academy-primary) 0%, var(--academy-primary) 60%, color-mix(in srgb, var(--academy-primary) 80%, black) 100%)`,
        }}
      >
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }} />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight mb-4">
            {config.site_title || academyName}
          </h1>
          {config.site_subtitle && (
            <p className="text-lg sm:text-xl text-white/80 mb-8 max-w-2xl mx-auto">{config.site_subtitle}</p>
          )}
          <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="light" />
          <AcademyHeroImage imageUrl={config.hero_image_url} variant="classic" />
        </div>
      </section>

      <AcademyAboutSection config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="center" />
      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="cards" />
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