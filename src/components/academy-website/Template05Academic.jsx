import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Award, Phone, MapPin, ArrowRight, LogIn } from 'lucide-react';
import {
  useAcademyBrand,
  AcademyLogo,
  AcademyFooter,
  AcademyGameSection,
  AcademyGrowthSection,
  AcademyContactSection,
  AcademyRankingSection,
  AcademyLoginCta,
  AcademyHeroCta,
  AcademyProgramsSection,
  AcademyHeroImage,
  PreviewBanner,
  SectionBadge,
} from './shared';

/**
 * Template05Academic
 * TEMPLATE-05 / ACADEMIC — 전문적, 교육 중심. 중고등/내신/입시 영어.
 * 정보 전달력 우선, 장식 최소, readability 중심.
 * 구성 우선순위: 소개 → 교육 프로그램 → PLAYON 학습 → 랭킹 → 상담
 */
export default function Template05Academic({ academy, config, enabled_games, is_preview }) {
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

      {/* HERO — 정보 전달 중심, 상단 accent bar */}
      <section className="bg-white border-b-4" style={{ borderColor: 'var(--academy-primary)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-3xl">
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 leading-tight mb-4">
              {config.site_title || academyName}
            </h1>
            {config.site_subtitle && (
              <p className="text-lg sm:text-xl text-slate-600 mb-8 leading-relaxed">
                {config.site_subtitle}
              </p>
            )}
            <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="dark" />
            <AcademyHeroImage imageUrl={config.hero_image_url} variant="academic" />
          </div>
        </div>
      </section>

      {/* 1. 학원 소개 */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-8" style={primaryBg} />
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {config.intro_title || '학원 소개'}
            </h2>
          </div>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed whitespace-pre-line pl-4">
            {config.intro_text || ''}
          </p>
        </div>
      </section>

      {/* 2. 교육 프로그램 */}
      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="academic" />

      {/* 3. PLAYON 학습 */}
      <AcademyGameSection config={config} enabled_games={enabled_games} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="cards" />

      {/* 4. 학습 관리/랭킹 */}
      <AcademyRankingSection academy={academy} config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="light" />

      {/* 5. 상담 */}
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