import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Trophy, Phone, MapPin, ArrowRight, LogIn, Zap } from 'lucide-react';
import {
  useAcademyBrand,
  AcademyLogo,
  AcademyFooter,
  AcademyContactSection,
  AcademyGrowthSection,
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

      {/* PLAYON LEARNING — 강조된 게임 카드 (핵심 섹션) */}
      {config.show_games && enabled_games && enabled_games.length > 0 && (
        <section
          className="py-20 sm:py-24"
          style={{
            background: `linear-gradient(180deg, var(--academy-secondary) 0%, white 100%)`,
          }}
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold mb-4 text-white" style={primaryBg}>
                <Gamepad2 className="w-4 h-4" />
                PLAYON LEARNING
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-3">
                게임으로 배우는 영어
              </h2>
              <p className="text-base text-slate-500 max-w-xl mx-auto">
                PLAYON 영어 학습게임으로 즐겁게 학습하세요
              </p>
            </div>

            {/* 게임 카드 — 역동적 디자인 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {enabled_games.map((g, idx) => (
                <div
                  key={g.game_code}
                  className="relative bg-white rounded-2xl border-2 border-slate-200 overflow-hidden shadow-sm hover:shadow-lg transition-all hover:-translate-y-1"
                >
                  {/* 상단 accent bar */}
                  <div className="h-2" style={primaryBg} />
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={primaryBg}>
                        <Gamepad2 className="w-7 h-7 text-white" />
                      </div>
                      <span className="text-3xl font-bold opacity-10" style={primaryText}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-lg mb-2">{g.game_name}</h3>
                    <p className="text-sm text-slate-500 line-clamp-2 mb-4">{g.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono px-2.5 py-1 rounded-full font-semibold" style={{ ...secondaryBg, ...primaryText }}>
                        {g.game_code}
                      </span>
                      {config.show_student_login && (
                        <Link to="/login" className="inline-flex items-center gap-1 text-xs font-bold" style={primaryText}>
                          플레이
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {config.show_student_login && (
              <div className="text-center mt-12">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-10 py-4 rounded-2xl font-bold text-sm text-white shadow-xl"
                  style={primaryBg}
                >
                  <LogIn className="w-5 h-5" />
                  로그인 후 학습하기
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      <AcademyRankingSection config={config} primaryText={primaryText} secondaryBg={secondaryBg} variant="tinted" />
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