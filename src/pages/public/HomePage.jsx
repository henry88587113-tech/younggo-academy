import React from 'react';
import HeroSection from '@/components/public/home/HeroSection';
import TutorSpotlightSection from '@/components/public/home/TutorSpotlightSection';
import ChainPlatformSection from '@/components/public/home/ChainPlatformSection';
import AttendanceSection from '@/components/public/home/AttendanceSection';
import HowItWorksSection from '@/components/public/home/HowItWorksSection';
import DemoSection from '@/components/public/home/DemoSection';
import SalesCtaSection from '@/components/public/home/SalesCtaSection';

export default function HomePage() {
  return (
    <>
      <HeroSection />
      {/* 👩‍🏫 사람 선생님 AI 실시간 영어 대화 — 히어로 바로 아래 핵심 기능 배너 */}
      <TutorSpotlightSection />
      <ChainPlatformSection />
      <AttendanceSection />
      <HowItWorksSection />
      <DemoSection />
      <SalesCtaSection />
    </>
  );
}
