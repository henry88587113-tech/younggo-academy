import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import PublicFooter from './PublicFooter';
import FranchiseApplyDialog from '@/components/public/FranchiseApplyDialog';
import { usePlayonManifest } from '@/lib/pwaInstall';
import { openFranchiseApply } from '@/lib/franchiseApply';

export default function PublicLayout() {
  // 본사 공개 페이지는 PLAYON 이름·로고의 기본 앱 매니페스트로 설치된다.
  usePlayonManifest({ themeColor: '#4F46E5' });

  // 외부(카톡·메일·소개서)에서 `/#/?apply=1` 로 들어오면 가맹 신청 창을 바로 연다.
  const location = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('apply') === '1') openFranchiseApply('home-apply-link');
  }, [location.search]);

  return (
    <div className="min-h-screen flex flex-col break-keep bg-white">
      <PublicHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
      {/* 헤더·히어로·마지막 CTA 어디서든 같은 '가맹점 신청' 창을 연다 */}
      <FranchiseApplyDialog />
    </div>
  );
}
