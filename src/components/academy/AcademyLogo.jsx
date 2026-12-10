import React from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';

/**
 * AcademyLogo
 * 단일 출처(CurrentAcademyContext)의 Academy 브랜드 데이터만 사용한다.
 * Header / Sidebar / Dashboard / Profile 모두 이 컴포넌트를 공유한다.
 */
export default function AcademyLogo({ size = 40, rounded = 'rounded-lg' }) {
  const { academy_name, logo_url, primary_color } = useCurrentAcademy();

  if (logo_url) {
    return (
      <img
        src={logo_url}
        alt={academy_name || 'academy'}
        className={`${rounded} object-cover shrink-0 border border-slate-200`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className={`${rounded} flex items-center justify-center shrink-0`}
      style={{
        width: size,
        height: size,
        backgroundColor: primary_color || '#2563EB',
      }}
    >
      <span
        className="text-white font-semibold"
        style={{ fontSize: Math.round(size * 0.4) }}
      >
        {(academy_name || '?').charAt(0)}
      </span>
    </div>
  );
}