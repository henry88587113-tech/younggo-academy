import React from 'react';

const STEPS = [
  { n: '01', title: '학원 등록', desc: '본사가 학원을 생성하고 기본 정보를 설정합니다.' },
  { n: '02', title: '학원 로고 및 설정', desc: '학원 브랜드 색상과 로고를 적용합니다.' },
  { n: '03', title: '문제 등록', desc: '학원 자체 문제를 직접 또는 CSV로 등록합니다.' },
  { n: '04', title: '학생 게임 이용', desc: '학생이 영어게임을 통해 학습합니다.' },
  { n: '05', title: '점수 및 통계 관리', desc: '학생 기록과 학원 통계를 관리합니다.' },
];

export default function HowItWorksSection() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-slate-900">서비스 흐름</h2>
          <p className="mt-3 text-slate-500">학원 도입부터 운영까지의 흐름</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
          {STEPS.map((s, i) => (
            <div key={s.n} className="relative">
              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 h-full">
                <div className="text-2xl font-bold text-indigo-600 mb-3">{s.n}</div>
                <h3 className="font-semibold text-slate-900 mb-1.5">{s.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{s.desc}</p>
              </div>
              {i < STEPS.length - 1 && (
                <div className="hidden md:block absolute top-1/2 -right-3 text-slate-300 text-xl">→</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}