import React from 'react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import { FileText, Clock, Unlink, ClipboardList, Minus, Gamepad2, Users, BarChart3, Building2, Check, ArrowDown } from 'lucide-react';

const BEFORE_ITEMS = [
  { icon: FileText, text: '문제지를 따로 관리' },
  { icon: Clock, text: '학생에게 반복 암기 요구' },
  { icon: Unlink, text: '게임과 학원 운영이 분리' },
  { icon: ClipboardList, text: '학습 결과를 따로 확인' },
  { icon: Minus, text: '여러 학원 운영 시 관리가 분산' },
];

const PLAYON_FLOW = [
  { icon: FileText, label: '문제' },
  { icon: Gamepad2, label: '게임' },
  { icon: Users, label: '학생' },
  { icon: BarChart3, label: '결과' },
  { icon: Building2, label: '관리' },
];

const AFTER_ITEMS = [
  '학원 문제를 게임 학습에 활용',
  '학생이 게임으로 반복 학습',
  '학습 결과 자동 기록',
  '랭킹 / 통계로 결과 확인',
  '학원별 독립 운영',
  '본사에서 여러 학원 통합 관리',
];

function BeforePanel() {
  return (
    <div className="bg-slate-100 rounded-2xl border border-slate-200 p-6 lg:p-7 flex flex-col">
      <h3 className="font-bold text-slate-700 text-base mb-5">기존 운영</h3>
      <div className="space-y-3 flex-1">
        {BEFORE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.text} className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-slate-400" />
              </div>
              <span className="text-sm text-slate-500">{item.text}</span>
            </div>
          );
        })}
      </div>
      <div className="pt-4 border-t border-slate-200 text-center">
        <span className="text-xs text-slate-400">각각 따로 관리</span>
      </div>
    </div>
  );
}

function PlayonHub() {
  return (
    <div className="bg-gradient-to-br from-violet-600 to-purple-600 rounded-2xl p-6 lg:p-7 text-white shadow-xl flex flex-col">
      <div className="text-center mb-5">
        <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center mx-auto mb-2 overflow-hidden">
          <PlayonLogo size={32} compact showWordmark={false} />
        </div>
        <h3 className="font-bold text-white text-base">플레이온 PLAYON</h3>
      </div>
      <div className="flex-1">
        {PLAYON_FLOW.map((item, i) => {
          const Icon = item.icon;
          return (
            <div key={item.label}>
              <div className="flex items-center gap-3 bg-white/10 rounded-lg px-3 py-2">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <Icon className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-sm font-medium text-white">{item.label}</span>
              </div>
              {i < PLAYON_FLOW.length - 1 && (
                <div className="flex justify-center py-1">
                  <ArrowDown className="w-3 h-3 text-white/40" />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="text-center bg-white/10 rounded-lg p-3 mt-5">
        <p className="text-xs font-medium text-white">학습과 운영을<br />하나로 연결</p>
      </div>
    </div>
  );
}

function AfterPanel() {
  return (
    <div className="bg-white rounded-2xl border-2 border-green-200 p-6 lg:p-7 flex flex-col">
      <h3 className="font-bold text-slate-900 text-base mb-5">PLAYON 도입 후</h3>
      <div className="space-y-3 flex-1">
        {AFTER_ITEMS.map((item) => (
          <div key={item} className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0">
              <Check className="w-4 h-4 text-green-600" />
            </div>
            <span className="text-sm text-slate-700 font-medium">{item}</span>
          </div>
        ))}
      </div>
      <div className="pt-4 border-t border-green-100 text-center">
        <span className="text-xs text-green-600 font-medium">PLAYON으로 연결</span>
      </div>
    </div>
  );
}

export default function BeforeAfterSection() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            PLAYON을 도입하면
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">학습 운영이 이렇게 달라집니다</span>
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            게임 하나를 추가하는 것이 아니라,
            <br className="hidden sm:block" />
            문제 등록부터 학생 학습과 결과 관리까지 하나의 흐름으로 연결합니다.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-stretch">
          <BeforePanel />
          <PlayonHub />
          <AfterPanel />
        </div>
      </div>
    </section>
  );
}