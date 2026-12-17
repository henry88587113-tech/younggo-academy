import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  BookOpen,
  Gamepad2,
  Upload,
  BarChart3,
  CreditCard,
  ScrollText,
  Sparkles,
  Menu,
  Store,
  FlaskConical,
  Palette,
  Languages,
  School,
  Swords,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import PlayonLogo from '@/components/brand/PlayonLogo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetTrigger, SheetContent, SheetTitle } from '@/components/ui/sheet';

const ACTIVE_MENU = [
  { to: '/hq/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/hq/franchise-inquiries', label: '가맹신청 관리', icon: Store },
  { to: '/hq/academies', label: '학원관리', icon: Building2 },
  { to: '/hq/students', label: '학생관리', icon: Users },
  { to: '/hq/questions', label: '문제관리', icon: BookOpen },
  { to: '/hq/games', label: '게임관리', icon: Gamepad2 },
  // 수업 대결방·16:9 중계화면 — 방 코드만 넣으면 바로 열린다 (2026-12-17)
  { to: '/battle', label: '수업 대결방·중계', icon: Swords },
  { to: '/hq/theme', label: '게임 UI 테마', icon: Palette },
  { to: '/hq/ai-tutor', label: 'AI 튜터', icon: Sparkles },
  { to: '/hq/korean', label: '한국어 직영', icon: Languages },
  { to: '/hq/analytics', label: '통계', icon: BarChart3 },
  { to: '/hq/csv-import', label: 'CSV 업로드', icon: Upload },
  { to: '/hq/billing/plans', label: '플랜 관리', icon: CreditCard },
  { to: '/hq/logs', label: '로그', icon: ScrollText },
];

/**
 * 가맹점(원장) 화면 바로가기 — 본사와 분리된 학원장 관리 화면으로 한 번에 전환한다.
 * 본사 계정이 그 학원의 원장으로 연결되어 있어야 열린다. (권한이 없으면 학원 화면이 안내를 보여 준다)
 */
const ACADEMY_MENU = [
  { to: '/academy/korean', label: '코리언클릭 원장 화면', icon: School },
];

/**
 * 본사 전용 비공개 도구 — 본사(HQ) 영역 안에서만 보인다.
 * 일반·가맹점·학생 화면에는 이 목록 자체가 렌더되지 않는다.
 */
const PRIVATE_MENU = [
  { to: '/hq/payment-lab', label: '결제 테스트실', icon: FlaskConical, tag: '비공개' },
];

function SidebarContent({ onNavigate }) {
  return (
    <>
      <div className="h-16 flex items-center px-6 border-b border-slate-200">
        <Link
          to="/"
          onClick={onNavigate}
          aria-label="PLAYON 홈으로 이동"
          className="flex items-center gap-2.5 cursor-pointer transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-md"
        >
          <PlayonLogo size={28} compact showWordmark={false} />
          <div className="leading-tight">
            <div className="text-sm font-semibold text-slate-900">PLAYON</div>
            <div className="text-[11px] text-slate-400 tracking-wider">HQ</div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
          메인
        </p>
        {ACTIVE_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          );
        })}

        <p className="px-3 pt-4 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
          가맹점(원장)
        </p>
        {ACADEMY_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              data-testid="hq-open-academy-portal"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#B4232A] transition-colors hover:bg-rose-50"
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          );
        })}

        <p className="px-3 pt-4 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
          비공개
        </p>
        {PRIVATE_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              data-testid="hq-private-payment-lab"
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <Icon className="w-4 h-4" />
              <span className="flex-1">{item.label}</span>
              {item.tag && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">
                  {item.tag}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-slate-200">
        <p className="px-3 text-[11px] text-slate-400">PLAYON HQ</p>
      </div>
    </>
  );
}

export default function HQSidebar() {
  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <SidebarContent />
    </aside>
  );
}

/** 모바일(좁은 화면)용 HQ 메뉴 드로어 — Academy Portal 과 동일한 Sheet 패턴 */
export function HQMobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden text-slate-600 shrink-0"
          aria-label="메뉴 열기"
        >
          <Menu className="w-5 h-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0 gap-0 flex flex-col">
        <SheetTitle className="sr-only">본사 메뉴</SheetTitle>
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
