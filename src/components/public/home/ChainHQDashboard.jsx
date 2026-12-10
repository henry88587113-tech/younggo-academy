import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';

const STATS = [
  { label: '전체 학원', value: '12', suffix: '개' },
  { label: '전체 학생', value: '1,248', suffix: '명' },
  { label: '오늘 접속', value: '362', suffix: '명' },
  { label: '전체 문제 풀이', value: '28,451', suffix: '건' },
];

const TREND = [30, 45, 40, 55, 50, 70, 65, 80, 75, 85, 90, 95];

const GAME_TYPES = [
  { name: '단어 타이핑', percent: 35, color: 'bg-indigo-500' },
  { name: '문장 배열', percent: 25, color: 'bg-violet-500' },
  { name: '듣기 게임', percent: 20, color: 'bg-blue-400' },
  { name: '기타', percent: 20, color: 'bg-slate-300' },
];

export default function ChainHQDashboard() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center overflow-hidden">
            <PlayonLogo size={18} compact showWordmark={false} />
          </div>
          <div>
            <div className="text-white text-xs font-bold">PLAYON</div>
            <div className="text-slate-400 text-[10px]">플레이온 본사 Dashboard</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-slate-400 text-[10px]">실시간</span>
        </div>
      </div>
      {/* Stats */}
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 mb-4">
          {STATS.map((s) => (
            <div key={s.label} className="bg-slate-50 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 mb-0.5">{s.label}</div>
              <div className="text-sm font-bold text-slate-900">
                {s.value}<span className="text-[10px] font-medium text-slate-400 ml-0.5">{s.suffix}</span>
              </div>
            </div>
          ))}
        </div>
        {/* Charts */}
        <div className="grid grid-cols-2 gap-2">
          {/* Line chart */}
          <div className="bg-slate-50 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400 mb-2">전체 통계</div>
            <div className="flex items-end gap-0.5 h-16">
              {TREND.map((h, i) => (
                <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-indigo-500 to-violet-400" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          {/* Donut chart */}
          <div className="bg-slate-50 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400 mb-2">게임 유형 비율</div>
            <div className="flex items-center gap-2">
              <div className="relative w-14 h-14 flex-shrink-0">
                <div className="w-full h-full rounded-full" style={{ background: 'conic-gradient(#6366f1 0% 35%, #8b5cf6 35% 60%, #60a5fa 60% 80%, #cbd5e1 80% 100%)' }} />
                <div className="absolute inset-2 bg-white rounded-full" />
              </div>
              <div className="space-y-1">
                {GAME_TYPES.map((g) => (
                  <div key={g.name} className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-sm ${g.color}`} />
                    <span className="text-[9px] text-slate-600">{g.name}</span>
                    <span className="text-[9px] text-slate-400 font-medium">{g.percent}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}