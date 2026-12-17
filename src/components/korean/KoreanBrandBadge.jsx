import React from 'react';
import { Sparkles } from 'lucide-react';

/**
 * KoreanBrandBadge — 코리언클릭 공식 브랜딩 배지 (2026-12-18 확정)
 *
 *  · KOREANCLICK AUTO LEARNING SYSTEM 2027
 *  · Learn Korean. Play Korean. Speak Korean.
 *  · 코리언클릭 국제교육원 × PLAYON
 *
 * 쓰는 곳: 학습 포털 상단(#/a/koreanclick/korean) · 모집 원페이지(#/a/koreanclick) · 원장 화면(#/academy/korean)
 */
export default function KoreanBrandBadge({ tone = 'light', className = '', accent = '#B4232A' }) {
  const dark = tone === 'dark';
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl border px-3 py-2 ${className}`}
      style={dark
        ? { borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.08)' }
        : { borderColor: `${accent}22`, backgroundColor: '#FFF7F5' }}
      data-testid="korean-brand-badge"
    >
      <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-[0.18em]" style={{ color: dark ? '#FDE68A' : accent }}>
        <Sparkles className="h-3 w-3" /> KOREANCLICK AUTO LEARNING SYSTEM 2027
      </span>
      <span className="hidden h-3 w-px sm:block" style={{ backgroundColor: dark ? 'rgba(255,255,255,0.3)' : `${accent}33` }} />
      <span className={`text-[10.5px] font-semibold italic ${dark ? 'text-white/85' : 'text-slate-600'}`}>
        Learn Korean. Play Korean. Speak Korean.
      </span>
      <span className="hidden h-3 w-px sm:block" style={{ backgroundColor: dark ? 'rgba(255,255,255,0.3)' : `${accent}33` }} />
      <span className={`text-[10px] font-bold tracking-wide ${dark ? 'text-white/70' : 'text-slate-500'}`}>
        코리언클릭 국제교육원 <span style={{ color: dark ? '#FDE68A' : accent }}>×</span> PLAYON
      </span>
    </div>
  );
}
