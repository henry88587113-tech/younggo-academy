import React from 'react';
import playonLogo from '@/assets/brand/playon-logo.png';
import playonMark from '@/assets/brand/playon-mark.png';

export default function PlayonLogo({ size = 32, compact = false, showWordmark = true, className }) {
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-2 ${className || ''}`}>
        <img
          src={playonMark}
          alt=""
          aria-hidden="true"
          style={{ height: size, width: 'auto' }}
          className="shrink-0"
        />
        {showWordmark && (
          <span className="text-sm font-bold tracking-tight text-slate-900">PLAYON</span>
        )}
      </span>
    );
  }
  return (
    <img
      src={playonLogo}
      alt="PLAYON"
      style={{ height: size, width: 'auto' }}
      className={className}
    />
  );
}