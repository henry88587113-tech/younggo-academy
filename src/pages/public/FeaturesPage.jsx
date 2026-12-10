import React from 'react';
import FeaturesHero from '@/components/public/features/FeaturesHero';
import PlatformDifference from '@/components/public/features/PlatformDifference';
import LearningPipeline from '@/components/public/features/LearningPipeline';
import FeatureProblemToGame from '@/components/public/features/FeatureProblemToGame';
import FeatureGameLearning from '@/components/public/features/FeatureGameLearning';
import FeatureLearningData from '@/components/public/features/FeatureLearningData';
import FeatureMultiAcademy from '@/components/public/features/FeatureMultiAcademy';
import FeatureStatusSection from '@/components/public/features/FeatureStatusSection';
import RoleValueSection from '@/components/public/features/RoleValueSection';
import BeforeAfterSection from '@/components/public/features/BeforeAfterSection';
import FeaturesFinalCta from '@/components/public/features/FeaturesFinalCta';

export default function FeaturesPage() {
  return (
    <div>
      <FeaturesHero />
      <PlatformDifference />
      <LearningPipeline />
      <FeatureProblemToGame />
      <FeatureGameLearning />
      <FeatureLearningData />
      <FeatureMultiAcademy />
      <FeatureStatusSection />
      <RoleValueSection />
      <BeforeAfterSection />
      <FeaturesFinalCta />
    </div>
  );
}