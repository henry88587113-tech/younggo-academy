import React from 'react';
import { getAcademyTheme } from '@/lib/academyThemes';

/**
 * TemplateMiniature — 템플릿 선택 카드 안의 CSS-only 미니어처.
 *
 * 카드마다 "히어로 구성 + 카드 질감 + 포인트 컬러"가 어떻게 다른지 한눈에 보이도록
 * 실제 테마 토큰(academyThemes.js)으로 작은 화면을 그린다. 이미지 asset 은 쓰지 않는다.
 */
export default function TemplateMiniature({ templateId, className = '' }) {
  const t = getAcademyTheme(templateId);
  const accent = t.palette.primary;
  const line = t.dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.10)';

  const heroPattern = () => {
    switch (t.pattern) {
      case 'hud':
        return (
          <>
            <div
              className="absolute inset-0 opacity-60"
              style={{
                backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
                backgroundSize: '9px 9px',
              }}
            />
            <div className="absolute left-1 top-1 h-2 w-2 border-l border-t" style={{ borderColor: accent }} />
            <div className="absolute right-1 bottom-1 h-2 w-2 border-r border-b" style={{ borderColor: accent }} />
          </>
        );
      case 'blobs':
        return (
          <>
            <div className="absolute -left-2 top-1 h-5 w-5 rounded-full blur-[3px]" style={{ background: 'rgba(255,255,255,0.7)' }} />
            <div className="absolute right-1 bottom-0 h-6 w-6 rounded-full blur-[4px]" style={{ background: 'rgba(255,255,255,0.55)' }} />
          </>
        );
      case 'rings':
        return (
          <>
            <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1px solid ${line}` }} />
            <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ border: `1px solid ${line}` }} />
          </>
        );
      case 'aurora':
        return (
          <>
            <div className="absolute -left-2 -top-2 h-8 w-8 rounded-full blur-[6px]" style={{ background: accent, opacity: 0.55 }} />
            <div className="absolute right-0 top-0 h-7 w-7 rounded-full blur-[6px]" style={{ background: '#6AC8FF', opacity: 0.4 }} />
          </>
        );
      case 'hairline':
        return (
          <>
            {[0, 1, 2].map((i) => (
              <div key={i} className="absolute left-0 right-0 h-px" style={{ top: `${30 + i * 18}%`, background: line }} />
            ))}
          </>
        );
      case 'sweep':
        return (
          <div className="absolute -left-4 top-0 h-full w-1/3 rotate-12" style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,0.20),transparent)' }} />
        );
      case 'waves':
        return <div className="absolute -left-4 bottom-1 h-6 w-[130%] rounded-[100%]" style={{ borderTop: '1px solid rgba(255,255,255,0.4)' }} />;
      case 'rule':
        return (
          <>
            <div className="absolute inset-y-0 left-2 w-px" style={{ background: line }} />
            <div className="absolute inset-y-0 right-2 w-px" style={{ background: line }} />
          </>
        );
      default:
        return null;
    }
  };

  const heroLayout = () => {
    switch (t.hero) {
      case 'hud':
        return (
          <div className="flex h-full flex-col justify-center px-2">
            <div className="h-[2px] w-6" style={{ background: accent }} />
            <div className="mt-1 h-[5px] w-14 rounded-sm" style={{ background: 'rgba(255,255,255,0.85)' }} />
            <div className="mt-1 h-[3px] w-9 rounded-sm" style={{ background: 'rgba(255,255,255,0.35)' }} />
            <div className="mt-1.5 h-[6px] w-8 rounded-sm" style={{ background: accent }} />
          </div>
        );
      case 'editorial':
        return (
          <div className="flex h-full flex-col items-center justify-center gap-1">
            <div className="h-[2px] w-4" style={{ background: accent }} />
            <div className="h-[5px] w-12 rounded-sm" style={{ background: t.heroInk, opacity: 0.85 }} />
            <div className="h-[3px] w-8 rounded-sm" style={{ background: t.heroInk, opacity: 0.35 }} />
            <div className="h-[2px] w-4" style={{ background: accent }} />
          </div>
        );
      case 'split':
        return (
          <div className="flex h-full">
            <div className="flex w-3/5 flex-col justify-center px-2" style={{ background: t.heroBg }}>
              <div className="h-[4px] w-9 rounded-sm" style={{ background: 'rgba(255,255,255,0.85)' }} />
              <div className="mt-1 h-[3px] w-6 rounded-sm" style={{ background: 'rgba(255,255,255,0.45)' }} />
            </div>
            <div className="flex w-2/5 items-center justify-center" style={{ background: t.page }}>
              <div className="h-6 w-7 rounded" style={{ border: `1px solid ${t.border}`, background: t.panel }} />
            </div>
          </div>
        );
      case 'mint':
      case 'warm':
        return (
          <div className="flex h-full items-center justify-center px-2">
            <div className="flex h-[82%] w-[86%] flex-col items-center justify-center gap-1 rounded-lg" style={{ background: 'rgba(255,255,255,0.72)' }}>
              <div className="h-[4px] w-12 rounded-sm" style={{ background: t.heroInk, opacity: 0.8 }} />
              <div className="h-[3px] w-8 rounded-sm" style={{ background: t.heroInk, opacity: 0.35 }} />
              <div className="mt-0.5 h-[5px] w-8 rounded-full" style={{ background: accent }} />
            </div>
          </div>
        );
      case 'mono':
        return (
          <div className="flex h-full flex-col justify-center px-2">
            <div className="h-[7px] w-16 rounded-sm" style={{ background: t.heroInk }} />
            <div className="mt-1 h-[7px] w-10 rounded-sm" style={{ background: t.heroInk }} />
            <div className="mt-1.5 h-px w-16" style={{ background: line }} />
          </div>
        );
      case 'cyber':
        return (
          <div className="flex h-full items-center gap-1.5 px-2">
            <div className="flex-1">
              <div className="h-[5px] w-12 rounded-sm" style={{ background: 'rgba(255,255,255,0.9)' }} />
              <div className="mt-1 h-[3px] w-8 rounded-sm" style={{ background: 'rgba(255,255,255,0.4)' }} />
              <div className="mt-1.5 h-[5px] w-9 rounded-full" style={{ background: accent }} />
            </div>
            <div className="h-8 w-9 rounded-md" style={{ background: 'rgba(255,255,255,0.10)', border: `1px solid ${line}` }} />
          </div>
        );
      case 'forest':
      case 'sunset':
        return (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-2">
            <div className="h-[2px] w-8 rounded-full" style={{ background: 'rgba(255,255,255,0.4)' }} />
            <div className="h-[5px] w-14 rounded-sm" style={{ background: 'rgba(255,255,255,0.9)' }} />
            <div className="h-[3px] w-10 rounded-sm" style={{ background: 'rgba(255,255,255,0.45)' }} />
          </div>
        );
      case 'navy':
      default:
        return (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-2">
            <div className="h-[4px] w-6 rounded-full" style={{ background: 'rgba(255,255,255,0.35)' }} />
            <div className="h-[5px] w-14 rounded-sm" style={{ background: 'rgba(255,255,255,0.9)' }} />
            <div className="h-[3px] w-10 rounded-sm" style={{ background: 'rgba(255,255,255,0.45)' }} />
            <div className="mt-0.5 h-[5px] w-8 rounded-full" style={{ background: accent }} />
          </div>
        );
    }
  };

  const cardRadius = Math.max(Math.min(t.radius, 10), 2);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ height: 96, border: `1px solid ${t.border}`, borderRadius: Math.min(t.radius, 12), background: t.page }}
      aria-hidden
    >
      {/* mini header */}
      <div className="flex h-3 items-center justify-between px-1.5" style={{ background: t.header, borderBottom: `1px solid ${t.border}` }}>
        <div className="h-[3px] w-5 rounded-sm" style={{ background: t.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.45)' }} />
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[2px] w-2 rounded" style={{ background: t.dark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)' }} />
          ))}
        </div>
      </div>

      {/* mini hero */}
      <div className="relative" style={{ height: 46, background: t.heroBg, color: t.heroInk }}>
        {heroPattern()}
        <div className="relative h-full">{heroLayout()}</div>
      </div>

      {/* mini content cards */}
      <div className="grid grid-cols-3 gap-1 p-1.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              height: 18,
              borderRadius: cardRadius,
              border: `1px solid ${t.border}`,
              background: t.cardStyle === 'glass' ? 'rgba(255,255,255,0.06)' : t.card,
              boxShadow: t.cardStyle === 'neon' ? `inset 0 0 0 1px ${accent}33` : 'none',
            }}
          >
            <div className="mx-1 mt-1 h-[2px] w-4 rounded" style={{ background: accent, opacity: 0.9 }} />
            <div className="mx-1 mt-0.5 h-[2px] w-6 rounded" style={{ background: t.dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.12)' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
