import React from 'react';
import { Building2, ArrowRight, Check, X, Database, Gamepad2, Timer, BarChart3 } from 'lucide-react';
import ChainNetwork from './ChainNetwork';

const BENEFITS = [
  { icon: Database, title: '학원별 독립 데이터', desc: '각 학원의 데이터가 독립적으로 관리됩니다' },
  { icon: Gamepad2, title: '학원 전용 게임 운영', desc: '학원마다 자체 게임 콘텐츠 운영' },
  { icon: Timer, title: '관리 시간 절감', desc: '통합 플랫폼으로 관리 업무 단축' },
  { icon: BarChart3, title: '통계 / 랭킹 자동화', desc: '학습 데이터를 자동으로 통계화' },
];

const PROBLEMS = [
  '여러 학원 관리가 복잡해요',
  '학생 데이터 관리가 어려워요',
  '콘텐츠 관리가 번거로워요',
  '통계와 성과 확인이 번거로워요',
];

const SOLUTIONS = [
  '하나의 플랫폼에서 여러 학원 관리',
  '학원별 데이터 분리',
  '콘텐츠를 한 곳에서 효율적으로 관리',
  '학습 / 통계 / 랭킹 확인',
];

export default function ChainPlatformSection() {
  return (
    <section className="bg-slate-50 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Headline */}
        <div className="text-center max-w-3xl mx-auto mb-10 lg:mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 text-violet-600 text-xs font-medium mb-4">
            <Building2 className="w-3.5 h-3.5" />
            멀티학원 체인 플랫폼
          </span>
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-slate-900 mb-4">
            하나의 플랫폼으로
            <br />
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">여러 학원</span>을 운영하세요
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            브랜딩부터 학생용 영어게임과 콘텐츠 관리까지,
            <br className="hidden sm:block" />
            본사는 전체를 통합 관리하고 각 학원은 독립적으로 운영합니다.
          </p>
        </div>

        {/* Hub-and-Spoke Network (A/B ← HQ → C/D) */}
        <div className="mb-16">
          <ChainNetwork />
        </div>

        {/* Benefits */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="bg-white rounded-xl border border-slate-200 p-5 text-center">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center mx-auto mb-3">
                  <Icon className="w-6 h-6 text-indigo-600" />
                </div>
                <h4 className="font-semibold text-slate-900 text-sm mb-1">{b.title}</h4>
                <p className="text-xs text-slate-500 leading-relaxed">{b.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Problem → Solution */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8">
          <h3 className="text-lg font-bold text-slate-900 text-center mb-8">이런 문제를 커버합니다</h3>
          <div className="flex flex-col lg:flex-row gap-6 items-center">
            {/* Problems */}
            <div className="flex-1 space-y-3 w-full">
              {PROBLEMS.map((p) => (
                <div key={p} className="flex items-center gap-2.5 bg-red-50 rounded-lg p-3">
                  <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                    <X className="w-4 h-4 text-red-500" />
                  </div>
                  <span className="text-sm text-slate-700">{p}</span>
                </div>
              ))}
            </div>
            {/* Arrow */}
            <div className="flex items-center justify-center py-2">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                <ArrowRight className="w-6 h-6 text-white rotate-90 lg:rotate-0" />
              </div>
            </div>
            {/* Solutions */}
            <div className="flex-1 space-y-3 w-full">
              {SOLUTIONS.map((s) => (
                <div key={s} className="flex items-center gap-2.5 bg-green-50 rounded-lg p-3">
                  <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <Check className="w-4 h-4 text-green-600" />
                  </div>
                  <span className="text-sm text-slate-700 font-medium">{s}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}