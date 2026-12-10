import React from 'react';
import { Outlet } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import PublicFooter from './PublicFooter';
import FranchiseApplyDialog from '@/components/public/FranchiseApplyDialog';

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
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
