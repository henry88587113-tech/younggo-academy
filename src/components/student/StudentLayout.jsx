import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { StudentPlayProvider } from '@/contexts/StudentPlayContext';
import StudentRouteGuard from './StudentRouteGuard';
import StudentSidebar from './StudentSidebar';
import StudentHeader from './StudentHeader';
import { Sheet, SheetContent } from '@/components/ui/sheet';

/**
 * StudentLayout
 * Student Portal 공통 레이아웃.
 * StudentPlayProvider → StudentRouteGuard → Sidebar + Header + Outlet
 *
 * 반응형: Desktop(lg+)은 고정 Sidebar, Mobile은 Sheet(drawer) + Header hamburger.
 */
export default function StudentLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <StudentPlayProvider>
      <StudentRouteGuard>
        <div className="min-h-screen bg-slate-50 flex">
          {/* Desktop Sidebar */}
          <StudentSidebar className="hidden lg:flex" />

          {/* Mobile Sidebar (Drawer) */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="w-60 p-0 overflow-y-auto">
              <StudentSidebar
                onNavigate={() => setMobileOpen(false)}
                className="w-full h-full border-r-0"
              />
            </SheetContent>
          </Sheet>

          <div className="flex-1 flex flex-col min-w-0">
            <StudentHeader onMenuClick={() => setMobileOpen(true)} />
            <main className="flex-1 p-4 sm:p-6 lg:p-8">
              <Outlet />
            </main>
          </div>
        </div>
      </StudentRouteGuard>
    </StudentPlayProvider>
  );
}