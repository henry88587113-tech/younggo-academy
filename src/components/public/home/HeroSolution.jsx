import React from 'react';
import { Gamepad2, FileSpreadsheet, Users, BarChart3 } from 'lucide-react';
import HeroDashboard from './HeroDashboard';

const FEATURES_TOP = [
  { icon: Gamepad2, title: '게임 학습', desc: '게임형 학습으로 몰입도 향상' },
  { icon: FileSpreadsheet, title: 'CSV 문제 등록', desc: '학원 문제를 빠르게 등록' },
];
const FEATURES_BOTTOM = [
  { icon: Users, title: '학생 관리', desc: '학생별 학습 상태 관리' },
  { icon: BarChart3, title: '통계 / 랭킹', desc: '성과를 통계와 랭킹으로' },
];

function FeatureBadge({ icon: Icon, title, desc }) {
  return (
    <div className="flex items-center gap-2.5 bg-white rounded-lg p-2.5 border border-slate-100 shadow-none">
      <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center flex-shrink-0">
        <Icon className="w-5 h-5 text-indigo-600" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-900">{title}</div>
        <div className="text-[10px] text-slate-500 leading-tight">{desc}</div>
      </div>
    </div>
  );
}

export default function HeroSolution() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Purple gradient header bar */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3">
        <h3 className="text-white font-bold text-sm">플레이온이 해결합니다</h3>
      </div>
      {/* Panel body */}
      <div className="p-5 bg-slate-50/50">
        <div className="space-y-4">
          {/* Features above dashboard */}
          <div className="grid grid-cols-2 gap-3">
            {FEATURES_TOP.map((f) => <FeatureBadge key={f.title} {...f} />)}
          </div>
          {/* Dashboard in center - 강조 */}
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-50/50 to-violet-50/50 rounded-xl" />
            <div className="relative">
              <HeroDashboard />
            </div>
          </div>
          {/* Features below dashboard */}
          <div className="grid grid-cols-2 gap-3">
            {FEATURES_BOTTOM.map((f) => <FeatureBadge key={f.title} {...f} />)}
          </div>
        </div>
      </div>
    </div>
  );
}