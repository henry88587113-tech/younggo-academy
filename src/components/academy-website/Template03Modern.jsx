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
 * Template03Modern
 * TEMPLATE-03 / MODERN — 깔끔, 세련, 미니멀. 초중등 영어학원.
 * 넓은 여백, 큰 Typography, primary color를 accent 중심으로 사용.
 */
export default function Template03Modern({ academy, config, enabled_games, is_preview }) {
  const b = useAcademyBrand({ academy, config });
  if (!b) return null;
  const { cssVars, primaryBg, primaryText, secondaryBg, logo, academyName, initial } = b;

  return (
    <div style={cssVars} className="min-h-screen bg-white">
      <PreviewBanner is_preview={is_preview} />

      {/* HEADER — 미니멀 */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between">
          <Link to={`/a/${academy.academy_code}`} className="flex items-center gap-3 min-w-0">
            <AcademyLogo logo={logo} academyName={academyName} initial={initial} primaryBg={primaryBg} size="md" />
            <span className="font-medium text-slate-900 text-base truncate tracking-tight">{academyName}</span>
          </Link>
          <AcademyLoginCta config={config} primaryBg={primaryBg} variant="outline" />
        </div>
      </header>

      {/* HERO — 큰 Typography, 넓은 여백, accent line */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 py-24 sm:py-32">
          <div className="max-w-3xl">
            <div className="w-12 h-1 mb-8" style={primaryBg} />
            <h1 className="text-4xl sm:text-6xl font-bold text-slate-900 leading-tight tracking-tight mb-6">
              {config.site_title || academyName}
            </h1>
            {config.site_subtitle && (
              <p className="text-xl sm:text-2xl text-slate-500 mb-12 font-light leading-relaxed">
                {config.site_subtitle}
              </p>
            )}
            <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="dark" />
            <AcademyHeroImage imageUrl={config.hero_image_url} variant="modern" />
          </div>
        </div>
      </section>

      {/* ABOUT — 좌측 정렬, 큰 여백 */}
      <AcademyAboutSection config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="left" />
      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="minimal" />

      {/* PLAYON LEARNING — 미니멀 리스트 */}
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
        primaryBg={primaryBg} primaryText={primaryText} variant="light"
      />
    </div>
  );
}