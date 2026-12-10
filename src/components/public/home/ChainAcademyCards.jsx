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
  blue: { border: 'border-blue-200', icon: 'bg-blue-500', badge: 'bg-blue-100 text-blue-700' },
  green: { border: 'border-green-200', icon: 'bg-green-500', badge: 'bg-green-100 text-green-700' },
  orange: { border: 'border-orange-200', icon: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700' },
  purple: { border: 'border-purple-200', icon: 'bg-purple-500', badge: 'bg-purple-100 text-purple-700' },
};

export default function ChainAcademyCards() {
  return (
    <div className="relative">
      {/* HQ Dashboard */}
      <div className="mx-auto max-w-md">
        <ChainHQDashboard />
      </div>

      {/* Connection lines (desktop) */}
      <div className="hidden md:block relative h-12 mt-2">
        <div className="absolute left-1/2 -translate-x-1/2 top-0 h-1/2 w-px bg-indigo-200" />
        <div className="absolute top-1/2 left-[12.5%] right-[12.5%] h-px bg-indigo-200" />
        <div className="absolute top-1/2 left-[12.5%] h-1/2 w-px bg-indigo-200" />
        <div className="absolute top-1/2 left-[37.5%] h-1/2 w-px bg-indigo-200" />
        <div className="absolute top-1/2 left-[62.5%] h-1/2 w-px bg-indigo-200" />
        <div className="absolute top-1/2 left-[87.5%] h-1/2 w-px bg-indigo-200" />
        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 w-2 h-2 rounded-full bg-indigo-300" />
        <div className="absolute left-[12.5%] -translate-x-1/2 top-1/2 w-2 h-2 rounded-full bg-indigo-300" />
        <div className="absolute left-[37.5%] -translate-x-1/2 top-1/2 w-2 h-2 rounded-full bg-indigo-300" />
        <div className="absolute left-[62.5%] -translate-x-1/2 top-1/2 w-2 h-2 rounded-full bg-indigo-300" />
        <div className="absolute left-[87.5%] -translate-x-1/2 top-1/2 w-2 h-2 rounded-full bg-indigo-300" />
      </div>

      {/* Connection line (mobile) */}
      <div className="md:hidden h-8 flex items-center justify-center">
        <div className="w-px h-full bg-indigo-200" />
      </div>

      {/* Academy cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
        {ACADEMIES.map((academy) => {
          const colors = COLOR_MAP[academy.color];
          return (
            <div key={academy.name} className={`bg-white rounded-xl border ${colors.border} p-4`}>
              <div className={`w-10 h-10 rounded-lg ${colors.icon} flex items-center justify-center mb-2`}>
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm mb-1">{academy.name}</h4>
              <div className="flex items-center gap-1 mb-2">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-600">학생 {academy.students}명</span>
              </div>
              <div className="space-y-1">
                {academy.games.map((game, i) => (
                  <div key={i} className={`flex items-center gap-1 ${colors.badge} rounded px-1.5 py-0.5`}>
                    <Gamepad2 className="w-3 h-3" />
                    <span className="text-[10px] font-medium">{game}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}