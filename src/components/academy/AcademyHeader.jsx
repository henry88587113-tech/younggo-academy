import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { LogOut, ChevronRight, Building2, Swords } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { isHqAdminEmail } from '@/lib/hqEmails';
import AcademyLogo from './AcademyLogo';
import AcademyAppInstall from './AcademyAppInstall';
import AcademyAiAssistant from './AcademyAiAssistant';
import BgmToggle from '@/components/public/BgmToggle';
import { AcademyMobileNav } from './AcademySidebar';

const ROLE_LABEL = {
  ACADEMY_OWNER: '학원 대표',
  ACADEMY_ADMIN: '학원 관리자',
};

export default function AcademyHeader() {
  const { user, logout } = useAuth();
  const { academy_name, academy_code, academy_role, logo_url, primary_color } = useCurrentAcademy();
  // 본사 관리자는 같은 계정으로 원장 화면도 연다 — 본사 화면으로 되돌아가는 길을 항상 둔다.
  const isHqAdmin = isHqAdminEmail(user?.email);

  return (
    <header className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 min-w-0">
        <AcademyMobileNav />
        <Link
          to="/"
          className="flex items-center gap-3 min-w-0 cursor-pointer rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          <AcademyLogo size={28} />
        <div className="leading-tight min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">
            {academy_name || 'Academy'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono truncate flex items-center gap-1">
            {academy_code || ''}
            <ChevronRight className="w-3 h-3 text-slate-300" />
            <span className="text-slate-500">{ROLE_LABEL[academy_role] || academy_role || '-'}</span>
          </div>
        </div>
      </Link>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <BgmToggle />
        {isHqAdmin && (
          <Button asChild variant="outline" size="sm" className="shrink-0 text-slate-600" data-testid="academy-back-to-hq">
            <Link to="/hq/korean">
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline ml-1.5">본사 화면</span>
            </Link>
          </Button>
        )}
        <AcademyAppInstall
          academyName={academy_name}
          academyCode={academy_code}
          logoUrl={logo_url}
          primaryColor={primary_color || '#2563EB'}
          variant="header"
          className="shrink-0 !px-2 !py-1.5 !text-[11px] sm:!px-3 sm:!text-xs"
        />
        <AcademyAiAssistant />
        {/* 수업 대결방·중계화면 바로가기 — 원장·강사가 두 번 클릭 안에 중계를 띄우게 */}
        <Button asChild variant="outline" size="sm" className="shrink-0 border-amber-300/70 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900" data-testid="academy-header-battle">
          <Link to="/academy/battle">
            <Swords className="w-4 h-4" />
            <span className="hidden sm:inline ml-1.5">수업 대결방</span>
          </Link>
        </Button>
        <div className="text-right leading-tight hidden sm:block">
          <div className="text-sm font-medium text-slate-900">
            {user?.full_name || user?.email || '사용자'}
          </div>
          <Badge variant="secondary" className="text-[10px] mt-0.5">
            {ROLE_LABEL[academy_role] || academy_role || '-'}
          </Badge>
        </div>
        <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-semibold">
          {(user?.full_name || user?.email || 'U').charAt(0).toUpperCase()}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-slate-500 hover:text-slate-900"
          onClick={() => logout()}
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline ml-1.5">로그아웃</span>
        </Button>
      </div>
    </header>
  );
}