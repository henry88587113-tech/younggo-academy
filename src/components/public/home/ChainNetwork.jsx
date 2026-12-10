import React from 'react';
import { GraduationCap, Users, Gamepad2 } from 'lucide-react';
import ChainHQDashboard from './ChainHQDashboard';

const ACADEMIES = [
  { name: 'A학원', students: '312', color: 'blue', games: ['단어 타이핑', '문장 배열'] },
  { name: 'B학원', students: '278', color: 'green', games: ['단어 타이핑', '듣기 게임'] },
  { name: 'C학원', students: '198', color: 'orange', games: ['문장 배열', '단어 타이핑'] },
  { name: 'D학원', students: '460', color: 'purple', games: ['듣기 게임', '문장 배열'] },
];

const COLOR_MAP = {
  blue: { border: 'border-blue-200', icon: 'bg-blue-500', badge: 'bg-blue-100 text-blue-700', ring: 'text-blue-300', dot: 'bg-blue-400' },
  green: { border: 'border-green-200', icon: 'bg-green-500', badge: 'bg-green-100 text-green-700', ring: 'text-green-300', dot: 'bg-green-400' },
  orange: { border: 'border-orange-200', icon: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700', ring: 'text-orange-300', dot: 'bg-orange-400' },
  purple: { border: 'border-purple-200', icon: 'bg-purple-500', badge: 'bg-purple-100 text-purple-700', ring: 'text-purple-300', dot: 'bg-purple-400' },
};

function AcademyCard({ academy, compact = false }) {
  const colors = COLOR_MAP[academy.color];
  return (
    <div className={`bg-white rounded-xl border-2 ${colors.border} p-3 lg:p-4 shadow-sm`}>
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-9 h-9 rounded-lg ${colors.icon} flex items-center justify-center flex-shrink-0`}>
          <GraduationCap className="w-4 h-4 text-white" />
        </div>
        <h4 className="font-bold text-slate-900 text-sm">{academy.name}</h4>
      </div>
      <div className="flex items-center gap-1 mb-2">
        <Users className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-xs text-slate-600">학생 {academy.students}명</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {academy.games.map((game, i) => (
          <div key={i} className={`flex items-center gap-0.5 ${colors.badge} rounded px-1.5 py-0.5`}>
            <Gamepad2 className="w-2.5 h-2.5" />
            <span className="text-[9px] font-medium">{game}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Desktop Hub-and-Spoke: A/B 좌측, HQ 중앙, C/D 우측
function HubAndSpokeDesktop() {
  const aColors = COLOR_MAP.blue;
  const bColors = COLOR_MAP.green;
  const cColors = COLOR_MAP.orange;
  const dColors = COLOR_MAP.purple;

  return (
    <div className="hidden lg:block relative max-w-5xl mx-auto">
      {/* 3-column layout: left academies | HQ center | right academies */}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-0 items-center">
        {/* Left: A (top) + B (bottom) */}
        <div className="flex flex-col gap-16 lg:gap-24 pr-4">
          <div className="flex justify-end max-w-[180px] ml-auto">
            <AcademyCard academy={ACADEMIES[0]} />
          </div>
          <div className="flex justify-end max-w-[180px] ml-auto">
            <AcademyCard academy={ACADEMIES[1]} />
          </div>
        </div>

        {/* Center: HQ Dashboard */}
        <div className="w-[360px] flex-shrink-0 z-10">
          <ChainHQDashboard />
        </div>

        {/* Right: C (top) + D (bottom) */}
        <div className="flex flex-col gap-16 lg:gap-24 pl-4">
          <div className="flex justify-start max-w-[180px]">
            <AcademyCard academy={ACADEMIES[2]} />
          </div>
          <div className="flex justify-start max-w-[180px]">
            <AcademyCard academy={ACADEMIES[3]} />
          </div>
        </div>
      </div>

      {/* Connection lines (SVG overlay) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }} preserveAspectRatio="none">
        {/* A → HQ: left-top to center-left */}
        <line x1="22%" y1="20%" x2="38%" y2="50%" stroke="#93c5fd" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="22%" cy="20%" r="3" fill="#60a5fa" />
        <circle cx="38%" cy="50%" r="3" fill="#60a5fa" />

        {/* B → HQ: left-bottom to center-left */}
        <line x1="22%" y1="80%" x2="38%" y2="50%" stroke="#86efac" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="22%" cy="80%" r="3" fill="#4ade80" />
        <circle cx="38%" cy="50%" r="3" fill="#4ade80" />

        {/* C → HQ: right-top to center-right */}
        <line x1="78%" y1="20%" x2="62%" y2="50%" stroke="#fdba74" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="78%" cy="20%" r="3" fill="#fb923c" />
        <circle cx="62%" cy="50%" r="3" fill="#fb923c" />

        {/* D → HQ: right-bottom to center-right */}
        <line x1="78%" y1="80%" x2="62%" y2="50%" stroke="#d8b4fe" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="78%" cy="80%" r="3" fill="#c084fc" />
        <circle cx="62%" cy="50%" r="3" fill="#c084fc" />
      </svg>
    </div>
  );
}

// Tablet: HQ + 2x2 academy grid
function HubAndSpokeTablet() {
  return (
    <div className="hidden md:block lg:hidden">
      <div className="flex justify-center mb-6">
        <div className="w-full max-w-sm">
          <ChainHQDashboard />
        </div>
      </div>
      <div className="flex justify-center mb-6">
        <div className="w-px h-8 bg-indigo-200" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {ACADEMIES.map((academy) => (
          <AcademyCard key={academy.name} academy={academy} />
        ))}
      </div>
    </div>
  );
}

// Mobile: vertical stack
function HubAndSpokeMobile() {
  return (
    <div className="md:hidden">
      <div className="flex justify-center mb-4">
        <div className="w-full max-w-sm">
          <ChainHQDashboard />
        </div>
      </div>
      <div className="flex justify-center mb-4">
        <div className="w-px h-6 bg-indigo-200" />
      </div>
      <div className="grid grid-cols-1 gap-3">
        {ACADEMIES.map((academy) => (
          <AcademyCard key={academy.name} academy={academy} />
        ))}
      </div>
    </div>
  );
}

export default function ChainNetwork() {
  return (
    <div>
      <HubAndSpokeDesktop />
      <HubAndSpokeTablet />
      <HubAndSpokeMobile />
    </div>
  );
}