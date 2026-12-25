import React from 'react';
import { Sparkles, ArrowRight, Store, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { openFranchiseApply } from '@/lib/franchiseApply';
import PlayonAppInstall from '@/components/public/PlayonAppInstall';
import ShareButton from '@/components/ShareButton';
import HeroProblems from './HeroProblems';
import HeroSolution from './HeroSolution';
import HeroBenefits from './HeroBenefits';
import { requestQuickDemoLaunch } from '@/lib/demoLaunch';

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="absolute -top-20 right-0 w-72 h-72 bg-indigo-50 rounded-full blur-3xl opacity-40" />
      <div className="absolute top-40 -left-20 w-72 h-72 bg-violet-50 rounded-full blur-3xl opacity-30" />

      <div className="relative max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        {/* Problem → Solution */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-4 items-start">
          {/* Left: Headline + Problem Panel */}
          <div className="lg:w-[40%] lg:flex-shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-xs font-medium mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              학원 전용 · 게임 기반 학습 플랫폼
            </span>
            {/* Headline: 고정 너비로 줄바꿈 제어 */}
            <h1 className="font-bold tracking-tight leading-tight text-slate-900 mb-3 text-3xl lg:text-[2.6rem] xl:text-[2.9rem] lg:leading-[1.15]">
              <span className="block whitespace-nowrap">외우기 싫어하는 학생들,</span>
              <span className="block whitespace-nowrap bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent mt-1">게임으로 바꿉니다</span>
            </h1>
            {/* 성헌님 요청 메인 문구 — 학원이 이미 쓰는 교재가 그대로 게임이 된다는 핵심 메시지 */}
            <p
              className="mb-4 break-keep text-lg font-extrabold leading-snug text-slate-900 sm:text-xl lg:text-[1.35rem]"
              data-testid="hero-textbook-copy"
            >
              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700">지금 쓰시는 교재도</span>{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">그대로 게임으로</span>
            </p>
            <p className="text-sm lg:text-base text-slate-500 leading-relaxed mb-6">
              학원에서 사용하는 문제를 게임형 학습으로 바꾸고,{' '}
              <br className="hidden sm:block" />
              학생 관리와 학습 결과까지 한 번에 운영하세요.
            </p>
            {/* CTA 5개 — 위 2개(주요 행동) + 아래 3개(체험·설치·공유)로 2줄 균형 배치 */}
            <div className="mb-2 flex flex-wrap gap-1.5 sm:gap-2">
              <Button
                size="lg"
                className="h-11 bg-indigo-600 px-3 text-sm shadow-md shadow-indigo-200 hover:bg-indigo-700 sm:px-6 sm:text-[15px]"
                onClick={() => openFranchiseApply('hero')}
              >
                <Store className="w-4 h-4 mr-1.5" />
                가맹점 신청
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
              <Button
                asChild
                size="lg"
                className="h-11 bg-violet-600 px-3 text-sm shadow-md shadow-violet-200 hover:bg-violet-700 sm:px-6 sm:text-[15px]"
              >
                <Link to="/intro/tutor" data-testid="hero-tutor-cta">
                  <span className="mr-1.5 text-base leading-none">👩‍🏫</span>
                  AI 선생님 대화
                </Link>
              </Button>
            </div>
            <div className="mb-6 flex flex-wrap items-center gap-1.5 sm:gap-2">
              {/* 🃏 2026-12-26 gostop1 (뮤즈 P0): 목록 스크롤만 하던 버튼 → 누르면 바로 1판 시작
                  (마지막으로 한 게임이 있으면 그 게임, 없으면 가장 쉬운 추천 첫 게임) */}
              <Button
                type="button"
                data-testid="hero-demo-cta"
                onClick={() => requestQuickDemoLaunch()}
                className="h-11 bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-md shadow-emerald-200 hover:bg-emerald-700 sm:px-5"
              >
                <PlayCircle className="mr-1.5 h-4 w-4" />
                무료로 바로 플레이
              </Button>
              <PlayonAppInstall className="h-10 px-2.5 text-[11.5px] font-semibold sm:px-3.5 sm:text-[13px] sm:[&_svg]:mr-1.5 max-sm:[&_svg]:hidden" />
              {/* 공유하기 — 메인 홈을 카톡·문자로 바로 공유 (모바일 공유 시트 · PC 링크 복사) */}
              <ShareButton
                title="플레이온 — 학원 전용 게임 기반 영어 학습 플랫폼"
                text="게임·교재·AI 선생님·출결·수납까지 한 곳에서. 플레이온을 함께 써 보세요 🙂"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 sm:px-3.5 sm:text-[13px]"
                iconClassName="hidden h-3.5 w-3.5 sm:block"
              />
            </div>
            <HeroProblems />
          </div>

          {/* Center: Direction trail (문제 → 해결) */}
          <div className="self-center flex items-center justify-center py-2 lg:py-0 lg:px-1">
            {/* Mobile: 아래 방향 */}
            <div className="lg:hidden flex flex-col items-center gap-1">
              <div className="w-px h-8 bg-gradient-to-b from-indigo-300 to-violet-400" />
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-200">
                <ArrowRight className="w-4 h-4 text-white rotate-90" />
              </div>
              <div className="w-px h-6 bg-gradient-to-b from-violet-400 to-transparent" />
            </div>
            {/* Desktop: 가로 방향 trail */}
            <div className="hidden lg:flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-indigo-200 flex-shrink-0" />
              <div className="w-12 h-px bg-gradient-to-r from-indigo-200 via-indigo-400 to-violet-500" />
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-200 flex-shrink-0">
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
              <div className="w-12 h-px bg-gradient-to-l from-violet-200 via-violet-400 to-transparent" />
              <div className="w-2 h-2 rounded-full bg-violet-200 flex-shrink-0" />
            </div>
          </div>

          {/* Right: Solution Panel */}
          <div className="lg:flex-1 lg:min-w-0">
            <HeroSolution />
          </div>
        </div>

        {/* Benefits + Learning Flow */}
        <div className="mt-16">
          <HeroBenefits />
        </div>
      </div>
    </section>
  );
}