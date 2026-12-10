import React from 'react';
import { Building2, GraduationCap, Users, FileText, Gamepad2, Database, Layers, BarChart3 } from 'lucide-react';

const ACADEMIES = [
  { name: 'A학원', students: '312', color: 'blue' },
  { name: 'B학원', students: '278', color: 'green' },
  { name: 'C학원', students: '198', color: 'orange' },
  { name: 'D학원', students: '460', color: 'purple' },
];

const COLOR_MAP = {
  blue: { border: 'border-blue-200', icon: 'bg-blue-500', badge: 'bg-blue-50 text-blue-700' },
  green: { border: 'border-green-200', icon: 'bg-green-500', badge: 'bg-green-50 text-green-700' },
  orange: { border: 'border-orange-200', icon: 'bg-orange-500', badge: 'bg-orange-50 text-orange-700' },
  purple: { border: 'border-purple-200', icon: 'bg-purple-500', badge: 'bg-purple-50 text-purple-700' },
};

const POINTS = [
  { icon: Database, title: '학원별 데이터 분리', desc: '각 학원의 데이터가 독립적으로 관리', color: { light: 'bg-blue-50', text: 'text-blue-600' } },
  { icon: Layers, title: '학원별 독립 운영', desc: '학원마다 자체 학생과 문제 관리', color: { light: 'bg-indigo-50', text: 'text-indigo-600' } },
  { icon: BarChart3, title: '본사 통합 관리', desc: '여러 학원 현황을 하나의 플랫폼에서', color: { light: 'bg-violet-50', text: 'text-violet-600' } },
];

function AcademyCard({ academy }) {
  const colors = COLOR_MAP[academy.color];
  return (
    <div className={`bg-white rounded-xl border-2 ${colors.border} p-3 shadow-sm`}>
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-8 h-8 rounded-lg ${colors.icon} flex items-center justify-center`}>
          <GraduationCap className="w-4 h-4 text-white" />
        </div>
        <h4 className="font-bold text-slate-900 text-sm">{academy.name}</h4>
      </div>
      <div className="flex items-center gap-1 mb-2">
        <Users className="w-3 h-3 text-slate-400" />
        <span className="text-xs text-slate-600">학생 {academy.students}명</span>
      </div>
      <div className="flex flex-wrap gap-1">
        <div className={`flex items-center gap-0.5 ${colors.badge} rounded px-1.5 py-0.5`}>
          <FileText className="w-2.5 h-2.5" />
          <span className="text-[9px] font-medium">문제</span>
        </div>
        <div className={`flex items-center gap-0.5 ${colors.badge} rounded px-1.5 py-0.5`}>
          <Gamepad2 className="w-2.5 h-2.5" />
          <span className="text-[9px] font-medium">게임</span>
        </div>
      </div>
    </div>
  );
}

function HQCard() {
  return (
    <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-2xl p-5 shadow-xl text-white w-full max-w-[260px]">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
          <Building2 className="w-4 h-4 text-white" />
        </div>
        <div>
          <h4 className="font-bold text-white text-sm">PLAYON HQ</h4>
          <span className="text-[10px] text-violet-200">본사 통합 관리</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-white/10 rounded-lg p-2">
          <div className="text-[10px] text-violet-200">관리 학원</div>
          <div className="text-sm font-bold text-white">4 학원</div>
        </div>
        <div className="bg-white/10 rounded-lg p-2">
          <div className="text-[10px] text-violet-200">전체 학생</div>
          <div className="text-sm font-bold text-white">1,248명</div>
        </div>
      </div>
    </div>
  );
}

function HubAndSpokeDesktop() {
  return (
    <div className="hidden lg:block relative max-w-5xl mx-auto">
      <div className="grid grid-cols-[1fr_auto_1fr] gap-0 items-center">
        <div className="flex flex-col gap-16 pr-4">
          <div className="flex justify-end max-w-[200px] ml-auto">
            <AcademyCard academy={ACADEMIES[0]} />
          </div>
          <div className="flex justify-end max-w-[200px] ml-auto">
            <AcademyCard academy={ACADEMIES[1]} />
          </div>
        </div>
        <div className="flex-shrink-0 z-10">
          <HQCard />
        </div>
        <div className="flex flex-col gap-16 pl-4">
          <div className="flex justify-start max-w-[200px]">
            <AcademyCard academy={ACADEMIES[2]} />
          </div>
          <div className="flex justify-start max-w-[200px]">
            <AcademyCard academy={ACADEMIES[3]} />
          </div>
        </div>
      </div>
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }} preserveAspectRatio="none">
        <line x1="22%" y1="20%" x2="38%" y2="50%" stroke="#93c5fd" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="22%" cy="20%" r="3" fill="#60a5fa" />
        <circle cx="38%" cy="50%" r="3" fill="#60a5fa" />
        <line x1="22%" y1="80%" x2="38%" y2="50%" stroke="#86efac" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="22%" cy="80%" r="3" fill="#4ade80" />
        <circle cx="38%" cy="50%" r="3" fill="#4ade80" />
        <line x1="78%" y1="20%" x2="62%" y2="50%" stroke="#fdba74" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="78%" cy="20%" r="3" fill="#fb923c" />
        <circle cx="62%" cy="50%" r="3" fill="#fb923c" />
        <line x1="78%" y1="80%" x2="62%" y2="50%" stroke="#d8b4fe" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="78%" cy="80%" r="3" fill="#c084fc" />
        <circle cx="62%" cy="50%" r="3" fill="#c084fc" />
      </svg>
    </div>
  );
}

function HubAndSpokeMobile() {
  return (
    <div className="lg:hidden">
      <div className="flex justify-center mb-4">
        <HQCard />
      </div>
      <div className="flex justify-center mb-3">
        <div className="w-px h-6 bg-indigo-200" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {ACADEMIES.map((academy) => (
          <AcademyCard key={academy.name} academy={academy} />
        ))}
      </div>
    </div>
  );
}

export default function FeatureMultiAcademy() {
  return (
    <section className="bg-slate-50 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            학원은 독립적으로,
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">본사는 하나로</span>
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            각 학원은 자기 학생과 문제를 관리하고,
            <br className="hidden sm:block" />
            본사는 여러 학원의 운영 현황을 하나의 플랫폼에서 확인합니다.
          </p>
        </div>
        <HubAndSpokeDesktop />
        <HubAndSpokeMobile />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-12 max-w-3xl mx-auto">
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