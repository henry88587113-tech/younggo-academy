import React from 'react';
import { Outlet } from 'react-router-dom';
import HQSidebar from './HQSidebar';
import HQHeader from './HQHeader';
import { SelectedAcademyProvider } from '@/contexts/SelectedAcademyContext';

export default function HQLayout() {
  return (
    <SelectedAcademyProvider>
      <div className="min-h-screen bg-slate-50 flex">
        <HQSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <HQHeader />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </SelectedAcademyProvider>
  );
}