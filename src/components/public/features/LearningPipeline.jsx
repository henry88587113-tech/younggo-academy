import React from 'react';
import { Upload, Gamepad2, UserRound, ClipboardCheck, Trophy, Building2 } from 'lucide-react';

const STEPS = [
  { num: 1, icon: Upload, title: '문제 등록', desc: '학원 문제 또는 CSV 등록', accent: 'blue' },
  { num: 2, icon: Gamepad2, title: '게임 학습', desc: '등록된 문제를 게임에 활용', accent: 'purple' },
  { num: 3, icon: UserRound, title: '학생 플레이', desc: '학생이 반복적으로 문제 풀이', accent: 'violet' },
  { num: 4, icon: ClipboardCheck, title: '결과 기록', desc: '정답 / 오답과 학습 결과 기록', accent: 'green' },
  { num: 5, icon: Trophy, title: '랭킹 / 통계', desc: '학생별 성과와 학습 현황 확인', accent: 'amber' },
  { num: 6, icon: Building2, title: '학원 운영', desc: '학생을 관리하고 운영 현황 확인', accent: 'indigo' },
];

const ACCENT = {
  blue: { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-600', ring: 'ring-blue-100', line: 'from-blue-300 to-purple-300' },
  purple: { bg: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-600', ring: 'ring-purple-100', line: 'from-purple-300 to-violet-300' },
  violet: { bg: 'bg-violet-500', light: 'bg-violet-50', text: 'text-violet-600', ring: 'ring-violet-100', line: 'from-violet-300 to-green-300' },
  green: { bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-600', ring: 'ring-green-100', line: 'from-green-300 to-amber-300' },
  amber: { bg: 'bg-amber-500', light: 'bg-amber-50', text: 'text-amber-600', ring: 'ring-amber-100', line: 'from-amber-300 to-indigo-300' },
  indigo: { bg: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-600', ring: 'ring-indigo-100', line: 'from-indigo-300 to-indigo-200' },
};

function StepCard({ step, isLast }) {
  const a = ACCENT[step.accent];
  const Icon = step.icon;
  return (
    <div className="flex flex-col items-center text-center w-full">
      <div className={`relative w-16 h-16 rounded-2xl ${a.light} ${a.ring} ring-4 flex items-center justify-center mb-3`}>
        <Icon className={`w-7 h-7 ${a.text}`} />
        <span className={`absolute -top-2 -right-2 w-5 h-5 rounded-full ${a.bg} text-white text-[10px] font-bold flex items-center justify-center`}>
          {step.num}
        </span>
      </div>
      <h4 className="font-bold text-slate-900 text-sm mb-1">{step.title}</h4>
      <p className="text-xs text-slate-500 leading-relaxed px-1">{step.desc}</p>
    </div>
  );
}

function StepCardMobile({ step }) {
  const a = ACCENT[step.accent];
  const Icon = step.icon;
  return (
    <div className="flex items-start gap-3.5 w-full">
      <div className="flex flex-col items-center flex-shrink-0">
        <div className={`relative w-14 h-14 rounded-2xl ${a.light} ${a.ring} ring-4 flex items-center justify-center`}>
          <Icon className={`w-6 h-6 ${a.text}`} />
          <span className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full ${a.bg} text-white text-[10px] font-bold flex items-center justify-center`}>
            {step.num}
          </span>
        </div>
      </div>
      <div className="pt-2.5 flex-1">
        <h4 className="font-bold text-slate-900 text-sm mb-0.5">{step.title}</h4>
        <p className="text-xs text-slate-500 leading-relaxed">{step.desc}</p>
      </div>
    </div>
  );
}

function MobileFlow() {
  return (
    <div className="lg:hidden space-y-0">
      {STEPS.map((step, i) => [
        <StepCardMobile key={`step-${step.num}`} step={step} />,
        i < STEPS.length - 1 && (
          <div key={`line-${step.num}`} className="ml-7 h-6 w-px bg-gradient-to-b from-slate-200 to-slate-100 my-0.5" />
        )
      ])}
    </div>
  );
}

function DesktopFlow() {
  return (
    <div className="hidden lg:block">
      <div className="relative">
        <div className="flex justify-between items-start gap-2">
          {STEPS.map((step, i) => [
            <div key={`step-${step.num}`} className="flex-1 min-w-0">
              <StepCard step={step} isLast={i === STEPS.length - 1} />
            </div>,
            i < STEPS.length - 1 && (
              <div key={`conn-${step.num}`} className="flex items-center pt-8 flex-shrink-0">
                <div className={`w-8 h-0.5 bg-gradient-to-r ${ACCENT[step.accent].line}`} />
                <div className={`w-2 h-2 rounded-full ${ACCENT[step.accent].bg}`} />
              </div>
            )
          ])}
        </div>
      </div>
    </div>
  );
}

export default function LearningPipeline() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12 lg:mb-16">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            학원 문제 하나가
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">학습 데이터</span>가 되기까지
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            PLAYON에서는 문제 등록부터 학생 학습과 결과 관리까지 하나의 흐름으로 이어집니다.
          </p>
        </div>

        <DesktopFlow />
        <MobileFlow />
      </div>
    </section>
  );
}