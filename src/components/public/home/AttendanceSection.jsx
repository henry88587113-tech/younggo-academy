import React from 'react';
import { CalendarCheck, GraduationCap, ShieldCheck, Check, Circle, ArrowRight } from 'lucide-react';

const BENEFITS = [
  {
    icon: CalendarCheck,
    title: '오늘의 학습 지정',
    desc: '반 또는 학생별로 오늘 완료해야 할 필수 학습을 설정합니다.',
  },
  {
    icon: GraduationCap,
    title: '실제 학습 완료 확인',
    desc: '단순 로그인이나 사이트 접속이 아니라 실제 학습 완료 결과를 기준으로 확인합니다.',
  },
  {
    icon: ShieldCheck,
    title: '자동 출석 + 관리자 제어',
    desc: '필수 학습을 모두 완료하면 자동으로 출석을 인정하고, 필요한 경우 학원에서 출석 상태를 확인하고 관리할 수 있습니다.',
  },
];

export default function AttendanceSection() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* LEFT */}
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-medium mb-5">
              <ShieldCheck className="w-3.5 h-3.5" />
              학습 완료형 출석관리
            </span>

            <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-slate-900 mb-4">
              로그인만으로는
              <br />
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                출석이 아닙니다.
              </span>
            </h2>

            <p className="text-base lg:text-lg font-medium text-slate-700 mb-4">
              오늘의 학습을 모두 완료해야
              <br className="sm:hidden" />
              출석으로 인정됩니다.
            </p>

            <p className="text-sm lg:text-base text-slate-500 leading-relaxed mb-3">
              PLAYON은 단순 접속 기록이 아니라 학원이 지정한 실제 학습 완료 결과를 기준으로
              학생의 출석을 관리합니다.
            </p>
            <p className="text-sm lg:text-base text-slate-500 leading-relaxed mb-8">
              학생은 해야 할 공부를 끝내고, 학원은 학습과 출석을 함께 관리합니다.
            </p>

            {/* Benefits */}
            <div className="space-y-5">
              {BENEFITS.map((b) => {
                const Icon = b.icon;
                return (
                  <div key={b.title} className="flex gap-3.5">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-indigo-50 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 mb-1">{b.title}</div>
                      <div className="text-sm text-slate-500 leading-relaxed">{b.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 비교 표현 */}
            <div className="mt-8 pt-6 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 text-xs">
                <div className="flex-1 min-w-0">
                  <div className="text-slate-400 font-medium mb-1.5">일반적인 단순 방식</div>
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="px-2 py-1 rounded-md bg-slate-100">로그인</span>
                    <ArrowRight className="w-3 h-3" />
                    <span className="px-2 py-1 rounded-md bg-slate-100">출석</span>
                  </div>
                </div>
                <div className="hidden sm:block w-px bg-slate-200" />
                <div className="flex-1 min-w-0">
                  <div className="text-indigo-600 font-medium mb-1.5">PLAYON</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
                    <span className="px-2 py-1 rounded-md bg-indigo-50 text-indigo-600">오늘의 학습</span>
                    <ArrowRight className="w-3 h-3 text-indigo-400" />
                    <span className="px-2 py-1 rounded-md bg-indigo-50 text-indigo-600">학습 완료</span>
                    <ArrowRight className="w-3 h-3 text-indigo-400" />
                    <span className="px-2 py-1 rounded-md bg-indigo-600 text-white">출석 인정</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT - Dashboard Mockup */}
          <div className="relative">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden">
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400 font-medium">오늘의 학습 출석</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">김민수 학생</div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-600 text-[11px] font-medium">
                  <Circle className="w-2 h-2 fill-amber-400 text-amber-400" />
                  학습 중
                </span>
              </div>

              {/* Progress */}
              <div className="px-5 py-4 border-b border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs text-slate-500 font-medium">오늘의 학습</div>
                  <div className="text-sm font-semibold text-slate-900">
                    2 <span className="text-slate-400 font-normal">/ 3</span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
                </div>
              </div>

              {/* Items */}
              <div className="px-5 py-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">영어 단어 타이핑</div>
                    <div className="text-[11px] text-emerald-600">완료</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">단어 뜻 고르기</div>
                    <div className="text-[11px] text-emerald-600">완료</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full border-2 border-slate-200 flex items-center justify-center shrink-0">
                    <Circle className="w-2.5 h-2.5 text-slate-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-400">문장 학습</div>
                    <div className="text-[11px] text-slate-400">미완료</div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-4 bg-slate-50 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-slate-500 leading-relaxed pr-3">
                    모든 필수 학습을 완료하면
                    <br />
                    자동으로 출석이 인정됩니다.
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-400 text-[11px] font-medium whitespace-nowrap">
                    2 / 3 완료
                  </span>
                </div>
              </div>
            </div>

            {/* 완료 상태 예시 badge */}
            <div className="absolute -bottom-4 -right-2 sm:right-4 rounded-xl border border-emerald-200 bg-white shadow-md px-3.5 py-2.5 flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-emerald-50 flex items-center justify-center">
                <Check className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] text-slate-400 font-medium">3 / 3 완료 시</div>
                <div className="text-xs font-semibold text-emerald-600">출석 인정</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}