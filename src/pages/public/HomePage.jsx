import React from 'react';
import HeroSection from '@/components/public/home/HeroSection';
import ChainPlatformSection from '@/components/public/home/ChainPlatformSection';
import AttendanceSection from '@/components/public/home/AttendanceSection';
import HowItWorksSection from '@/components/public/home/HowItWorksSection';
import DemoSection from '@/components/public/home/DemoSection';
import SalesCtaSection from '@/components/public/home/SalesCtaSection';

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ChainPlatformSection />
      <AttendanceSection />
      <HowItWorksSection />
      <DemoSection />
      <SalesCtaSection />
    </>
  );
}