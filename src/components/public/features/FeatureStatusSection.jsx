import React from 'react';
import { CheckCircle2, Check, Clock, Sparkles } from 'lucide-react';

const CURRENT_FEATURES = [
  '학원 브랜딩',
  '영어게임',
  '문제은행',
  'CSV 문제 등록',
  '학생 관리',
  '랭킹',
  '통계',
  '본사 다중학원 관리',
  '학원별 데이터 분리',
];

const IMPROVING_FEATURES = [
  '학생 로그인 계정 연결',
  '강사 로그인 계정 연결',
];

const PLANNED_FEATURES = [
  '강사 전용 Portal',
];

export default function FeatureStatusSection() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            PLAYON은 지금
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">여기까지 준비</span>되어 있습니다
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            현재 제공되는 기능과 앞으로 보완될 기능을
            <br className="hidden sm:block" />
            투명하게 안내합니다.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6">
          {/* 현재 제공 — 2 columns wide */}
          <div className="lg:col-span-2 bg-white rounded-2xl border-2 border-green-200 p-6 lg:p-7">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">현재 제공</h3>
                <span className="text-xs text-green-600 font-medium">9개 기능</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {CURRENT_FEATURES.map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{feature}</span>
                </div>
              ))}
            </div>
          </div>
          {/* 개선 중 */}
          <div className="bg-white rounded-2xl border-2 border-amber-200 p-6 lg:p-7">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">개선 중</h3>
                <span className="text-xs text-amber-600 font-medium">2개 기능</span>
              </div>
            </div>
            <div className="space-y-2.5 mb-4">
              {IMPROVING_FEATURES.map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{feature}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed bg-amber-50 rounded-lg p-3">
              안전한 계정 연결 기반은 구축되어 있으며,
              학원 관리자가 직접 사용할 수 있는 연결 UI를 보완하고 있습니다.
            </p>
          </div>
          {/* 지원 예정 */}
          <div className="bg-white rounded-2xl border-2 border-slate-200 p-6 lg:p-7">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-slate-500" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">지원 예정</h3>
                <span className="text-xs text-slate-500 font-medium">1개 기능</span>
              </div>
            </div>
            <div className="space-y-2.5 mb-4">
              {PLANNED_FEATURES.map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-slate-400 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{feature}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 rounded-lg p-3">
              강사가 자신의 담당 학생과 학습 현황을
              확인할 수 있는 전용 환경을 확장할 예정입니다.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}