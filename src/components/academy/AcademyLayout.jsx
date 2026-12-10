import React from 'react';
import { Outlet } from 'react-router-dom';
import { CurrentAcademyProvider } from '@/contexts/CurrentAcademyContext';
import AcademyRouteGuard from './AcademyRouteGuard';
import AcademySidebar from './AcademySidebar';
import AcademyHeader from './AcademyHeader';

export default function AcademyLayout() {
  return (
    <CurrentAcademyProvider>
      <AcademyRouteGuard>
        <div className="min-h-screen bg-slate-50 flex">
          <AcademySidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <AcademyHeader />
            <main className="flex-1 p-4 sm:p-6 lg:p-8">
              <Outlet />
            </main>
          </div>
        </div>
      </AcademyRouteGuard>
    </CurrentAcademyProvider>
  );
}