// 2026-12-26 🐣 플레이온 자체 제작 안내 캐릭터 — 학사모를 쓴 노란 병아리 (저작권 안전 · 인라인 SVG)
// 배틀링고 TutorialMascot.jsx 와 같은 그림이다. 외부 이미지·아이콘을 쓰지 않는다.
export default function TutorialMascot({ className = "", style }) {
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="playonTutMascotBody" cx="42%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#FFF6B8" />
          <stop offset="55%" stopColor="#FFD84D" />
          <stop offset="100%" stopColor="#F5A623" />
        </radialGradient>
        <linearGradient id="playonTutMascotCap" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#33457A" />
          <stop offset="100%" stopColor="#151D3B" />
        </linearGradient>
      </defs>
      <ellipse cx="43" cy="109" rx="10" ry="5" fill="#F08A1C" />
      <ellipse cx="77" cy="109" rx="10" ry="5" fill="#F08A1C" />
      <ellipse cx="60" cy="78" rx="36" ry="31" fill="url(#playonTutMascotBody)" stroke="#C97A12" strokeWidth="2.5" />
      <ellipse cx="60" cy="88" rx="21" ry="16" fill="#FFF6C9" opacity="0.85" />
      <ellipse cx="25" cy="82" rx="9" ry="14" fill="#FFC93C" stroke="#C97A12" strokeWidth="2.5" transform="rotate(18 25 82)" />
      <ellipse cx="95" cy="82" rx="9" ry="14" fill="#FFC93C" stroke="#C97A12" strokeWidth="2.5" transform="rotate(-18 95 82)" />
      <circle cx="37" cy="84" r="6.5" fill="#FF8FA3" opacity="0.6" />
      <circle cx="83" cy="84" r="6.5" fill="#FF8FA3" opacity="0.6" />
      <circle cx="46" cy="73" r="7.5" fill="#2A1A08" />
      <circle cx="74" cy="73" r="7.5" fill="#2A1A08" />
      <circle cx="48.6" cy="70.4" r="2.6" fill="#FFFFFF" />
      <circle cx="76.6" cy="70.4" r="2.6" fill="#FFFFFF" />
      <path d="M53 83 Q60 89 67 83 Q60 96 53 83 Z" fill="#F97316" stroke="#B45309" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14 40 L60 24 L106 40 L60 56 Z" fill="url(#playonTutMascotCap)" stroke="#0D1326" strokeWidth="2" strokeLinejoin="round" />
      <rect x="44" y="46" width="32" height="14" rx="5" fill="#202B52" stroke="#0D1326" strokeWidth="2" />
      <path d="M100 42 Q104 52 99 58" fill="none" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="99" cy="60" r="3.8" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
      <path d="M18 20 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z" fill="#FFFFFF" opacity="0.9" />
    </svg>
  );
}
