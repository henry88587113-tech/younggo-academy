import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Phone,
  MapPin,
  Clock,
  ArrowRight,
  Gamepad2,
  Trophy,
  Sparkles,
  Crown,
  Medal,
  Check,
  Play,
  MessageCircle,
  Instagram,
  Youtube,
  BookOpen,
  RefreshCw,
  Star,
} from 'lucide-react';
import { getAcademyTheme, normalizeTemplateId, FONT_STACK } from '@/lib/academyThemes';
import { launchTrial } from '@/lib/trialLauncher';
import { academySite_getPublicRanking } from '@/lib/academySite';
import { GAME_META } from '@/lib/gameMeta';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';
import AcademyGrowthSection from './AcademyGrowthSection';
import AcademyTutorSection from './AcademyTutorSection';
import KoreanCourseSection, { KoreanHero } from './KoreanCourseSection';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { KoreanRecruitBanner } from '@/components/korean/KoreanRecruit.jsx';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import AcademyNoticeBoard from './AcademyNoticeBoard';
import PreviewBanner from './shared/PreviewBanner';

/* ------------------------------------------------------------------ */
/* color helpers                                                       */
/* ------------------------------------------------------------------ */

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** accent(포인트 컬러) 위에 올릴 글자색 — 밝은 색이면 어두운 글자 */
export function readableInk(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#FFFFFF';
  const [r, g, b] = rgb;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.66 ? '#0B0F14' : '#FFFFFF';
}

function rgba(hex, a) {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(255,255,255,${a})`;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

/* ------------------------------------------------------------------ */
/* small building blocks                                               */
/* ------------------------------------------------------------------ */

function Pattern({ type, tone }) {
  if (!type || type === 'none') return null;
  const line = tone || 'rgba(255,255,255,0.14)';
  const style = { position: 'absolute', inset: 0, pointerEvents: 'none' };

  switch (type) {
    case 'sweep':
      return (
        <div style={style} aria-hidden>
          <div className="absolute -left-24 top-0 h-full w-1/3 rotate-12" style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.12),transparent)' }} />
          <div className="absolute right-0 -top-10 h-[140%] w-1/4 -rotate-12" style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.08),transparent)' }} />
        </div>
      );
    case 'hud':
      return (
        <div style={style} aria-hidden>
          <div
            className="absolute inset-0 opacity-[0.35]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(182,242,74,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(182,242,74,0.10) 1px, transparent 1px)',
              backgroundSize: '56px 56px',
            }}
          />
          <div className="absolute left-6 top-6 h-10 w-10 border-l-2 border-t-2" style={{ borderColor: 'rgba(182,242,74,0.6)' }} />
          <div className="absolute right-6 bottom-6 h-10 w-10 border-r-2 border-b-2" style={{ borderColor: 'rgba(182,242,74,0.45)' }} />
        </div>
      );
    case 'rule':
      return (
        <div style={style} aria-hidden>
          <div className="absolute inset-y-0 left-10 w-px" style={{ background: 'rgba(255,255,255,0.12)' }} />
          <div className="absolute inset-y-0 right-10 w-px" style={{ background: 'rgba(255,255,255,0.12)' }} />
        </div>
      );
    case 'rings':
      return (
        <div style={style} aria-hidden>
          <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1px solid ${line}` }} />
          <div className="absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1px solid ${line}` }} />
          <div className="absolute left-1/2 top-1/2 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1px solid ${line}`, opacity: 0.5 }} />
        </div>
      );
    case 'blobs':
      return (
        <div style={style} aria-hidden>
          <div className="absolute -left-10 top-4 h-40 w-40 rounded-full blur-2xl" style={{ background: 'rgba(255,255,255,0.55)' }} />
          <div className="absolute right-6 bottom-0 h-52 w-52 rounded-full blur-3xl" style={{ background: 'rgba(255,255,255,0.45)' }} />
          <div className="absolute left-1/3 -bottom-16 h-40 w-40 rounded-full blur-2xl" style={{ background: 'rgba(255,255,255,0.35)' }} />
        </div>
      );
    case 'hairline':
      return (
        <div style={style} aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="absolute left-0 right-0 h-px" style={{ top: `${18 + i * 13}%`, background: 'rgba(0,0,0,0.05)' }} />
          ))}
        </div>
      );
    case 'aurora':
      return (
        <div style={style} aria-hidden>
          <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full blur-3xl" style={{ background: 'rgba(155,123,255,0.45)' }} />
          <div className="absolute right-0 top-10 h-72 w-72 rounded-full blur-3xl" style={{ background: 'rgba(86,180,255,0.32)' }} />
          <div className="absolute left-1/2 bottom-0 h-64 w-64 rounded-full blur-3xl" style={{ background: 'rgba(255,120,200,0.22)' }} />
        </div>
      );
    case 'waves':
      return (
        <div style={style} aria-hidden>
          <div className="absolute inset-x-0 bottom-0 h-24" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 100%)' }} />
          <div className="absolute -left-20 bottom-6 h-40 w-[140%] rounded-[100%]" style={{ borderTop: '1px solid rgba(255,255,255,0.28)' }} />
        </div>
      );
    default:
      return null;
  }
}

function useThemeStyle(t, accent) {
  return useMemo(() => {
    const accentInk = readableInk(accent);
    return {
      t,
      accent,
      accentInk,
      accentSoft: rgba(accent, t.dark ? 0.16 : 0.1),
      accentBorder: rgba(accent, 0.35),
      font: FONT_STACK[t.font] || FONT_STACK.sans,
      accentBg: { backgroundColor: accent, color: accentInk },
      accentText: { color: accent },
      mutedText: { color: t.muted },
      cardStyle: {
        backgroundColor: t.card,
        border: `1px solid ${t.border}`,
        borderRadius: t.radius,
        boxShadow: t.cardStyle === 'neon'
          ? `0 0 0 1px ${rgba(accent, 0.16)}, 0 18px 40px -30px ${rgba(accent, 0.7)}`
          : t.dark
            ? '0 20px 45px -35px rgba(0,0,0,0.9)'
            : '0 16px 40px -32px rgba(15,23,42,0.55)',
        backdropFilter: t.cardStyle === 'glass' ? 'blur(14px)' : undefined,
      },
      headingFont: { fontFamily: FONT_STACK[t.font] || FONT_STACK.sans },
    };
  }, [t, accent]);
}

function SectionLabel({ th, icon: Icon, children }) {
  const { t, accentText, accentSoft, accentBorder } = th;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold tracking-[0.14em]"
      style={{ color: accentText.color, backgroundColor: accentSoft, border: `1px solid ${accentBorder}`, borderRadius: Math.min(t.radius, 999) }}
    >
      {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
      {children}
    </span>
  );
}

function SectionHeading({ th, label, icon, title, desc, align = 'center' }) {
  const { t } = th;
  return (
    <div className={align === 'center' ? 'text-center max-w-2xl mx-auto' : 'max-w-2xl'}>
      <SectionLabel th={th} icon={icon}>{label}</SectionLabel>
      <h2 className="mt-4 text-2xl sm:text-[32px] leading-tight font-bold" style={{ color: t.ink, ...th.headingFont }}>
        {title}
      </h2>
      {desc ? <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: t.muted }}>{desc}</p> : null}
    </div>
  );
}

function BrandMark({ th, logo, name, size = 38, square = true }) {
  const { t, accent, accentInk } = th;
  if (logo) {
    return (
      <img
        src={logo}
        alt={name}
        style={{
          width: size,
          height: size,
          borderRadius: square ? Math.min(t.radius, 14) : size / 2,
          objectFit: 'cover',
          border: `1px solid ${t.border}`,
          backgroundColor: t.dark ? '#fff' : '#fff',
        }}
      />
    );
  }
  return (
    <div
      className="flex items-center justify-center font-bold shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: square ? Math.min(t.radius, 14) : size / 2,
        backgroundColor: accent,
        color: accentInk,
        fontSize: Math.round(size * 0.44),
      }}
    >
      {(name || '?').charAt(0)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* HERO                                                               */
/* ------------------------------------------------------------------ */

function HeroCtas({ th, config, compact = false }) {
  const { t, accentBg } = th;
  const onLight = ['editorial', 'mint', 'warm', 'mono'].includes(t.hero);
  const tel = (config.consultation_phone || config.phone || '').replace(/[^0-9+]/g, '');
  const startTrial = () => launchTrial({ level: '중등', gameCode: 'GAME-006' });
  // 히어로 배경과 포인트 컬러가 겹치는 테마는 흰 버튼을 써서 대비를 확보한다.
  const heroBtn = t.ctaOnHero === 'white'
    ? { backgroundColor: '#FFFFFF', color: th.accent, border: '1px solid rgba(255,255,255,0.9)' }
    : accentBg;
  return (
    <div className={`flex flex-wrap items-center gap-3 ${compact ? 'justify-start' : 'justify-center'}`}>
      <button
        type="button"
        onClick={startTrial}
        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold shadow-lg transition-transform hover:-translate-y-0.5"
        style={{ ...heroBtn, borderRadius: Math.min(t.radius + 4, 999) }}
      >
        <Play className="h-4 w-4" />
        레벨 무료 체험
      </button>
      <AcademyAppInstall
        academyName={config.__academyName || config.site_title}
        academyCode={config.__academyCode}
        logoUrl={config.logo_url}
        primaryColor={th.accent}
        variant="ghost"
        tone={onLight ? 'onLight' : 'onDark'}
      />
      {tel ? (
        <a
          href={`tel:${tel}`}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-colors"
          style={{
            color: t.heroInk,
            border: `1px solid ${onLight ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.35)'}`,
            borderRadius: Math.min(t.radius + 4, 999),
            backgroundColor: onLight ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.08)',
          }}
        >
          <Phone className="h-4 w-4" />
          전화 상담
        </a>
      ) : null}
    </div>
  );
}

function Hero({ th, academy, config }) {
  const { t, font } = th;
  const name = academy?.academy_name || config.site_title || '';
  const title = config.site_title || name;
  const subtitle = config.site_subtitle || '';
  const logo = config.logo_url || academy?.logo_url;
  const heroImage = config.hero_image_url;
  const common = { fontFamily: font };

  const wrapper = (children, extraClass = '') => (
    <section className={`relative overflow-hidden ${extraClass}`} style={{ background: t.heroBg, color: t.heroInk }}>
      <Pattern type={t.pattern} tone={t.dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)'} />
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );

  const badge = (text, Icon = Sparkles) => (
    <span
      className="inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.18em]"
      style={{
        color: t.heroInk,
        border: `1px solid ${rgba('#FFFFFF', t.dark ? 0.24 : 0.32)}`,
        backgroundColor: t.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.5)',
        borderRadius: Math.min(t.radius, 999),
      }}
    >
      <Icon className="h-3.5 w-3.5" />
      {text}
    </span>
  );

  const trust = [
    config.phone ? { icon: Phone, text: config.phone } : null,
    config.address ? { icon: MapPin, text: config.address } : null,
    config.business_hours_text ? { icon: Clock, text: config.business_hours_text } : null,
  ].filter(Boolean);

  switch (t.hero) {
    case 'hud':
      return wrapper(
        <div className="grid gap-10 py-20 sm:py-24 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-[0.24em]" style={{ color: th.accent }}>
              <span className="inline-flex items-center gap-1.5 px-2 py-1" style={{ border: `1px solid ${th.accentBorder}` }}>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: th.accent }} />
                LIVE OPS
              </span>
              <span>MISSION // {academy?.academy_code || ''}</span>
            </div>
            <h1 className="mt-6 text-[34px] sm:text-[52px] font-black leading-[1.08] tracking-tight" style={{ ...common, color: t.heroInk }}>
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p>
            ) : null}
            <div className="mt-7"><HeroCtas th={th} config={config} compact /></div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[11px] tracking-[0.14em]" style={{ color: t.heroMuted }}>
              <span>8 GAMES</span><span>6 COURSES</span><span>REAL-TIME RANKING</span><span>ZERO SETUP</span>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-3 opacity-40 blur-2xl" style={{ background: th.accent, borderRadius: 18 }} />
            <div className="relative p-5" style={{ ...th.cardStyle, backgroundColor: 'rgba(12,18,24,0.92)' }}>
              <div className="flex items-center justify-between text-[10px] tracking-[0.2em]" style={{ color: t.muted }}>
                <span>ACADEMY LOADOUT</span><span style={{ color: th.accent }}>READY</span>
              </div>
              <div className="mt-4 space-y-2.5">
                {['파닉스 사격', '단어 스펠링', '문법 브리핑', '리스닝 정찰'].map((v, i) => (
                  <div key={v} className="flex items-center justify-between px-3 py-2 text-xs" style={{ border: `1px solid ${t.border}`, borderRadius: 4 }}>
                    <span style={{ color: t.ink }}>{v}</span>
                    <span className="font-mono text-[10px]" style={{ color: th.accent }}>{`0${i + 1}`}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>,
        'border-b'
      );
    case 'editorial':
      return wrapper(
        <div className="py-20 sm:py-28 text-center">
          <div className="mx-auto flex max-w-3xl flex-col items-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold"
              style={{ border: `1px solid ${th.accentBorder}`, color: th.accent, ...common }}
            >
              {logo ? <img src={logo} alt={name} className="h-11 w-11 rounded-full object-cover" /> : (name || '?').charAt(0)}
            </div>
            <p className="mt-6 text-[11px] tracking-[0.42em]" style={{ color: th.accent }}>EST. ACADEMY</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="h-px w-10" style={{ background: th.accent }} />
              <span className="text-[10px] tracking-[0.3em]" style={{ color: t.muted }}>PREMIUM ENGLISH</span>
              <span className="h-px w-10" style={{ background: th.accent }} />
            </div>
            <h1 className="mt-6 text-[34px] leading-tight sm:text-[54px] font-semibold" style={{ ...common, color: t.heroInk }}>
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-5 max-w-xl text-sm sm:text-[17px] leading-relaxed" style={{ color: t.heroMuted, ...common }}>{subtitle}</p>
            ) : null}
            <div className="mt-9"><HeroCtas th={th} config={config} /></div>
            {trust.length ? (
              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs" style={{ color: t.muted }}>
                {trust.map((x) => <span key={x.text} className="inline-flex items-center gap-1.5"><x.icon className="h-3.5 w-3.5" />{x.text}</span>)}
              </div>
            ) : null}
          </div>
        </div>,
        'border-b'
      );
    case 'split':
      return (
        <section className="relative overflow-hidden" style={{ color: t.ink, backgroundColor: t.page }}>
          <Pattern type={t.pattern} tone="rgba(255,255,255,0.12)" />
          <div className="relative mx-auto grid w-full max-w-6xl gap-0 lg:grid-cols-[1.05fr_.95fr]">
            <div className="px-5 py-16 sm:px-8 sm:py-24" style={{ background: t.heroBg, color: t.heroInk }}>
              <p className="text-[11px] font-bold tracking-[0.3em]" style={{ color: 'rgba(255,255,255,0.72)' }}>ADMISSIONS · 내신 · 수능</p>
              <h1 className="mt-5 text-[32px] leading-[1.15] sm:text-[46px] font-semibold" style={{ ...common }}>
                {title}
              </h1>
              <div className="mt-6 h-px w-16" style={{ background: 'rgba(255,255,255,0.6)' }} />
              {subtitle ? <p className="mt-6 max-w-md text-sm leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
              <div className="mt-8"><HeroCtas th={th} config={config} compact /></div>
            </div>
            <div className="flex items-center px-5 py-12 sm:px-8">
              <div className="w-full p-6" style={{ ...th.cardStyle, backgroundColor: t.panel }}>
                <p className="text-[11px] font-bold tracking-[0.24em]" style={{ color: th.accent }}>ACADEMY FILE</p>
                <p className="mt-2 text-lg font-semibold" style={{ ...common, color: t.ink }}>{name}</p>
                <div className="mt-5 space-y-3 text-sm" style={{ color: t.muted }}>
                  {config.intro_title ? <p className="font-medium" style={{ color: t.ink }}>{config.intro_title}</p> : null}
                  {trust.map((x) => (
                    <p key={x.text} className="flex items-start gap-2"><x.icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: th.accent }} />{x.text}</p>
                  ))}
                </div>
                {config.consultation_text ? (
                  <p className="mt-5 border-t pt-4 text-xs leading-relaxed" style={{ borderColor: t.border, color: t.muted }}>
                    {config.consultation_text}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      );
    case 'forest':
      return wrapper(
        <div className="py-20 sm:py-28 text-center">
          {badge('자연처럼 자라는 영어', Sparkles)}
          <h1 className="mx-auto mt-6 max-w-3xl text-[32px] leading-[1.15] sm:text-[52px] font-bold" style={{ ...common, color: t.heroInk }}>
            {title}
          </h1>
          {subtitle ? <p className="mx-auto mt-5 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
          <div className="mt-9"><HeroCtas th={th} config={config} /></div>
          {trust.length ? (
            <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-3">
              {trust.map((x) => (
                <span key={x.text} className="inline-flex items-center gap-2 px-3 py-1.5 text-xs" style={{ color: t.heroInk, backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 999 }}>
                  <x.icon className="h-3.5 w-3.5" />{x.text}
                </span>
              ))}
            </div>
          ) : null}
        </div>,
        'border-b'
      );
    case 'mint':
      return (
        <section className="relative overflow-hidden px-4 pb-14 pt-14 sm:px-6" style={{ background: t.heroBg, color: t.heroInk }}>
          <Pattern type={t.pattern} />
          <div className="relative mx-auto max-w-5xl">
            <div className="px-6 py-12 text-center sm:px-12 sm:py-16" style={{ backgroundColor: 'rgba(255,255,255,0.72)', borderRadius: 34, boxShadow: '0 30px 60px -40px rgba(18,48,57,0.5)' }}>
              {badge('초등 영어 · 게임 학습', Star)}
              <h1 className="mx-auto mt-5 max-w-2xl text-[30px] leading-[1.2] sm:text-[46px] font-extrabold" style={{ ...common, color: t.heroInk }}>
                {title}
              </h1>
              {subtitle ? <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
              <div className="mt-8"><HeroCtas th={th} config={config} /></div>
            </div>
          </div>
        </section>
      );
    case 'mono':
      return (
        <section className="relative overflow-hidden border-b" style={{ background: t.heroBg, color: t.heroInk, borderColor: t.border }}>
          <Pattern type={t.pattern} />
          <div className="relative mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
            <p className="text-[11px] tracking-[0.36em]" style={{ color: t.muted }}>{academy?.academy_code || ''} · ENGLISH ACADEMY</p>
            <h1 className="mt-6 max-w-4xl text-[40px] leading-[1.02] sm:text-[76px] font-black tracking-tight" style={{ ...common, color: t.heroInk }}>
              {title}
            </h1>
            <div className="mt-8 grid gap-8 border-t pt-8 sm:grid-cols-[1fr_auto]" style={{ borderColor: t.border }}>
              <p className="max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: t.muted }}>{subtitle || config.intro_text || ''}</p>
              <div className="flex items-start"><HeroCtas th={th} config={config} compact /></div>
            </div>
          </div>
        </section>
      );
    case 'cyber':
      return wrapper(
        <div className="grid gap-12 py-20 sm:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            {badge('PLAYON ESPORTS EDITION', Gamepad2)}
            <h1 className="mt-6 text-[34px] leading-[1.1] sm:text-[50px] font-extrabold" style={{ ...common, color: t.heroInk }}>{title}</h1>
            {subtitle ? <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
            <div className="mt-8"><HeroCtas th={th} config={config} compact /></div>
            <div className="mt-8 flex flex-wrap gap-2 text-[11px]" style={{ color: t.heroMuted }}>
              {['18종 게임', '레벨 진단', '실시간 랭킹', '보강 미션'].map((x) => (
                <span key={x} className="px-2.5 py-1" style={{ border: `1px solid ${t.border}`, borderRadius: 999 }}>{x}</span>
              ))}
            </div>
          </div>
          <div className="p-6" style={{ ...th.cardStyle, backgroundColor: 'rgba(255,255,255,0.06)', boxShadow: `0 30px 80px -40px ${rgba(th.accent, 0.8)}` }}>
            <div className="flex items-center gap-3">
              <BrandMark th={th} logo={logo} name={name} size={44} square={false} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold" style={{ color: t.heroInk }}>{name}</p>
                <p className="text-[11px]" style={{ color: t.heroMuted }}>{config.business_hours_text || '게임으로 배우는 영어'}</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {['단어 타이핑', '어순 배열', '문법 빈칸', '리스닝'].map((x, i) => (
                <div key={x} className="px-3 py-3 text-xs" style={{ border: `1px solid ${t.border}`, borderRadius: 12, color: t.ink, background: 'rgba(255,255,255,0.03)' }}>
                  <span className="font-mono text-[10px]" style={{ color: th.accent }}>{`0${i + 1}`}</span>
                  <p className="mt-1">{x}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] leading-relaxed" style={{ color: t.heroMuted }}>
              학원 전용 앱으로 홈 화면에서 오늘의 학습·보강 미션을 바로 엽니다.
            </p>
          </div>
        </div>,
        'border-b'
      );
    case 'warm':
      return (
        <section className="relative overflow-hidden px-4 py-14 sm:px-6" style={{ background: t.heroBg, color: t.heroInk }}>
          <Pattern type={t.pattern} />
          <div className="relative mx-auto max-w-5xl">
            <div className="grid items-center gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1.05fr_.95fr]" style={{ backgroundColor: 'rgba(255,255,255,0.78)', borderRadius: 32, boxShadow: '0 30px 60px -42px rgba(42,33,27,0.55)' }}>
              <div>
                {badge('아이가 먼저 찾는 영어', Sparkles)}
                <h1 className="mt-5 text-[30px] leading-[1.2] sm:text-[44px] font-bold" style={{ ...common, color: t.heroInk }}>{title}</h1>
                {subtitle ? <p className="mt-4 max-w-md text-sm leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
                <div className="mt-7"><HeroCtas th={th} config={config} compact /></div>
              </div>
              <div className="relative">
                {heroImage ? (
                  <img src={heroImage} alt={name} className="w-full object-cover" style={{ borderRadius: 24, aspectRatio: '4 / 3' }} />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center" style={{ borderRadius: 24, background: 'linear-gradient(150deg,#FFF1DC,#F8D9BE)' }}>
                    <div className="text-center">
                      <div className="mx-auto"><BrandMark th={th} logo={logo} name={name} size={64} square={false} /></div>
                      <p className="mt-3 text-xs font-semibold" style={{ color: t.heroMuted }}>{name}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      );
    case 'sunset':
      return wrapper(
        <div className="py-20 sm:py-24 text-center">
          {badge('SPEAK · PLAY · GROW', Sparkles)}
          <h1 className="mx-auto mt-6 max-w-3xl text-[34px] leading-[1.1] sm:text-[54px] font-extrabold" style={{ ...common, color: t.heroInk }}>{title}</h1>
          {subtitle ? <p className="mx-auto mt-5 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
          <div className="mt-9"><HeroCtas th={th} config={config} /></div>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs" style={{ color: t.heroMuted }}>
            {trust.map((x) => <span key={x.text} className="inline-flex items-center gap-1.5"><x.icon className="h-3.5 w-3.5" />{x.text}</span>)}
          </div>
        </div>,
        'border-b'
      );
    case 'navy':
    default:
      return wrapper(
        <div className="py-20 sm:py-28 text-center">
          {badge('GAME-BASED LEARNING', Gamepad2)}
          <h1 className="mx-auto mt-6 max-w-3xl text-[34px] leading-[1.12] sm:text-[54px] font-bold" style={{ ...common, color: t.heroInk }}>{title}</h1>
          {subtitle ? <p className="mx-auto mt-5 max-w-xl text-sm sm:text-base leading-relaxed" style={{ color: t.heroMuted }}>{subtitle}</p> : null}
          <div className="mt-9"><HeroCtas th={th} config={config} /></div>
          {heroImage ? <img src={heroImage} alt={name} className="mx-auto mt-10 w-full max-w-3xl rounded-2xl object-cover shadow-2xl" style={{ aspectRatio: '16 / 8' }} /> : null}
          {trust.length ? (
            <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-3 text-xs" style={{ color: t.heroMuted }}>
              {trust.map((x) => <span key={x.text} className="inline-flex items-center gap-1.5"><x.icon className="h-3.5 w-3.5" />{x.text}</span>)}
            </div>
          ) : null}
        </div>,
        'border-b'
      );
  }
}

/* ------------------------------------------------------------------ */
/* sections                                                           */
/* ------------------------------------------------------------------ */

function About({ th, academy, config, gameCount = 0 }) {
  const { t } = th;
  const text = config.intro_text || '';
  if (!text && !config.intro_title) return null;
  return (
    <section id="about" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-start">
        <div>
          <SectionLabel th={th} icon={BookOpen}>ABOUT</SectionLabel>
          <h2 className="mt-4 text-2xl sm:text-[34px] leading-tight font-bold" style={{ ...th.headingFont, color: t.ink }}>
            {config.intro_title || `${academy?.academy_name || ''}를 소개합니다`}
          </h2>
          <p className="mt-5 whitespace-pre-line text-sm leading-[1.9] sm:text-[15px]" style={{ color: t.muted }}>
            {text}
          </p>
        </div>
        <div className="p-6" style={{ ...th.cardStyle, backgroundColor: t.panel }}>
          <p className="text-[11px] font-bold tracking-[0.2em]" style={{ color: th.accentText.color }}>한눈에 보기</p>
          <div className="mt-4 space-y-3 text-sm">
            {config.phone ? (
              <p className="flex items-center gap-2" style={{ color: t.ink }}><Phone className="h-4 w-4" style={{ color: th.accentText.color }} />{config.phone}</p>
            ) : null}
            {config.address ? (
              <p className="flex items-start gap-2" style={{ color: t.muted }}><MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: th.accentText.color }} />{config.address}</p>
            ) : null}
            {config.business_hours_text ? (
              <p className="flex items-start gap-2" style={{ color: t.muted }}><Clock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: th.accentText.color }} />{config.business_hours_text}</p>
            ) : null}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t pt-4 text-[11px]" style={{ borderColor: t.border, color: t.muted }}>
            <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" style={{ color: th.accentText.color }} />{config.korean_course ? '왕초보 6단계 · 교재 카드 103장' : `게임 학습 ${gameCount}종`}</span>
            <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" style={{ color: th.accentText.color }} />실시간 학습 리포트</span>
            <span className="inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" style={{ color: th.accentText.color }} />학원 전용 앱</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Programs({ th, config }) {
  const { t } = th;
  const programs = Array.isArray(config.programs) ? config.programs : [];
  if (programs.length === 0) return null;
  return (
    <section style={{ backgroundColor: t.panel }}>
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <SectionHeading th={th} icon={BookOpen} label="PROGRAMS" title="교육 프로그램" desc="학년과 목표에 맞춘 커리큘럼을 학원에서 직접 설계합니다." />
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {programs.slice(0, 6).map((p, i) => (
            <article key={`${p.title}-${i}`} className="p-6" style={{ ...th.cardStyle, borderRadius: Math.max(t.radius, 8) }}>
              <div className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-bold tracking-[0.18em]" style={{ color: th.accentText.color }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                {p.badge ? (
                  <span className="px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: th.accentSoft, color: th.accentText.color, borderRadius: 999 }}>
                    {p.badge}
                  </span>
                ) : null}
              </div>
              <h3 className="mt-3 text-lg font-bold" style={{ ...th.headingFont, color: t.ink }}>{p.title}</h3>
              {p.description ? <p className="mt-2 text-sm leading-relaxed" style={{ color: t.muted }}>{p.description}</p> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Games({ th, config, enabledGames, academy }) {
  const { t } = th;
  // 게임 카드에서 마지막으로 고른 코스 — '1판 체험' 버튼의 기본값
  const [trialLevel, setTrialLevel] = useState('중등');
  if (!config.show_games || !enabledGames?.length) return null;
  return (
    <section id="games" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <SectionHeading
        th={th}
        icon={Gamepad2}
        label="PLAYON LEARNING"
        title="게임으로 배우는 영어"
        desc={`초등 파닉스부터 수능 독해, 초등 교재용·수능시험 교재용까지 ${enabledGames.length}종 게임을 바로 체험해 보세요.`}
      />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {enabledGames.map((g) => {
          const meta = GAME_META[g.game_code] || {};
          return (
            <div key={g.game_code} className="flex flex-col p-5" style={th.cardStyle}>
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center" style={{ backgroundColor: th.accentSoft, borderRadius: Math.min(t.radius, 12), color: th.accentText.color }}>
                  <Gamepad2 className="h-4 w-4" />
                </span>
                <span className="text-[10px] font-mono" style={{ color: t.muted }}>{g.game_code}</span>
              </div>
              <h3 className="mt-3 text-sm font-bold" style={{ color: t.ink }}>{g.game_name || meta.game_name || g.game_code}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed" style={{ color: t.muted }}>
                {meta.description || '게임으로 익히는 영어 학습'}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                {LEVEL_TAGS.map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      setTrialLevel(lv);
                      launchTrial({ level: lv, gameCode: g.game_code });
                    }}
                    className="px-2 py-0.5 text-[10px] font-semibold transition-colors"
                    style={{ border: `1px solid ${t.border}`, color: t.muted, borderRadius: 999 }}
                  >
                    {lv}
                  </button>
                ))}
              </div>
              {/* 게임 하나를 눌러 바로 1판(5문항) — 로그인·저장 없이 브라우저 안에서만 */}
              <button
                type="button"
                onClick={() => launchTrial({ level: trialLevel, gameCode: g.game_code })}
                data-testid={`academy-demo-${g.game_code}`}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold"
                style={{ ...th.accentBg, borderRadius: Math.min(t.radius, 999) }}
              >
                <Play className="h-3 w-3" /> 1판 체험 (5문항)
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-center text-xs" style={{ color: t.muted }}>
        레벨·교재를 누르면 가입 없이 실제 문제 5개로 1판을 바로 체험할 수 있습니다. (점수·랭킹 저장 없음)
      </p>

      {/* 새 학습 기능 2종 — 로그인 없이 체험 (원장님이 학부모·학생에게 바로 보여 줌) */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5" style={{ backgroundColor: t.panel, border: `1px solid ${t.border}` }}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center" style={{ backgroundColor: th.accentSoft, color: th.accentText.color, borderRadius: 12 }}>
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold" style={{ color: t.ink }}>
                읽기 쉐도잉
                <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold" style={{ backgroundColor: th.accentSoft, color: th.accentText.color }}>NEW</span>
              </p>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: t.muted }}>
                노래방 가사처럼 한 줄씩 흐르는 문장을 따라 읽어요. 발음 힌트·뜻 ON/OFF, 0.75x·1.0x, 마이크 채점.
              </p>
            </div>
          </div>
          <Link
            to={`/reading?academy=${encodeURIComponent(academy?.academy_name || '')}&code=${encodeURIComponent(academy?.academy_code || '')}`}
            data-testid="academy-reading-cta"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold"
            style={{ ...th.accentBg, borderRadius: 999 }}
          >
            체험해 보기 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5" style={{ backgroundColor: t.panel, border: `1px solid ${t.border}` }}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center" style={{ backgroundColor: th.accentSoft, color: th.accentText.color, borderRadius: 12 }}>
              <Trophy className="h-5 w-5" />
            </span>
            <div>
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold" style={{ color: t.ink }}>
                벌집 알파벳 1:1
                <span className="rounded-full px-1.5 py-0.5 text-[9px] font-bold" style={{ backgroundColor: th.accentSoft, color: th.accentText.color }}>NEW</span>
              </p>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: t.muted }}>
                유치원·초등 알파벳을 벌집 판에서 A→Z 26칸 순서대로 톡톡. 그림만 보고 스펠링을 찾는 단어 맞추기 · 원어민 발음 · 친구와 1:1 대결.
              </p>
            </div>
          </div>
          <Link
            to={`/honeycomb?academy=${encodeURIComponent(academy?.academy_name || '')}&code=${encodeURIComponent(academy?.academy_code || '')}`}
            data-testid="academy-honeycomb-cta"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold"
            style={{ ...th.accentBg, borderRadius: 999 }}
          >
            체험해 보기 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function Ranking({ th, academy, config }) {
  const { t } = th;
  const [tab, setTab] = useState('전체');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const code = academy?.academy_code;

  useEffect(() => {
    if (!config.show_ranking || !code) return undefined;
    let active = true;
    setLoading(true);
    (async () => {
      const res = await academySite_getPublicRanking(code);
      if (!active) return;
      if (res?.success) {
        setData(res.data);
        setError(null);
      } else if (res?.error_code === 'SITE-022') {
        setData(null);
        setError(null);
      } else {
        setError(res?.error_message || '랭킹을 불러오지 못했습니다.');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [code, config.show_ranking]);

  if (!config.show_ranking) return null;
  const rows = tab === '전체' ? data?.overall || [] : data?.levels?.[tab] || [];

  return (
    <section id="ranking" style={{ backgroundColor: t.panel }}>
      <div className="mx-auto w-full max-w-4xl px-5 py-16 sm:px-8 sm:py-20">
        <SectionHeading th={th} icon={Trophy} label="RANKING" title="학원 자체 실시간 TOP 5" desc="우리 학원 학생들의 게임 학습 점수입니다. 매일 업데이트됩니다." />
        <div className="mt-8 flex items-center justify-center gap-2">
          {['전체', '초등', '중등', '고등'].map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setTab(x)}
              className="px-3.5 py-1.5 text-xs font-bold transition-colors"
              style={tab === x
                ? { ...th.accentBg, borderRadius: 999 }
                : { border: `1px solid ${t.border}`, color: t.muted, borderRadius: 999, backgroundColor: 'transparent' }}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="mt-5 overflow-hidden" style={th.cardStyle}>
          <div className="flex items-center justify-between border-b px-4 py-2.5 text-[11px]" style={{ borderColor: t.border, color: t.muted }}>
            <span className="font-semibold">{tab === '전체' ? '학원 전체' : `${tab} 반`} TOP 5</span>
            <span className="inline-flex items-center gap-1">
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              {loading ? '불러오는 중' : '실시간'}
            </span>
          </div>
          {error ? <p className="px-4 py-6 text-center text-xs" style={{ color: '#E11D48' }}>{error}</p> : null}
          {!error && !loading && rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs" style={{ color: t.muted }}>
              아직 학습 기록이 없습니다. 게임을 플레이하면 랭킹에 바로 반영됩니다.
            </p>
          ) : null}
          {rows.map((row) => (
            <div key={`${tab}-${row.rank}-${row.student_name}`} className="flex items-center gap-3 border-b px-4 py-3 last:border-0" style={{ borderColor: t.border }}>
              <span className="flex w-6 justify-center">
                {row.rank === 1 ? <Crown className="h-4 w-4" style={{ color: th.accentText.color }} /> : row.rank <= 3 ? <Medal className="h-4 w-4" style={{ color: th.accentText.color }} /> : <span className="text-xs font-bold" style={{ color: t.muted }}>{row.rank}</span>}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold" style={{ color: t.ink }}>{row.student_name}</p>
                <p className="truncate text-[11px]" style={{ color: t.muted }}>{row.class_name || '반 미배정'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-4 text-right">
                <div className="hidden sm:block">
                  <p className="text-[10px]" style={{ color: t.muted }}>참여</p>
                  <p className="text-xs font-semibold" style={{ color: t.ink }}>{row.total_plays}회</p>
                </div>
                <div>
                  <p className="text-[10px]" style={{ color: t.muted }}>정확도</p>
                  <p className="text-xs font-bold" style={{ color: th.accentText.color }}>{row.accuracy}%</p>
                </div>
                <div>
                  <p className="text-[10px]" style={{ color: t.muted }}>점수</p>
                  <p className="text-sm font-bold" style={{ color: t.ink }}>{row.total_score}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        {config.show_student_login ? (
          <div className="mt-6 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={th.accentText}>
              로그인 후 내 랭킹 확인 <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Contact({ th, config, academy, koreanTrack = false }) {
  const { t } = th;
  const { t: kt } = useKLang();
  if (!config.show_contact && !config.phone && !config.address && !koreanTrack) return null;
  const tel = (config.consultation_phone || config.phone || '').replace(/[^0-9+]/g, '');
  const academyCode = academy?.academy_code || 'koreanclick';
  /** 화면 우하단 💬 AI 안내 도우미 열기 — 전역 위젯 버튼을 누른다 */
  function openAiHelp() {
    if (typeof document === 'undefined') return;
    document.getElementById('ahw-fab')?.click();
  }
  return (
    <section id="contact" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="grid gap-8 lg:grid-cols-[1fr_.9fr]">
        <div>
          <SectionLabel th={th} icon={MessageCircle}>CONTACT</SectionLabel>
          <h2 className="mt-4 text-2xl sm:text-[32px] font-bold" style={{ ...th.headingFont, color: t.ink }}>상담 안내</h2>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: t.muted }}>
            {config.consultation_text || '궁금한 점은 전화 또는 카카오톡으로 편하게 문의해 주세요.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {koreanTrack ? (
              <>
                <Link to={`/a/${academyCode}/recruit`} data-testid="korean-contact-recruit" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold" style={{ ...th.accentBg, borderRadius: Math.min(t.radius + 4, 999) }}>
                  <Sparkles className="h-4 w-4" />{kt('모집공고 · 3분 레벨테스트')}
                </Link>
                <Link to={`/a/${academyCode}/korean`} data-testid="korean-contact-course" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ border: `1px solid ${t.border}`, color: t.ink, borderRadius: Math.min(t.radius + 4, 999) }}>
                  <BookOpen className="h-4 w-4" />{kt('웹진 교재 · 학습 화면')}
                </Link>
                <button type="button" onClick={openAiHelp} data-testid="korean-contact-ai" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ border: `1px solid ${t.border}`, color: t.ink, borderRadius: Math.min(t.radius + 4, 999) }}>
                  <MessageCircle className="h-4 w-4" />{kt('AI 안내 도우미에게 묻기')}
                </button>
              </>
            ) : null}
            {tel ? (
              <a href={`tel:${tel}`} className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold" style={{ ...th.accentBg, borderRadius: Math.min(t.radius + 4, 999) }}>
                <Phone className="h-4 w-4" />{config.consultation_phone || config.phone}
              </a>
            ) : null}
            {config.kakao_url ? (
              <a href={config.kakao_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ border: `1px solid ${t.border}`, color: t.ink, borderRadius: Math.min(t.radius + 4, 999) }}>
                <MessageCircle className="h-4 w-4" />카카오 상담
              </a>
            ) : null}
            {config.naver_map_url ? (
              <a href={config.naver_map_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ border: `1px solid ${t.border}`, color: t.ink, borderRadius: Math.min(t.radius + 4, 999) }}>
                <MapPin className="h-4 w-4" />오시는 길
              </a>
            ) : null}
          </div>
          <div className="mt-6 flex items-center gap-3">
            {config.instagram_url ? <a href={config.instagram_url} target="_blank" rel="noreferrer" className="inline-flex h-9 w-9 items-center justify-center" style={{ border: `1px solid ${t.border}`, borderRadius: 999, color: t.muted }}><Instagram className="h-4 w-4" /></a> : null}
            {config.youtube_url ? <a href={config.youtube_url} target="_blank" rel="noreferrer" className="inline-flex h-9 w-9 items-center justify-center" style={{ border: `1px solid ${t.border}`, borderRadius: 999, color: t.muted }}><Youtube className="h-4 w-4" /></a> : null}
            {config.blog_url ? <a href={config.blog_url} target="_blank" rel="noreferrer" className="inline-flex h-9 w-9 items-center justify-center" style={{ border: `1px solid ${t.border}`, borderRadius: 999, color: t.muted }}><BookOpen className="h-4 w-4" /></a> : null}
          </div>
        </div>
        <div className="p-6" style={{ ...th.cardStyle, backgroundColor: t.panel }}>
          <p className="text-[11px] font-bold tracking-[0.2em]" style={{ color: th.accentText.color }}>ACADEMY INFO</p>
          <dl className="mt-4 space-y-3 text-sm">
            {config.phone ? <div><dt className="text-[11px]" style={{ color: t.muted }}>전화</dt><dd style={{ color: t.ink }}>{config.phone}</dd></div> : null}
            {config.address ? <div><dt className="text-[11px]" style={{ color: t.muted }}>주소</dt><dd style={{ color: t.ink }}>{config.address}</dd></div> : null}
            {config.business_hours_text ? <div><dt className="text-[11px]" style={{ color: t.muted }}>운영시간</dt><dd style={{ color: t.ink }}>{config.business_hours_text}</dd></div> : null}
          </dl>
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ th, academy, config, sectionLink = () => ({}) }) {
  const { t } = th;
  const name = academy?.academy_name || config.site_title || '';
  const logo = config.footer_logo_url || config.logo_url || academy?.logo_url;
  return (
    <footer style={{ backgroundColor: t.dark ? '#04060A' : t.panel, borderTop: `1px solid ${t.border}` }}>
      <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <BrandMark th={th} logo={logo} name={name} size={36} />
            <div>
              <p className="text-sm font-bold" style={{ color: t.ink }}>{name}</p>
              <p className="text-[11px]" style={{ color: t.muted }}>{academy?.academy_code || ''}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: t.muted }}>
            <Link to="/" className="hover:underline">PLAYON 홈</Link>
            {config.show_games ? <a {...sectionLink('games')} className="hover:underline">게임 학습</a> : null}
            {config.show_ranking ? <a {...sectionLink('ranking')} className="hover:underline">랭킹</a> : null}
            {config.show_contact ? <a {...sectionLink('contact')} className="hover:underline">상담</a> : null}
            {config.show_student_login ? <Link to="/login" className="hover:underline">학생 로그인</Link> : null}
          </div>
        </div>
        {config.business_info_visible ? (
          <div className="mt-6 border-t pt-5 text-[11px] leading-relaxed" style={{ borderColor: t.border, color: t.muted }}>
            {config.business_name ? <span className="mr-3">상호 {config.business_name}</span> : null}
            {config.representative_name ? <span className="mr-3">대표 {config.representative_name}</span> : null}
            {config.business_registration_number ? <span className="mr-3">사업자등록번호 {config.business_registration_number}</span> : null}
            {config.address ? <span className="mr-3">{config.address}</span> : null}
            {config.phone ? <span>Tel {config.phone}</span> : null}
          </div>
        ) : null}
        <p className="mt-5 text-[11px]" style={{ color: t.muted }}>
          © {new Date().getFullYear()} {name}. Powered by PLAYON.
        </p>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* root                                                               */
/* ------------------------------------------------------------------ */

export default function AcademyLuxeSite({ academy, config, enabled_games, is_preview }) {
  const theme = getAcademyTheme(normalizeTemplateId(config?.template_id));
  const accent = config?.primary_color || theme.palette.primary;
  const th = useThemeStyle(theme, accent);
  const aiTutorOn = useAiTutorSetting(academy?.id);
  const { t } = useKLang();

  if (!academy || !config) return null;

  const academyName = academy.academy_name || config.site_title || '';
  const koreanTrack = !!config.korean_course;
  /** 이 학원이 켜 둔 게임 수 — 카드 수와 문구("18종")가 어긋나지 않게 같은 값을 쓴다 */
  const gameCount = Array.isArray(enabled_games) && enabled_games.length
    ? enabled_games.length
    : Object.keys(GAME_META).length;
  const logo = config.logo_url || academy.logo_url;
  const tel = (config.consultation_phone || config.phone || '').replace(/[^0-9+]/g, '');

  // HeroCtas/AcademyAppInstall 에 학원 정보를 넘기기 위한 확장 config
  const siteConfig = {
    ...config,
    __academyName: academyName,
    __academyCode: academy.academy_code,
  };

  /**
   * 같은 페이지 안 구역으로 이동.
   * 이 앱은 HashRouter 라서 href="#games" 를 누르면 주소의 라우트 자체가 #games 로 바뀌어
   * 404(Page Not Found)가 났다. 해시는 건드리지 않고 스크롤만 옮긴다.
   * (수식 키·오른쪽 클릭 대비 href 는 같은 학원 홈 주소로 둔다)
   */
  const jumpTo = (id) => (event) => {
    if (event) event.preventDefault();
    if (typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  /** 섹션 이동 링크 공통 props — href 는 같은 학원 홈 주소 */
  const homeHref = `#/a/${academy.academy_code}`;
  const sectionLink = (id) => ({ href: homeHref, onClick: jumpTo(id) });

  return (
    <div style={{ backgroundColor: theme.page, color: theme.ink, fontFamily: FONT_STACK[theme.font] }}>
      <PreviewBanner is_preview={is_preview} />

      {/* HEADER */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur"
        style={{ backgroundColor: theme.header, borderColor: theme.border }}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to={`/a/${academy.academy_code}`} className="flex min-w-0 items-center gap-2.5">
            <BrandMark th={th} logo={logo} name={academyName} size={34} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold" style={{ color: theme.ink }}>{academyName}</span>
              <span className="block truncate text-[10px] tracking-[0.16em]" style={{ color: theme.muted }}>{academy.academy_code}</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-5 text-xs font-semibold lg:flex" style={{ color: theme.muted }}>
            {aiTutorOn && !config.korean_course ? (
              <a {...sectionLink('ai-tutor')} className="hover:opacity-70" style={{ color: accent }} data-testid="academy-nav-tutor">
                AI 튜터
              </a>
            ) : null}
            <a {...sectionLink('about')} className="hover:opacity-70">{koreanTrack ? t('학원소개') : '학원소개'}</a>
            {config.korean_course ? <Link to={`/a/${academy.academy_code}/recruit`} className="hover:opacity-70" data-testid="academy-nav-recruit">{t('모집공고')}</Link> : null}
            {config.korean_course ? <a {...sectionLink('korean')} className="hover:opacity-70" data-testid="academy-nav-korean">{t('한국어 6단계')}</a> : null}
            {config.programs?.length && !config.korean_course ? <a {...sectionLink('programs')} className="hover:opacity-70">프로그램</a> : null}
            {config.show_games ? <a {...sectionLink('games')} className="hover:opacity-70" data-testid="academy-nav-games">게임학습</a> : null}
            {config.show_ranking ? <a {...sectionLink('ranking')} className="hover:opacity-70" data-testid="academy-nav-ranking">랭킹</a> : null}
            {config.show_contact ? <a {...sectionLink('contact')} className="hover:opacity-70" data-testid="academy-nav-contact">
              {koreanTrack ? t('상담') : '상담'}
            </a> : null}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <AcademyAppInstall
              academyName={academyName}
              academyCode={academy.academy_code}
              logoUrl={logo}
              primaryColor={accent}
              variant="header"
              className="!px-2.5"
            />
            {config.show_student_login ? (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
                style={{ ...th.accentBg, borderRadius: Math.min(theme.radius + 4, 999) }}
              >
                {koreanTrack ? t('학생 로그인') : '학생 로그인'} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* 📢 학원 공지사항 — 이 학원(academy_id) 공지만 + [🔔 공지 알림 받기] (맨 위 카드) */}
      <AcademyNoticeBoard
        th={th}
        academy={academy}
        academyCode={academy.academy_code}
        academyName={academyName}
        logoUrl={logo}
      />

      {/* 한국어 트랙(코리언클릭 국제교육원)은 영어 학원용 문구 대신 한국어 히어로를 쓴다 */}
      {koreanTrack ? <KoreanHero th={th} academy={academy} config={siteConfig} /> : <Hero th={th} academy={academy} config={siteConfig} />}

      {/* 새 수업 방식 모집공고 요약 — 원페이지는 #/a/{code}/recruit (한국어 트랙 전용) */}
      {koreanTrack ? <KoreanRecruitBanner academyCode={academy.academy_code} accent={accent} /> : null}

      {/* 👩‍🏫 원어민 AI 선생님 실시간 영어 프리토킹 — 메인 상단 핵심 배너 (원장님 OFF 시 숨김) */}
      {koreanTrack ? null : <AcademyTutorSection th={th} academy={academy} config={siteConfig} />}

      <About th={th} academy={academy} config={config} gameCount={gameCount} />

      {/* 왕초보 한국어 6단계 — 코리언클릭 국제교육원 직영 과정(config.korean_course)에서만 */}
      <KoreanCourseSection th={th} academy={academy} config={config} />

      {/* 한국어 트랙은 바로 위 6단계 섹션이 프로그램 안내를 겸한다 (같은 카드가 두 번 나오지 않게) */}
      {koreanTrack ? null : (
        <div id="programs">
          <Programs th={th} config={config} />
        </div>
      )}

      <Games th={th} config={config} enabledGames={enabled_games} academy={academy} />

      <Ranking th={th} academy={academy} config={config} />

      {/* 전환 구간(무료 체험·앱 설치·전국 대항전) — 영어 학원 화면에서만 (한국어 트랙은 6단계 섹션이 그 역할) */}
      {koreanTrack ? null : (
        <section style={{ backgroundColor: theme.dark ? theme.panel : '#FFFFFF' }}>
          <AcademyGrowthSection
            academy={{ ...academy, primary_color: accent, secondary_color: theme.palette.secondary }}
            config={config}
          />
        </section>
      )}

      <Contact th={th} config={config} academy={academy} koreanTrack={koreanTrack} />

      <SiteFooter th={th} academy={academy} config={config} sectionLink={sectionLink} />

      {/* 모바일 하단 고정 설치 바가 푸터를 가리지 않도록 여백 */}
      <div className="h-20 sm:hidden" />

      {/* 모바일 하단 고정 설치 바 */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur sm:hidden"
        style={{ backgroundColor: theme.header, borderColor: theme.border }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <BrandMark th={th} logo={logo} name={academyName} size={30} />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold" style={{ color: theme.ink }}>{academyName} 앱</p>
            <p className="text-[10px]" style={{ color: theme.muted }}>학습·보강 미션을 홈 화면에서</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <AcademyAppInstall
            academyName={academyName}
            academyCode={academy.academy_code}
            logoUrl={logo}
            primaryColor={accent}
            textColor={readableInk(accent)}
            variant="button"
            shortLabel
            className="!px-3 !py-2 !text-xs"
          />
          {tel ? (
            <a href={`tel:${tel}`} className="inline-flex h-9 w-9 items-center justify-center" style={{ border: `1px solid ${theme.border}`, borderRadius: 999, color: theme.ink }}>
              <Phone className="h-4 w-4" />
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
