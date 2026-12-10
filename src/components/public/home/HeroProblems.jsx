import React from 'react';
import { XCircle, Coffee, Brain, Clock, Hash, Monitor, FileText, FolderOpen } from 'lucide-react';

const PROBLEMS = [
  { title: '낮은 집중력', desc: '학생들의 집중 시간이 짧고 금방 흥미를 잃습니다.' },
  { title: '반복 암기 어려움', desc: '단순 암기 중심 학습은 오래 지속하기 어렵습니다.' },
  { title: '문제 관리 번거로움', desc: '문제 제작, 배포, 학습 결과 확인까지 관리할 것이 많습니다.' },
];

// 각 문제별 illustration (icon 조합 + 색상)
const ILLUSTRATIONS = [
  // 낮은 집중력: coffee + clock + dim person (soft orange)
  {
    bg: 'bg-orange-50',
    accent: 'text-orange-400',
    badge: 'bg-orange-100 text-orange-600',
    render: () => (
      <div className="relative w-12 h-12">
        <Clock className="w-7 h-7 text-orange-400 absolute top-0 right-0" />
        <Coffee className="w-6 h-6 text-orange-300 absolute bottom-1 left-0" />
        <div className="absolute bottom-0 left-4 w-2 h-2 rounded-full bg-orange-200" />
      </div>
    ),
  },
  // 반복 암기 어려움: brain + hash + tired (soft purple)
  {
    bg: 'bg-violet-50',
    accent: 'text-violet-400',
    badge: 'bg-violet-100 text-violet-600',
    render: () => (
      <div className="relative w-12 h-12">
        <Brain className="w-7 h-7 text-violet-400 absolute top-0 left-1" />
        <Hash className="w-4 h-4 text-violet-300 absolute top-1 right-0" />
        <div className="absolute bottom-0 left-2 w-6 h-1.5 rounded-full bg-violet-200" />
      </div>
    ),
  },
  // 문제 관리 번거로움: laptop + docs + folder (soft blue)
  {
    bg: 'bg-blue-50',
    accent: 'text-blue-400',
    badge: 'bg-blue-100 text-blue-600',
    render: () => (
      <div className="relative w-12 h-12">
        <Monitor className="w-6 h-6 text-blue-400 absolute bottom-0 left-0" />
        <FileText className="w-5 h-5 text-blue-300 absolute top-0 right-1" />
        <FolderOpen className="w-4 h-4 text-blue-300 absolute top-1 left-0" />
      </div>
    ),
  },
];

export default function HeroProblems() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:p-6">
      <h3 className="text-base font-bold text-slate-900 mb-4">학원이 겪는 현실적인 고민들</h3>
      <div className="space-y-4">
        {PROBLEMS.map((p, i) => {
          const Illustration = ILLUSTRATIONS[i].render;
          return (
            <div key={p.title} className={`flex gap-3 items-start ${i < PROBLEMS.length - 1 ? 'pb-4 border-b border-slate-100' : ''}`}>
              <div className="flex-shrink-0">
                <div className="w-7 h-7 rounded-full bg-red-50 flex items-center justify-center">
                  <XCircle className="w-4 h-4 text-red-500" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-slate-900 text-sm mb-0.5">{p.title}</h4>
                <p className="text-xs text-slate-500 leading-relaxed">{p.desc}</p>
              </div>
              <div className="flex-shrink-0 hidden sm:block">
                <div className={`w-14 h-14 rounded-xl ${ILLUSTRATIONS[i].bg} flex items-center justify-center relative`}>
                  <Illustration />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}