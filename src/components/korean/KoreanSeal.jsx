import React, { useId } from 'react';

/**
 * KoreanSeal — 코리언클릭 국제교육원 공식 직인(SVG 인장)
 *
 * 학생증·수료증에 찍히는 도장. 이미지 파일이 아니라 SVG라서 인쇄·확대해도 깨지지 않고,
 * 오프라인에서도 그대로 보인다. 실제 도장처럼 보이게 살짝 기울이고 잉크 번짐을 흉내 낸다.
 */
export default function KoreanSeal({ size = 96, label = '코리언클릭 국제교육원', center = '직인', color = '#C0392B', className = '' }) {
  const uid = useId().replace(/[:]/g, '');
  const topId = `seal-top-${uid}`;
  const bottomId = `seal-bottom-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label={`${label} ${center}`}
      data-testid="korean-seal"
      style={{ transform: 'rotate(-7deg)' }}
    >
      <defs>
        <path id={topId} d="M 60,60 m -44,0 a 44,44 0 1,1 88,0" fill="none" />
        <path id={bottomId} d="M 60,60 m -38,0 a 38,38 0 1,0 76,0" fill="none" />
        <filter id={`rough-${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" />
        </filter>
      </defs>
      <g filter={`url(#rough-${uid})`} fill={color} stroke={color}>
        <circle cx="60" cy="60" r="55" fill="none" strokeWidth="4.5" />
        <circle cx="60" cy="60" r="49.5" fill="none" strokeWidth="1.6" />
        <text fontSize="10.5" fontWeight="700" letterSpacing="1.1" stroke="none">
          <textPath href={`#${topId}`} startOffset="50%" textAnchor="middle">{label}</textPath>
        </text>
        <text fontSize="6.4" letterSpacing="2.4" stroke="none" opacity="0.92">
          <textPath href={`#${bottomId}`} startOffset="50%" textAnchor="middle">KOREANCLICK · EST. 2026</textPath>
        </text>
        <text x="60" y="63" textAnchor="middle" fontSize="20" fontWeight="800" stroke="none">{center}</text>
        <path d="M 38 74 h 44 M 38 79 h 44" strokeWidth="1.2" opacity="0.5" />
      </g>
    </svg>
  );
}
