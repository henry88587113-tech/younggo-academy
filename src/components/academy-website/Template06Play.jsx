import React from 'react';
import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';
import {
  useAcademyBrand,
  AcademyLogo,
  AcademyFooter,
  AcademyContactSection,
  AcademyGrowthSection,
  AcademyGameSection,
  AcademyRankingSection,
  AcademyLoginCta,
  AcademyHeroCta,
  AcademyProgramsSection,
  AcademyHeroImage,
  PreviewBanner,
  SectionBadge,
} from './shared';

/**
 * Template06Play
 * TEMPLATE-06 / PLAY — 역동적, 게임 학습, 참여형 영어학원.
 * PLAYON LEARNING 섹션을 다른 템플릿보다 더 강조.
 * enabled games를 게임 카드 형태로 보여줌.
 * 게임 UI 자체는 복사하지 않고 홍보/진입 화면으로 유지.
 */
export default function Template06Play({ academy, config, enabled_games, is_preview }) {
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

      {/* HERO — 역동적, 게임 느낌 */}
      <section
        className="relative overflow-hidden"
        style={{
          background: `linear-gradient(120deg, var(--academy-primary) 0%, color-mix(in srgb, var(--academy-primary) 70%, black) 100%)`,
        }}
      >
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: 'linear-gradient(45deg, transparent 48%, white 48%, white 52%, transparent 52%)',
          backgroundSize: '30px 30px',
        }} />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold mb-6 bg-white" style={primaryText}>
            <Zap className="w-4 h-4" />
            GAME-BASED LEARNING
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold text-white leading-tight mb-4 tracking-tight">
            {config.site_title || academyName}
          </h1>
          {config.site_subtitle && (
            <p className="text-lg sm:text-2xl text-white/80 mb-10 max-w-2xl mx-auto font-medium">
              {config.site_subtitle}
            </p>
          )}
          <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="light" />
          <AcademyHeroImage imageUrl={config.hero_image_url} variant="play" />
        </div>
      </section>

      {/* ABOUT — 간결 */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <SectionBadge icon={Zap} label="ABOUT" primaryText={primaryText} secondaryBg={secondaryBg} />
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
            {config.intro_title || '학원 소개'}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed whitespace-pre-line">
            {config.intro_text || ''}
          </p>
        </div>
      </section>

      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="play" />

      {/* PLAYON LEARNING — 18종 게임 · 레벨 뱃지 · 바로 체험 (핵심 섹션) */}
      <AcademyGameSection
        config={config}
        enabled_games={enabled_games}
        primaryBg={primaryBg}
        primaryText={primaryText}
        secondaryBg={secondaryBg}
        variant="play"
      />

      <AcademyRankingSection academy={academy} config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="tinted" />

      <AcademyGrowthSection
        academy={academy}
        config={config}
        primaryBg={primaryBg}
        primaryText={primaryText}
        secondaryBg={secondaryBg}
      />

      <AcademyContactSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} />

      <AcademyFooter
        config={config} academyName={academyName} footerLogo={b.footerLogo} initial={initial}
        primaryBg={primaryBg} primaryText={primaryText} variant="dark"
      />
    </div>
  );
}