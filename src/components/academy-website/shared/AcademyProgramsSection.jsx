import React from 'react';
import { BookOpen, ArrowUp, ArrowDown } from 'lucide-react';
import SectionBadge from './SectionBadge';

/**
 * AcademyProgramsSection
 * TEMPLATE-01~06 공통 교육 프로그램 섹션.
 * config.programs가 1개 이상일 때만 표시.
 *
 * variant:
 *  - 'cards'    (CLASSIC): 정돈된 카드 grid
 *  - 'rounded'  (KIDS): 둥근 친근한 카드
 *  - 'minimal'  (MODERN): 미니멀 리스트
 *  - 'premium'  (PREMIUM): 절제된 세로 블록
 *  - 'academic' (ACADEMIC): 정보 중심 카드
 *  - 'play'     (PLAY): 역동적 카드
 */
export default function AcademyProgramsSection({ config, primaryBg, primaryText, secondaryBg, variant = 'cards' }) {
  const programs = config.programs;
  if (!programs || !Array.isArray(programs) || programs.length === 0) return null;

  const labelMap = {
    cards: 'PROGRAMS',
    rounded: 'PROGRAMS',
    minimal: 'PROGRAMS',
    premium: 'PROGRAMS',
    academic: '교육 프로그램',
    play: 'PROGRAMS',
  };

  const renderCard = (p, idx) => {
    switch (variant) {
      case 'rounded':
        return (
          <div key={idx} className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm hover:shadow-md transition-shadow">
            {p.badge && (
              <span className="inline-block text-xs font-bold px-3 py-1 rounded-full mb-3 text-white" style={primaryBg}>
                {p.badge}
              </span>
            )}
            <h3 className="font-bold text-slate-900 text-base mb-2">{p.title}</h3>
            {p.description && <p className="text-sm text-slate-500 leading-relaxed">{p.description}</p>}
          </div>
        );
      case 'minimal':
        return (
          <div key={idx} className="border-b border-slate-100 pb-6 last:border-0">
            <div className="flex items-baseline gap-3 mb-1">
              <span className="text-xs font-mono text-slate-400">{String(idx + 1).padStart(2, '0')}</span>
              <h3 className="font-semibold text-slate-900 text-lg">{p.title}</h3>
              {p.badge && (
                <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ ...secondaryBg, ...primaryText }}>
                  {p.badge}
                </span>
              )}
            </div>
            {p.description && <p className="text-sm text-slate-500 pl-8">{p.description}</p>}
          </div>
        );
      case 'premium':
        return (
          <div key={idx} className="text-center px-4">
            <div className="w-12 h-px mx-auto mb-6" style={primaryBg} />
            {p.badge && (
              <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={primaryText}>{p.badge}</p>
            )}
            <h3 className="text-xl font-semibold text-slate-900 mb-3 tracking-tight">{p.title}</h3>
            {p.description && <p className="text-sm text-slate-500 leading-relaxed">{p.description}</p>}
          </div>
        );
      case 'academic':
        return (
          <div key={idx} className="bg-white rounded-lg border border-slate-200 p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1 h-6" style={primaryBg} />
              <BookOpen className="w-5 h-5" style={primaryText} />
            </div>
            {p.badge && (
              <span className="inline-block text-xs font-medium px-2 py-0.5 rounded mb-2" style={{ ...secondaryBg, ...primaryText }}>
                {p.badge}
              </span>
            )}
            <h3 className="font-semibold text-slate-900 text-sm mb-1">{p.title}</h3>
            {p.description && <p className="text-xs text-slate-500 leading-relaxed">{p.description}</p>}
          </div>
        );
      case 'play':
        return (
          <div key={idx} className="relative bg-white rounded-2xl border-2 border-slate-200 overflow-hidden shadow-sm hover:shadow-lg transition-all hover:-translate-y-1">
            <div className="h-2" style={primaryBg} />
            <div className="p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={primaryBg}>
                  <BookOpen className="w-6 h-6 text-white" />
                </div>
                <span className="text-2xl font-bold opacity-10" style={primaryText}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </div>
              {p.badge && (
                <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full mb-2 text-white" style={primaryBg}>
                  {p.badge}
                </span>
              )}
              <h3 className="font-bold text-slate-900 text-lg mb-2">{p.title}</h3>
              {p.description && <p className="text-sm text-slate-500 leading-relaxed">{p.description}</p>}
            </div>
          </div>
        );
      default: // 'cards'
        return (
          <div key={idx} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-3" style={primaryBg}>
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            {p.badge && (
              <span className="inline-block text-xs font-medium px-2 py-0.5 rounded mb-2" style={{ ...secondaryBg, ...primaryText }}>
                {p.badge}
              </span>
            )}
            <h3 className="font-semibold text-slate-900 text-sm mb-1">{p.title}</h3>
            {p.description && <p className="text-xs text-slate-500 leading-relaxed">{p.description}</p>}
          </div>
        );
    }
  };

  const gridCls = {
    cards: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4',
    rounded: 'grid grid-cols-1 sm:grid-cols-2 gap-5',
    minimal: 'space-y-6',
    premium: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8',
    academic: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4',
    play: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5',
  };

  return (
    <section className="py-16 sm:py-20 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <SectionBadge icon={BookOpen} label={labelMap[variant] || 'PROGRAMS'} primaryText={primaryText} secondaryBg={secondaryBg} />
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {variant === 'academic' ? '교육 프로그램' : '교육 프로그램'}
          </h2>
        </div>
        <div className={gridCls[variant] || gridCls.cards}>
          {programs.map((p, idx) => renderCard(p, idx))}
        </div>
      </div>
    </section>
  );
}