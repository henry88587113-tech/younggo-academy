import React from 'react';
import { Smile, FileSpreadsheet, Building2, Rocket, Upload, Gamepad2, ClipboardCheck, Trophy, ArrowRight } from 'lucide-react';

const BENEFITS = [
  { icon: Smile, title: '학생 몰입도 향상', desc: '게임 요소를 활용해 학습 참여와 반복 학습을 유도' },
  { icon: FileSpreadsheet, title: '학원 맞춤 문제 운영', desc: '학원에서 사용하는 문제를 게임 학습에 활용' },
  { icon: Building2, title: '본사 / 지점 통합관리', desc: '본사는 전체 학원을 보고 각 학원은 자기 영역을 관리' },
  { icon: Rocket, title: '빠른 확장', desc: '새로운 학원이 추가되어도 동일한 플랫폼 구조로 운영' },
];

const FLOW = [
  { icon: Upload, title: '문제 등록', color: 'bg-blue-50 text-blue-600' },
  { icon: Gamepad2, title: '게임 학습', color: 'bg-violet-50 text-violet-600' },
  { icon: ClipboardCheck, title: '결과 기록', color: 'bg-green-50 text-green-600' },
  { icon: Trophy, title: '랭킹 / 통계', color: 'bg-amber-50 text-amber-600' },
];

export default function HeroBenefits() {
  return (
    <div>
      {/* Benefit cards */}
      <h3 className="text-lg font-bold text-slate-900 text-center mb-6">왜 학원이 플레이온을 선택할까요?</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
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
      {/* Learning flow */}
      <div className="bg-slate-50 rounded-2xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row items-center gap-6">
          <div className="lg:w-1/3 text-center lg:text-left">
            <h3 className="text-lg font-bold text-slate-900 mb-1">학습부터 성과까지,</h3>
            <h3 className="text-lg font-bold text-slate-900">한눈에 흐르는 과정</h3>
          </div>
          <div className="lg:w-2/3 flex items-center justify-between gap-1 flex-wrap">
            {FLOW.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="contents">
                  <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                    <div className={`w-12 h-12 lg:w-14 lg:h-14 rounded-xl ${step.color} flex items-center justify-center`}>
                      <Icon className="w-6 h-6 lg:w-7 lg:h-7" />
                    </div>
                    <span className="text-xs font-medium text-slate-700">{step.title}</span>
                  </div>
                  {i < FLOW.length - 1 && <ArrowRight className="w-5 h-5 text-slate-300 flex-shrink-0 hidden sm:block" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}