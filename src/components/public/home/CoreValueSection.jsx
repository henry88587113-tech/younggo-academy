import React from 'react';
import {
  Gamepad2,
  FileText,
  Upload,
  Palette,
  BarChart3,
  Trophy,
  Building2,
} from 'lucide-react';

const VALUES = [
  { icon: Gamepad2, title: '학원 전용 영어게임', desc: '학원 환경에 맞춘 영어 게임 학습.', status: '제공 중' },
  { icon: FileText, title: '학원 자체 문제', desc: '학원에서 직접 문제를 구성.', status: '제공 중' },
  { icon: Upload, title: 'CSV 문제 업로드', desc: 'CSV로 문제를 일괄 등록.', status: '제공 중' },
  { icon: Palette, title: '학원 로고 적용', desc: '학원 브랜드를 게임에 적용.', status: '제공 중' },
  { icon: BarChart3, title: '학생별 게임 기록', desc: '학생별 학습 기록 추적.', status: '제공 중' },
  { icon: Trophy, title: '랭킹 및 통계', desc: '학원 내 랭킹과 통계 제공.', status: '제공 중' },
  { icon: Building2, title: '본사 통합 관리', desc: '다수 학원을 본사에서 통합 관리.', status: '제공 중' },
];

const STATUS_STYLE = {
  '제공 중': 'bg-emerald-50 text-emerald-600',
};

export default function CoreValueSection() {
  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-slate-900">핵심 가치</h2>
          <p className="mt-3 text-slate-500">플레이온이 제공하는 플랫폼 설계 기능</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {VALUES.map((v) => {
            const Icon = v.icon;
            return (
              <div
                key={v.title}
                className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="flex items-center gap-2 mb-1.5">
                  <h3 className="font-semibold text-slate-900">{v.title}</h3>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${STATUS_STYLE[v.status]}`}
                  >
                    {v.status}
                  </span>
                </div>
                <p className="text-sm text-slate-500 leading-relaxed">{v.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}