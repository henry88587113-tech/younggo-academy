import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Volume2, Check, Repeat, Gamepad2, Sparkles } from 'lucide-react';
import { KOREAN_STAGES, koreanCourseStats } from '@/data/koreanCourse.js';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import { useKLang } from '@/lib/koreanI18n.jsx';

/**
 * KoreanCourseSection — 학원 공개 홈페이지의 '왕초보 한국어 6단계' 안내
 *
 * AcademySiteConfig.korean_course === true 인 학원(코리언클릭 국제교육원)에서만 보인다.
 * 기존 영어 학원 홈페이지에는 이 섹션이 그려지지 않는다.
 */
export default function KoreanCourseSection({ th, academy, config }) {
  const { t: kt, lang } = useKLang();
  if (!config?.korean_course) return null;
  const t = th.t;
  const stats = koreanCourseStats();
  const accent = th.accentText.color;

  return (
    <section id="korean" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: th.accentSoft, color: accent }}>
            <Sparkles className="h-3 w-3" /> KOREAN STARTER · {kt('전자동 수업')}
          </span>
          <h2 className="mt-3 text-2xl font-bold leading-tight sm:text-[34px]" style={{ ...th.headingFont, color: t.ink }}>
            {kt('왕초보 한국어 6단계')}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-[15px]" style={{ color: t.muted }}>
            {kt('한글 자음·모음부터 숫자, 요일·시간, 색상, 기초 단어, 동사 시제까지 {n}장의 교재 카드로 먼저 외우고 — 이미 아는 카드는 알아요(통과)로 넘겨 모르는 것만 집중합니다. 외운 단원은 바로 게임으로 확인하고, 통과한 카드·게임 점수는 학생 이력에 자동으로 남습니다.', { n: stats.total })}
          </p>
        </div>
        <Link
          to={`/a/${academy.academy_code}/korean`}
          data-testid="korean-section-start"
          className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-bold shadow-sm"
          style={{ ...th.accentBg, borderRadius: Math.min(t.radius + 6, 999) }}
        >
          {kt('지금 바로 시작하기')} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {KOREAN_STAGES.map((stage) => (
          <Link
            key={stage.id}
            to={`/a/${academy.academy_code}/korean`}
            className="group flex flex-col p-5 transition hover:-translate-y-0.5"
            style={{ ...th.cardStyle, borderRadius: Math.max(t.radius, 10) }}
          >            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center text-sm font-bold" style={{ backgroundColor: th.accentSoft, color: accent, borderRadius: 10 }}>
                {stage.emoji}
              </span>
              <span className="text-[10px] font-bold tracking-[0.16em]" style={{ color: t.muted }}>STEP {stage.no}</span>
            </div>
            <h3 className="mt-3 text-sm font-bold" style={{ color: t.ink }}>{lang === 'ko' ? stage.title : (stage.title_en || stage.title)}</h3>
            <p className="mt-1 text-xs" style={{ color: t.muted }}>{kt('카드 {n}장', { n: stage.items.length })}</p>
            <p className="mt-2 flex-1 text-[11px] leading-relaxed" style={{ color: t.muted }}>{lang === 'ko' ? stage.subtitle : (stage.desc || stage.subtitle)}</p>
            <div className="mt-3 flex flex-wrap gap-1 text-[10px] font-semibold" style={{ color: accent }}>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Volume2 className="h-3 w-3" /> {kt('소리')}</span>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Check className="h-3 w-3" /> {kt('알아요(통과)')}</span>
              <span className="inline-flex items-center gap-1 rounded-full" style={{ backgroundColor: th.accentSoft, padding: '2px 8px' }}><Repeat className="h-3 w-3" /> {kt('더 외우기')}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5" style={{ backgroundColor: t.panel, border: `1px solid ${t.border}` }}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center" style={{ backgroundColor: th.accentSoft, color: accent, borderRadius: 12 }}>
            <Gamepad2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold" style={{ color: t.ink }}>{kt('외운 카드로 바로 게임 · 이력 자동 저장')}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: t.muted }}>
              {kt('단계를 마치면 10문항 게임이 열리고, 점수·도전 횟수·통과한 카드가 학생 이력과 원장 통합관리 화면에 남습니다.')}
            </p>
          </div>
        </div>
        <Link to={`/a/${academy.academy_code}/korean`} className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold" style={{ ...th.accentBg, borderRadius: 999 }}>
          {kt('카드부터 시작')} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}

/**
 * KoreanHero — 한국어 트랙(코리언클릭 국제교육원) 학원 홈페이지의 첫 화면
 *
 * 기존 테마 히어로는 영어 학원 문구('자연처럼 자라는 영어' 등)를 쓰기 때문에,
 * korean_course 학원에서는 이 히어로를 대신 그린다. (다른 학원 화면은 그대로)
 */
export function KoreanHero({ th, academy, config }) {
  const t = th.t;
  const { t: kt } = useKLang();
  const name = academy?.academy_name || config?.site_title || '';
  const subtitle = config?.site_subtitle || '전 세계 누구나 무료로 배우는 한국어';
  const logo = config?.logo_url || academy?.logo_url;
  const tel = (config?.consultation_phone || config?.phone || '').replace(/[^0-9+]/g, '');
  const accent = th.accentText.color;

  return (
    <section
      className="relative overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${t.heroBg ? '' : ''}${accent} 0%, #2A1215 62%, #111827 100%)`, color: '#FFFFFF' }}
      data-testid="korean-hero"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: 'radial-gradient(circle at 18% 20%, #FFFFFF 0, transparent 42%), radial-gradient(circle at 82% 70%, #FFD7A8 0, transparent 46%)',
        }}
        aria-hidden
      />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.18em]">
              <Sparkles className="h-3.5 w-3.5" /> {kt('KOREAN STARTER · 한글부터')}
            </span>
            <h1 className="mt-5 text-[32px] font-bold leading-[1.16] sm:text-[50px]">
              {name || '한국어 수업'}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">{subtitle}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={`/a/${academy?.academy_code}/recruit`}
                data-testid="korean-hero-recruit"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold shadow-lg transition hover:-translate-y-0.5"
                style={{ color: accent }}
              >
                <Sparkles className="h-4 w-4" /> {kt('모집공고 · 3분 레벨테스트')}
              </Link>
              <Link
                to={`/a/${academy?.academy_code}/korean`}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 py-3 text-sm font-semibold text-white/90"
              >
                <Volume2 className="h-4 w-4" /> {kt('학습 화면 열기')}
              </Link>
              <AcademyAppInstall
                academyName={name}
                academyCode={academy?.academy_code}
                logoUrl={logo}
                primaryColor={accent}
                variant="ghost"
                tone="onDark"
              />
              {tel ? (
                <a href={`tel:${tel}`} className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 py-3 text-sm font-semibold text-white/90">
                  <Sparkles className="h-4 w-4" /> {kt('전화 상담')}
                </a>
              ) : null}
            </div>
          </div>
          <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <p className="text-[11px] font-bold tracking-[0.16em] text-white/70">HOW IT WORKS</p>
            <ol className="mt-3 space-y-2.5 text-sm text-white/85">
              {[
                [kt('교재 카드로 먼저 외우기'), kt('소리를 듣고 따라 읽어요')],
                [kt('아는 카드는 알아요(통과)'), kt('모르는 것만 더 외우기로 모아요')],
                [kt('외운 단원은 바로 게임'), kt('10문항 4지선다·듣기로 확인')],
                [kt('이력은 자동 저장'), kt('선생님은 많이 막힌 단계만 짚어요')],
              ].map(([title, desc], i) => (
                <li key={title} className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold">{i + 1}</span>
                  <span>
                    <b>{title}</b>
                    <span className="ml-1 text-white/60">— {desc}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-white/75">
              <Check className="h-3.5 w-3.5" /> {kt('로그인 없이 이름만 넣으면 이력이 학원에 쌓입니다')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
