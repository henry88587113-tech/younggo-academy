import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';

const STATS = [
  { label: '학생 수', value: '1,245' },
  { label: '문제 풀이', value: '32,540' },
  { label: '평균 정답률', value: '87%' },
  { label: '학습 참여도', value: '4.8' },
];

const RANKING = [
  { rank: 1, name: '김지훈', score: '2,840', avatar: '김' },
  { rank: 2, name: '이서연', score: '2,650', avatar: '이' },
  { rank: 3, name: '박민준', score: '2,420', avatar: '박' },
];

const TREND = [40, 55, 45, 70, 65, 85, 75, 90, 80, 95];

export default function HeroDashboard() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex">
        {/* Sidebar */}
        <div className="w-12 bg-slate-900 p-2 flex flex-col items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center overflow-hidden">
            <PlayonLogo size={18} compact showWordmark={false} />
          </div>
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
        </div>
        {/* Main */}
        <div className="flex-1 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-700">PLAYON</span>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[8px] text-slate-400">LIVE</span>
            </div>
          </div>
          {/* Stats */}
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {STATS.map((s) => (
              <div key={s.label} className="bg-slate-50 rounded-lg p-1.5">
                <div className="text-[8px] text-slate-400 mb-0.5">{s.label}</div>
                <div className="text-xs font-bold text-slate-900">{s.value}</div>
              </div>
            ))}
          </div>
          {/* Chart + Ranking */}
          <div className="flex gap-1.5">
            <div className="flex-1 bg-slate-50 rounded-lg p-1.5">
              <div className="text-[8px] text-slate-400 mb-1">학습 추이</div>
              <div className="flex items-end gap-0.5 h-10">
                {TREND.map((h, i) => (
                  <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-indigo-500 to-violet-400" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <div className="w-16 bg-slate-50 rounded-lg p-1.5">
              <div className="text-[8px] text-slate-400 mb-1">랭킹</div>
              <div className="space-y-1">
                {RANKING.map((r) => (
                  <div key={r.rank} className="flex items-center gap-1">
                    <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-bold text-white ${r.rank === 1 ? 'bg-amber-400' : r.rank === 2 ? 'bg-slate-400' : 'bg-orange-400'}`}>
                      {r.rank}
                    </div>
                    <div className="w-3.5 h-3.5 rounded-full bg-indigo-100 flex items-center justify-center text-[7px] font-medium text-indigo-600">
                      {r.avatar}
                    </div>
                    <span className="text-[7px] text-slate-600 font-medium">{r.score}</span>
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