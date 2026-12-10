import React from 'react';
import { Building2, School, UserCheck, Gamepad2, Users, FileText, BarChart3, Trophy } from 'lucide-react';

const COLOR_MAP = {
  violet: { bg: 'bg-violet-50', iconBg: 'bg-violet-500', border: 'border-violet-200' },
  indigo: { bg: 'bg-indigo-50', iconBg: 'bg-indigo-500', border: 'border-indigo-200' },
  slate: { bg: 'bg-slate-50', iconBg: 'bg-slate-400', border: 'border-slate-200' },
  purple: { bg: 'bg-purple-50', iconBg: 'bg-purple-500', border: 'border-purple-200' },
};

function NetworkMiniVisual() {
  return (
    <div className="bg-violet-50 rounded-lg p-3 mb-4">
      <div className="flex items-center justify-center gap-1.5">
        <div className="w-7 h-7 rounded-lg bg-violet-500 flex items-center justify-center">
          <Building2 className="w-3.5 h-3.5 text-white" />
        </div>
        <div className="w-px h-4 bg-violet-300" />
        <div className="flex gap-1">
          <div className="w-5 h-5 rounded bg-white border border-violet-200" />
          <div className="w-5 h-5 rounded bg-white border border-violet-200" />
          <div className="w-5 h-5 rounded bg-white border border-violet-200" />
        </div>
      </div>
      <div className="text-[10px] text-violet-500 text-center mt-1.5">여러 학원 통합 관리</div>
    </div>
  );
}

function DashboardMiniVisual() {
  return (
    <div className="bg-indigo-50 rounded-lg p-3 mb-4">
      <div className="grid grid-cols-3 gap-1">
        <div className="bg-white rounded p-1.5 text-center">
          <Users className="w-3 h-3 text-indigo-500 mx-auto mb-0.5" />
          <div className="text-[9px] font-bold text-slate-700">12명</div>
          <div className="text-[7px] text-slate-400">학생</div>
        </div>
        <div className="bg-white rounded p-1.5 text-center">
          <FileText className="w-3 h-3 text-indigo-500 mx-auto mb-0.5" />
          <div className="text-[9px] font-bold text-slate-700">50</div>
          <div className="text-[7px] text-slate-400">문제</div>
        </div>
        <div className="bg-white rounded p-1.5 text-center">
          <BarChart3 className="w-3 h-3 text-indigo-500 mx-auto mb-0.5" />
          <div className="text-[9px] font-bold text-slate-700">87%</div>
          <div className="text-[7px] text-slate-400">정답</div>
        </div>
      </div>
    </div>
  );
}

function TeacherMiniVisual() {
  return (
    <div className="bg-slate-50 rounded-lg p-3 mb-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center">
          <UserCheck className="w-4 h-4 text-slate-500" />
        </div>
        <div className="flex-1">
          <div className="text-[10px] font-medium text-slate-700">강사 Profile</div>
          <div className="text-[9px] text-slate-400">담당 학급 관리</div>
        </div>
      </div>
      <div className="mt-2 text-center">
        <span className="text-[9px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">지원 확대 중</span>
      </div>
    </div>
  );
}

function StudentMiniVisual() {
  return (
    <div className="bg-purple-50 rounded-lg p-3 mb-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-purple-500 flex items-center justify-center">
          <Gamepad2 className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1">
          <div className="text-[10px] font-medium text-slate-700">게임 학습</div>
          <div className="text-[9px] text-slate-400">Score 120 · Rank #3</div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1">
        <Trophy className="w-3 h-3 text-amber-500" />
        <div className="flex-1 h-1.5 bg-purple-100 rounded-full overflow-hidden">
          <div className="h-full bg-purple-500 rounded-full" style={{ width: '75%' }} />
        </div>
        <span className="text-[9px] text-slate-500 font-medium">75%</span>
      </div>
    </div>
  );
}

const PERSONAS = [
  {
    title: '본사',
    badge: 'Head Office',
    badgeColor: 'text-violet-600 bg-violet-50',
    icon: Building2,
    color: 'violet',
    features: ['여러 학원 관리', '전체 학생 현황', '전체 문제 관리', '학원별 운영 현황', '통계 / 랭킹 확인'],
    message: '여러 학원을 하나의 플랫폼에서 관리합니다.',
    miniVisual: <NetworkMiniVisual />,
  },
  {
    title: '학원 관리자',
    icon: School,
    color: 'indigo',
    features: ['자기 학원 학생 관리', '문제 관리', 'CSV 문제 등록', '게임 학습 운영', '성적 / 랭킹 / 통계'],
    message: '우리 학원 운영에 필요한 기능을 한곳에서 관리합니다.',
    miniVisual: <DashboardMiniVisual />,
  },
  {
    title: '강사',
    icon: UserCheck,
    color: 'slate',
    badge: '지원 확대 중',
    badgeColor: 'text-amber-600 bg-amber-50',
    description: '강사 Profile과 담당 정보 관리 기반을 갖추고 있으며, 강사용 전용 환경은 확장 예정입니다.',
    miniVisual: <TeacherMiniVisual />,
  },
  {
    title: '학생',
    icon: Gamepad2,
    color: 'purple',
    features: ['게임 학습', '문제 풀이', '자신의 학습 결과', '랭킹 / 성과 확인'],
    message: '학생에게는 게임처럼 참여하는 학습 경험을 제공합니다.',
    miniVisual: <StudentMiniVisual />,
  },
];

function PersonaCard({ persona }) {
  const colors = COLOR_MAP[persona.color];
  const Icon = persona.icon;
  return (
    <div className={`bg-white rounded-2xl border-2 ${colors.border} p-5`}>
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-10 h-10 rounded-xl ${colors.iconBg} flex items-center justify-center`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 text-sm">{persona.title}</h3>
          {persona.badge && (
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${persona.badgeColor}`}>
              {persona.badge}
            </span>
          )}
        </div>
      </div>
      {persona.miniVisual}
      {persona.features && (
        <div className="space-y-1.5 mb-3">
          {persona.features.map((f) => (
            <div key={f} className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full ${colors.iconBg}`} />
              <span className="text-xs text-slate-600">{f}</span>
            </div>
          ))}
        </div>
      )}
      {persona.description && (
        <p className="text-xs text-slate-500 leading-relaxed">{persona.description}</p>
      )}
      {persona.message && (
        <div className={`${colors.bg} rounded-lg p-3 mt-3`}>
          <p className="text-xs font-medium text-slate-700 leading-relaxed">{persona.message}</p>
        </div>
      )}
    </div>
  );
}

export default function RoleValueSection() {
  return (
    <section className="bg-slate-50 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            PLAYON은
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">사용자마다 필요한 화면</span>이 다릅니다
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            본사부터 학원 관리자와 학생까지,
            <br className="hidden sm:block" />
            각 역할에 필요한 기능을 분리하여 제공합니다.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-start">
          {PERSONAS.map((persona) => (
            <PersonaCard key={persona.title} persona={persona} />
          ))}
        </div>
      </div>
    </section>
  );
}