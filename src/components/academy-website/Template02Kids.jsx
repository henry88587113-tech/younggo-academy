import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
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
 * Template02Kids
 * TEMPLATE-02 / KIDS — 밝고 친근한 유치/초등 영어학원 템플릿.
 * 둥근 카드, 큰 CTA, 친근한 구성.
 */
export default function Template02Kids({ academy, config, enabled_games, is_preview }) {
  const b = useAcademyBrand({ academy, config });
  if (!b) return null;
  const { cssVars, primaryBg, primaryText, secondaryBg, logo, academyName, initial } = b;

  return (
    <div style={cssVars} className="min-h-screen bg-white">
      <PreviewBanner is_preview={is_preview} />

      {/* HEADER */}
      <header className="sticky top-0 z-40 bg-white border-b-2 border-dashed border-slate-200" style={{ borderRadius: '0 0 1.5rem 1.5rem' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to={`/a/${academy.academy_code}`} className="flex items-center gap-2.5 min-w-0">
            <AcademyLogo logo={logo} academyName={academyName} initial={initial} primaryBg={primaryBg} size="md" />
            <span className="font-bold text-slate-900 text-sm truncate">{academyName}</span>
          </Link>
          <AcademyLoginCta config={config} primaryBg={primaryBg} variant="solid" label="로그인" />
        </div>
      </header>

      {/* HERO — 밝고 둥근 디자인 */}
      <section style={{ backgroundColor: 'var(--academy-secondary)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold mb-6" style={{ ...primaryBg, color: 'white' }}>
            <Sparkles className="w-4 h-4" />
            WELCOME
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold text-slate-900 leading-tight mb-4">
            {config.site_title || academyName}
          </h1>
          {config.site_subtitle && (
            <p className="text-lg sm:text-2xl text-slate-600 mb-10 max-w-2xl mx-auto font-medium">
              {config.site_subtitle}
            </p>
          )}
          <AcademyHeroCta config={config} primaryBg={primaryBg} primaryText={primaryText} variant="dark" />
          <AcademyHeroImage imageUrl={config.hero_image_url} variant="kids" />
        </div>
      </section>

      {/* ABOUT — 둥근 카드 */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-3xl border-2 border-slate-100 shadow-sm p-8 sm:p-12 text-center">
            <SectionBadge icon={Sparkles} label="ABOUT" primaryText={primaryText} secondaryBg={secondaryBg} />
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">
              {config.intro_title || '학원 소개'}
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed whitespace-pre-line">
              {config.intro_text || ''}
            </p>
          </div>
        </div>
      </section>

      <AcademyProgramsSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} variant="rounded" />

      {/* PLAYON LEARNING — 둥근 큰 카드 */}
      {config.show_games && enabled_games && enabled_games.length > 0 && (
        <section className="py-16 sm:py-20" style={{ backgroundColor: 'var(--academy-secondary)' }}>
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-10">
              <SectionBadge icon={Sparkles} label="PLAYON LEARNING" primaryText={primaryText} secondaryBg={{ backgroundColor: 'white' }} />
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                게임으로 배우는 영어
              </h2>
              <p className="text-sm text-slate-500 mt-2">
                PLAYON 영어 학습게임으로 즐겁게 학습해요
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {enabled_games.map((g) => (
                <div
                  key={g.game_code}
                  className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={primaryBg}>
                    <Sparkles className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base mb-2">{g.game_name}</h3>
                  <p className="text-sm text-slate-500 line-clamp-2 mb-3">{g.description}</p>
                  <span className="inline-block text-xs font-mono px-3 py-1 rounded-full" style={{ ...secondaryBg, ...primaryText }}>
                    {g.game_code}
                  </span>
                </div>
              ))}
            </div>
            {config.show_student_login && (
              <div className="text-center mt-10">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-sm text-white shadow-lg"
                  style={primaryBg}
                >
                  로그인 후 학습하기
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      <AcademyRankingSection academy={academy} config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="tinted" />
      <AcademyContactSection config={config} primaryBg={primaryBg} primaryText={primaryText} secondaryBg={secondaryBg} />

      <AcademyGrowthSection
        academy={academy}
        primaryBg={primaryBg}
        primaryText={primaryText}
        secondaryBg={secondaryBg}
      />

      <AcademyFooter
        config={config} academyName={academyName} footerLogo={b.footerLogo} initial={initial}
        primaryBg={primaryBg} primaryText={primaryText} variant="tinted"
      />
    </div>
  );
}