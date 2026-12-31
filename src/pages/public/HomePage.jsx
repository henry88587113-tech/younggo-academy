import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import HeroSection from '@/components/public/home/HeroSection';
import ThreeDHubSection from '@/components/public/home/ThreeDHubSection';
import PublicDemoSection from '@/components/public/home/PublicDemoSection';
import TutorSpotlightSection from '@/components/public/home/TutorSpotlightSection';
import NewLearningSection from '@/components/public/home/NewLearningSection';
import EscapeSpotlightSection from '@/components/public/home/EscapeSpotlightSection';
import StudentReviewsSection from '@/components/public/home/StudentReviewsSection';
import WorldModelsSection from '@/components/public/home/WorldModelsSection';
import ChainPlatformSection from '@/components/public/home/ChainPlatformSection';
import AttendanceSection from '@/components/public/home/AttendanceSection';
import HowItWorksSection from '@/components/public/home/HowItWorksSection';
import DemoSection from '@/components/public/home/DemoSection';
import SalesCtaSection from '@/components/public/home/SalesCtaSection';

export default function HomePage() {
  const location = useLocation();

  // 헤더의 「후기·근거」 처럼 state.scrollTo 로 들어오면 해당 섹션으로 바로 내려준다.
  useEffect(() => {
    const id = location.state?.scrollTo;
    if (!id) return undefined;
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [location.key, location.state]);

  return (
    <>
      <HeroSection />
      {/* 🌍 PLAY ON 3D 메타버스 허브 — 독도·말문클릭 3D·영고학원 3D·한겨레중 한곳에서 */}
      <ThreeDHubSection />
      {/* 🎮 로그인 없는 18종 게임 5문항 체험 — 메인에서 바로 클릭 (로컬 체험 모드, 비용 0원) */}
      <PublicDemoSection />
      {/* 👩‍🏫 사람 선생님 AI 실시간 영어 대화 — 히어로 바로 아래 핵심 기능 배너 */}
      <TutorSpotlightSection />
      {/* 🗝️ 미로 방탈출 영어 퀴즈 — 혼자·1:1·학원 30명 (로그인 없이 체험) */}
      <EscapeSpotlightSection />
      {/* 📖 새 학습 기능 2종(읽기 쉐도잉 · 벌집 알파벳 1:1) */}
      <NewLearningSection />
      {/* 🎬 실제 학생 후기 · 향상 증거 (영상 3편 + 실제 별점 후기 8건 + 실측 숫자 4개 · 정직한 연구 표기) */}
      <StudentReviewsSection />
      {/* 🌍 왜 지금 게임 학습인가 — 세계가 이미 검증한 4가지 모델 (듀오링고 · 카훗 · 스펠링 비 · 지오게서) */}
      <WorldModelsSection />
      <ChainPlatformSection />
      <AttendanceSection />
      <HowItWorksSection />
      <DemoSection />
      <SalesCtaSection />
    </>
  );
}
