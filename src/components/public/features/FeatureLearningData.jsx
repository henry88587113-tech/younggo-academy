import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import { Users, ClipboardList, TrendingUp, BarChart3, Trophy, ClipboardCheck } from 'lucide-react';

const STATS = [
  { label: '오늘 학습 학생', value: '128명', icon: Users, color: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-600' },
  { label: '오늘 문제 풀이', value: '2,418건', icon: ClipboardList, color: 'bg-violet-500', light: 'bg-violet-50', text: 'text-violet-600' },
  { label: '평균 정답률', value: '87%', icon: TrendingUp, color: 'bg-green-500', light: 'bg-green-50', text: 'text-green-600' },
];

const TREND = [40, 55, 45, 70, 65, 85, 75, 90, 80, 95];

const RANKING = [
  { rank: 1, name: '김지훈', score: '2,840', avatar: '김' },
  { rank: 2, name: '이서연', score: '2,650', avatar: '이' },
  { rank: 3, name: '박민준', score: '2,420', avatar: '박' },
];

const ACTIVITY = [
  { name: '김지훈', action: '단어 타이핑', score: '+120' },
  { name: '이서연', action: '문장 배열', score: '+95' },
  { name: '박민준', action: '단어 타이핑', score: '+110' },
];

const POINTS = [
  { icon: BarChart3, title: '학습량', desc: '학생별 학습량과 참여 현황 확인', color: { light: 'bg-indigo-50', text: 'text-indigo-600' } },
  { icon: ClipboardCheck, title: '정답 / 오답', desc: '문제별 정답률과 오답 분석', color: { light: 'bg-violet-50', text: 'text-violet-600' } },
  { icon: Trophy, title: '랭킹 / 통계', desc: '학생별 랭킹과 학원 통계 제공', color: { light: 'bg-amber-50', text: 'text-amber-600' } },
];

function DashboardMockup() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
      <div className="flex">
        {/* Sidebar */}
        <div className="w-10 sm:w-12 bg-slate-900 p-2 flex flex-col items-center gap-2 flex-shrink-0">
          <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center overflow-hidden">
            <PlayonLogo size={18} compact showWordmark={false} />
          </div>
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
          <div className="w-5 h-5 rounded bg-slate-700" />
        </div>
        {/* Main */}
        <div className="flex-1 p-3 sm:p-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs sm:text-sm font-bold text-slate-700">학원 학습 현황</span>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] sm:text-xs text-slate-400">실시간</span>
            </div>
          </div>
          {/* Stat Cards */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            {STATS.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className={`${s.light} rounded-lg p-2.5`}>
                  <div className={`w-7 h-7 rounded-lg ${s.color} flex items-center justify-center mb-1.5`}>
                    <Icon className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400 mb-0.5">{s.label}</div>
                  <div className="text-sm sm:text-base font-bold text-slate-900">{s.value}</div>
                </div>
              );
            })}
          </div>
          {/* Chart + Ranking */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 mb-1.5">학습 추이</div>
              <div className="flex items-end gap-0.5 h-16">
                {TREND.map((h, i) => (
                  <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-indigo-500 to-violet-400" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-400 mb-1.5">랭킹</div>
              <div className="space-y-1.5">
                {RANKING.map((r) => (
                  <div key={r.rank} className="flex items-center gap-1.5">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white ${r.rank === 1 ? 'bg-amber-400' : r.rank === 2 ? 'bg-slate-400' : 'bg-orange-400'}`}>
                      {r.rank}
                    </div>
                    <div className="w-4 h-4 rounded-full bg-indigo-100 flex items-center justify-center text-[7px] font-medium text-indigo-600">
                      {r.avatar}
                    </div>
                    <span className="text-[9px] sm:text-[10px] text-slate-600 font-medium flex-1 truncate">{r.name}</span>
                    <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium">{r.score}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* Recent Activity */}
          <div className="bg-slate-50 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400 mb-1.5">최근 학습</div>
            <div className="space-y-1">
              {ACTIVITY.map((a, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-indigo-100 flex items-center justify-center text-[7px] font-medium text-indigo-600">
                    {a.name[0]}
                  </div>
                  <span className="text-[9px] sm:text-[10px] text-slate-600 flex-1">{a.name} · {a.action}</span>
                  <span className="text-[9px] sm:text-[10px] text-green-600 font-medium">{a.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FeatureLearningData() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            누가 공부했고,
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">어디서 막혔는지</span> 확인합니다
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            학생의 게임 플레이가 단순히 끝나는 것이 아니라
            <br className="hidden sm:block" />
            학습 결과로 기록됩니다.
          </p>
        </div>
        <DashboardMockup />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
          {POINTS.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="bg-white rounded-xl border border-slate-200 p-5 text-center">
                <div className={`w-10 h-10 rounded-xl ${p.color.light} flex items-center justify-center mx-auto mb-3`}>
                  <Icon className={`w-5 h-5 ${p.color.text}`} />
                </div>
                <h4 className="font-semibold text-slate-900 text-sm mb-1">{p.title}</h4>
                <p className="text-xs text-slate-500 leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}