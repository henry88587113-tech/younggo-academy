import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, FileText, Gamepad2, Users, ClipboardCheck, Trophy, BarChart3, Building2, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

const FLOW = [
  { icon: FileText, label: '학원 문제', color: 'bg-blue-500' },
  { icon: Gamepad2, label: '게임 학습', color: 'bg-violet-500' },
  { icon: Users, label: '학생 플레이', color: 'bg-purple-500' },
  { icon: ClipboardCheck, label: '학습 결과', color: 'bg-green-500' },
  { icon: Trophy, label: '랭킹 / 통계', color: 'bg-amber-500' },
];

function PlatformPanel() {
  return (
    <div className="relative bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden">
            <PlayonLogo size={18} compact showWordmark={false} />
          </div>
          <span className="text-sm font-bold text-slate-800 tracking-tight">PLAYON</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-medium text-slate-400">학습 운영 플랫폼</span>
        </div>
      </div>

      {/* Flow */}
      <div className="px-5 py-5">
        <div className="space-y-0.5">
          {FLOW.map((step, i) => {
            const Icon = step.icon;
            return [
              <div key={`step-${step.label}`} className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl ${step.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">{step.label}</span>
                  <span className="text-[10px] text-slate-300 font-medium">STEP {i + 1}</span>
                </div>
              </div>,
              i < FLOW.length - 1 && (
                <div key={`line-${step.label}`} className="ml-[18px] h-4 w-px bg-gradient-to-b from-slate-200 to-slate-100" />
              )
            ];
          })}
        </div>
      </div>

      {/* Connection to 관리 / 본사 */}
      <div className="px-5 pb-5">
        <div className="flex items-center gap-1.5 mb-2">
          <div className="flex-1 h-px bg-slate-100" />
          <span className="text-[10px] font-medium text-slate-300">연결</span>
          <div className="flex-1 h-px bg-slate-100" />
        </div>
        <div className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2.5 border border-slate-100">
            <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-700">학원 관리자</div>
              <div className="text-[9px] text-slate-400">학생 · 문제 · 통계</div>
            </div>
          </div>
          <div className="flex-1 flex items-center gap-2 bg-violet-50 rounded-lg px-3 py-2.5 border border-violet-100">
            <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center">
              <BarChart3 className="w-3.5 h-3.5 text-violet-600" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-slate-700">본사</div>
              <div className="text-[9px] text-slate-400">여러 학원 통합</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FeaturesHero() {
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="absolute -top-24 right-0 w-80 h-80 bg-violet-50 rounded-full blur-3xl opacity-40" />
      <div className="absolute top-32 -left-20 w-72 h-72 bg-indigo-50 rounded-full blur-3xl opacity-30" />

      <div className="relative max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="flex flex-col lg:flex-row gap-10 lg:gap-12 items-center">
          {/* Left: Message — 42% */}
          <div className="lg:w-[42%] lg:flex-shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 text-violet-600 text-xs font-medium mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              PLAYON PLATFORM · 학원 전용 게임 기반 학습 플랫폼
            </span>
            <h1 className="font-bold tracking-tight leading-tight text-slate-900 text-3xl lg:text-[2.5rem] xl:text-[2.8rem] lg:leading-[1.15] mb-5">
              게임만 제공하는 사이트가 아닙니다.
              <br />
              학원의{' '}
              <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
                학습과 운영을 연결합니다
              </span>
            </h1>
            <p className="text-sm lg:text-base text-slate-500 leading-relaxed mb-7 max-w-md">
              학원에서 사용하는 문제를 게임 학습으로 바꾸고,
              <br className="hidden sm:block" />
              학생의 학습 결과를 기록하여 학원 관리와 본사 운영까지 연결합니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button asChild size="lg" className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 shadow-lg shadow-violet-200">
                <Link to="/demo">
                  <Play className="w-4 h-4 mr-2" />
                  게임 체험하기
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50">
                <Link to="/contact">
                  <ArrowRight className="w-4 h-4 mr-2" />
                  도입 문의하기
                </Link>
              </Button>
            </div>
          </div>

          {/* Right: Platform Visual — 58% */}
          <div className="lg:w-[58%] lg:flex-1 lg:min-w-0">
            <PlatformPanel />
          </div>
        </div>
      </div>
    </section>
  );
}