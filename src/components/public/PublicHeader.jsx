import React, { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, LogIn, LayoutDashboard, LogOut, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { resolveLoginDestination } from '@/lib/authRedirect';
import { openFranchiseApply } from '@/lib/franchiseApply';
import PlayonLogo from '@/components/brand/PlayonLogo';
import PlayonAppInstall from '@/components/public/PlayonAppInstall';
import BgmToggle from '@/components/public/BgmToggle';

const NAV = [
  { to: '/features', label: '기능소개' },
  { to: '/demo', label: '게임체험' },
  { to: '/contact', label: '도입문의' },
];

// 실제 학생 후기 · 향상 증거 섹션으로 바로 점프 (본사 홈 #/ 의 #student-reviews)
const REVIEWS_JUMP = { to: '/', state: { scrollTo: 'student-reviews' }, label: '후기·근거' };

export default function PublicHeader() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, user, isLoadingAuth, logout } = useAuth();
  const [roleButton, setRoleButton] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setRoleButton(null);
      return;
    }
    // HQ 사용자(user.role === 'admin')는 백엔드 호출 없이 즉시 표시
    if (user.role === 'admin') {
      setRoleButton({ label: '관리자 페이지', to: '/hq/dashboard' });
      return;
    }
    // Academy / Student 사용자는 auth_getMyRole 로 목적지 결정
    let active = true;
    resolveLoginDestination().then(({ destination }) => {
      if (!active) return;
      if (destination === '/academy/dashboard')
        setRoleButton({ label: '학원 관리자', to: destination });
      else if (destination === '/academy/assignments')
        setRoleButton({ label: '교사 페이지', to: destination });
      else if (destination === '/student/home')
        setRoleButton({ label: '학생 홈', to: destination });
      else setRoleButton(null);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to="/" aria-label="PLAYON 홈" className="flex items-center gap-2.5">
          <PlayonLogo size={32} compact />
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          <Link
            to={REVIEWS_JUMP.to}
            state={REVIEWS_JUMP.state}
            data-testid="header-jump-reviews"
            className="px-3.5 py-2 rounded-lg text-sm font-medium transition-colors text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            {REVIEWS_JUMP.label}
          </Link>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                cn(
                  'px-3.5 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive ? 'text-indigo-600 bg-indigo-50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {/* 🎵 배경음악 ON/OFF — 모든 게임 공통 · localStorage(playon_bgm_v1) 기억 */}
          <BgmToggle />
          <PlayonAppInstall variant="header" />
          <Button
            size="sm"
            variant="outline"
            className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            onClick={() => openFranchiseApply('header')}
          >
            <Store className="w-4 h-4 mr-1.5" />
            가맹점 신청
          </Button>
          {isLoadingAuth ? (
            <div className="w-8 h-8" />
          ) : isAuthenticated ? (
            <>
              {roleButton && (
                <Button asChild size="sm" variant="default" className="bg-indigo-600 hover:bg-indigo-700">
                  <Link to={roleButton.to}>
                    <LayoutDashboard className="w-4 h-4 mr-1.5" />
                    {roleButton.label}
                  </Link>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-500 hover:text-slate-900"
                onClick={() => logout()}
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="default" className="bg-indigo-600 hover:bg-indigo-700">
              <Link to="/login">
                <LogIn className="w-4 h-4 mr-1.5" />
                로그인
              </Link>
            </Button>
          )}
        </div>

        <div className="md:hidden flex items-center gap-1.5">
          <BgmToggle />
          <button
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            onClick={() => setOpen((o) => !o)}
            aria-label="메뉴"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <Link
            to={REVIEWS_JUMP.to}
            state={REVIEWS_JUMP.state}
            onClick={() => setOpen(false)}
            data-testid="header-jump-reviews-mobile"
            className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {REVIEWS_JUMP.label}
          </Link>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'block px-3 py-2 rounded-lg text-sm font-medium',
                  isActive ? 'text-indigo-600 bg-indigo-50' : 'text-slate-700 hover:bg-slate-100'
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
          <Button
            size="sm"
            variant="outline"
            className="w-full mt-1 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
            onClick={() => {
              setOpen(false);
              openFranchiseApply('header-mobile');
            }}
          >
            <Store className="w-4 h-4 mr-1.5" />
            가맹점 신청
          </Button>
          <div className="pt-1">
            <PlayonAppInstall variant="menu" />
          </div>
          {isAuthenticated ? (
            <>
              {roleButton && (
                <Button asChild size="sm" className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700">
                  <Link to={roleButton.to} onClick={() => setOpen(false)}>
                    <LayoutDashboard className="w-4 h-4 mr-1.5" />
                    {roleButton.label}
                  </Link>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="w-full mt-1 text-slate-500"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
              >
                <LogOut className="w-4 h-4 mr-1.5" />
                로그아웃
              </Button>
            </>
          ) : (
            <Button asChild size="sm" className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700">
              <Link to="/login" onClick={() => setOpen(false)}>
                <LogIn className="w-4 h-4 mr-1.5" />
                로그인
              </Link>
            </Button>
          )}
        </div>
      )}
    </header>
  );
}