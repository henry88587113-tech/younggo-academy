import React from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { LogOut, Menu } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AcademyAppInstall from '@/components/academy/AcademyAppInstall';
import StudentHomeworkBell from './StudentHomeworkBell';
import BgmToggle from '@/components/public/BgmToggle';

/**
 * StudentHeader
 * 학생 Portal 상단 헤더.
 * onMenuClick: 모바일에서 햄버거 버튼 클릭 시 drawer 열기.
 */
export default function StudentHeader({ onMenuClick }) {
  const { user } = useAuth();
  const { academy_name, academy_code, student_name, class_name, logo_url, primary_color } = useStudentPlay();

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 bg-white flex items-center justify-between px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile menu button */}
        <button
          onClick={onMenuClick}
          className="lg:hidden flex items-center justify-center w-9 h-9 rounded-md hover:bg-slate-100 transition-colors shrink-0"
          aria-label="메뉴 열기"
        >
          <Menu className="w-5 h-5 text-slate-600" />
        </button>
        <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
          <span className="font-semibold text-slate-700 truncate">{academy_name}</span>
          <span className="text-slate-300">›</span>
          <span className="truncate">{student_name}</span>
          {class_name && (
            <>
              <span className="text-slate-300">›</span>
              <span className="truncate">{class_name}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <BgmToggle />
        <StudentHomeworkBell />
        <AcademyAppInstall
          academyName={academy_name}
          academyCode={academy_code}
          logoUrl={logo_url}
          primaryColor={primary_color || '#2563EB'}
          variant="header"
          className="shrink-0 !px-2 !py-1.5 !text-[11px] sm:!px-3 sm:!text-xs"
        />
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center">
            <span className="text-white text-xs font-semibold">
              {(student_name || user?.full_name || '?').charAt(0)}
            </span>
          </div>
          <div className="hidden sm:block text-right">
            <p className="text-sm font-semibold text-slate-700">{student_name || user?.full_name}</p>
            <p className="text-xs text-slate-400">학생</p>
          </div>
        </div>
        <button
          onClick={() => base44.auth.logout(window.location.href)}
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-slate-600 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">로그아웃</span>
        </button>
      </div>
    </header>
  );
}