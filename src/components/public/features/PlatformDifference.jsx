import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import { Gamepad2, FileText, Users, Trophy, BarChart3, Building2, Check, MonitorPlay } from 'lucide-react';

const NORMAL_POINTS = [
  '정해진 콘텐츠 중심',
  '플레이 자체가 중심',
  '학원 운영과 별도',
  '학습 결과 활용 범위가 제한적',
];

const PLAYON_FLOW = [
  { icon: FileText, label: '학원 문제' },
  { icon: Gamepad2, label: '게임 학습' },
  { icon: Users, label: '학생' },
  { icon: BarChart3, label: '결과 기록' },
  { icon: Trophy, label: '랭킹 / 통계' },
  { icon: Building2, label: '학원 관리' },
];

const PLAYON_POINTS = [
  '학원 자체 문제 활용',
  '게임 학습과 학생 관리 연결',
  '학습 결과 기록',
  '랭킹 / 통계 활용',
  '학원별 독립 운영',
  '본사에서 여러 학원 관리',
];

function NormalPanel() {
  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 lg:p-7 h-full">
      <div className="flex items-center gap-2 mb-5">
        <div className="w-9 h-9 rounded-lg bg-slate-200 flex items-center justify-center">
          <MonitorPlay className="w-5 h-5 text-slate-500" />
        </div>
        <h3 className="font-bold text-slate-600 text-lg">일반적인 학습게임</h3>
      </div>
      {/* Short flow */}
      <div className="flex flex-col items-center mb-6 py-2">
        <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-sm mb-2">
          <Gamepad2 className="w-7 h-7 text-slate-400" />
        </div>
        <div className="w-px h-5 bg-slate-200" />
        <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-4 py-2 shadow-sm">
          <span className="text-xs font-medium text-slate-500">게임 플레이</span>
        </div>
        <div className="w-px h-5 bg-slate-200" />
        <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 px-4 py-2 shadow-sm">
          <span className="text-xs font-medium text-slate-400">게임 종료</span>
        </div>
      </div>
      {/* Points */}
      <ul className="space-y-2.5">
        {NORMAL_POINTS.map((p) => (
          <li key={p} className="flex items-center gap-2 text-sm text-slate-500">
            <div className="w-1 h-1 rounded-full bg-slate-300 flex-shrink-0" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlayonPanel() {
  return (
    <div className="relative bg-gradient-to-br from-violet-600 to-purple-600 rounded-2xl p-6 lg:p-7 h-full overflow-hidden">
      <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full blur-2xl" />
      <div className="relative">
        <div className="flex items-center gap-2 mb-5">
          <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center overflow-hidden">
            <PlayonLogo size={22} compact showWordmark={false} />
          </div>
          <h3 className="font-bold text-white text-lg">PLAYON</h3>
          <span className="ml-auto text-[10px] font-medium text-violet-200 bg-white/10 px-2 py-1 rounded-full">학습 운영 플랫폼</span>
        </div>

        {/* Long flow */}
        <div className="flex flex-col items-center mb-6 py-2">
          {PLAYON_FLOW.map((step, i) => {
            const Icon = step.icon;
            return [
              <div key={`step-${step.label}`} className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-lg px-3.5 py-2 border border-white/15">
                <Icon className="w-4 h-4 text-white" />
                <span className="text-xs font-medium text-white">{step.label}</span>
              </div>,
              i < PLAYON_FLOW.length - 1 && (
                <div key={`line-${step.label}`} className="w-px h-3.5 bg-white/25" />
              )
            ];
          })}
          {/* 본사 통합관리 */}
          <div className="w-px h-3.5 bg-white/25" />
          <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-lg px-3.5 py-2 border border-white/25">
            <Building2 className="w-4 h-4 text-white" />
            <span className="text-xs font-bold text-white">본사 통합관리</span>
          </div>
        </div>

        {/* Points */}
        <ul className="space-y-2.5">
          {PLAYON_POINTS.map((p) => (
            <li key={p} className="flex items-center gap-2 text-sm text-white/90">
              <div className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <Check className="w-2.5 h-2.5 text-white" />
              </div>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function PlatformDifference() {
  return (
    <section className="bg-slate-50 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            게임은 시작일 뿐입니다.
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            일반적인 학습게임과 PLAYON은 구조부터 다릅니다.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-5 lg:gap-6 items-stretch">
          <NormalPanel />
          <PlayonPanel />
        </div>
      </div>
    </section>
  );
}