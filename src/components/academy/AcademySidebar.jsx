import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Settings,
  Users,
  UserCog,
  Layers,
  BookOpen,
  ClipboardList,
  CalendarCheck,
  Upload,
  Gamepad2,
  Sparkles,
  Trophy,
  BarChart3,
  CreditCard,
  Lock,
  Globe,
  Menu,
  Wallet,
  Swords,
  ClipboardCheck,
  TrendingUp,
  FileText,
  Palette,
  NotebookPen,
  Languages,
  FileBarChart,
  QrCode,
  CalendarClock,
  UserPlus,
  Megaphone,
  Smartphone,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import AcademyLogo from './AcademyLogo';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { isKoreanTrack } from '@/lib/koreanCourse';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
} from '@/components/ui/sheet';

const ACTIVE_MENU = [
  { to: '/academy/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/academy/profile', label: '학원정보', icon: Settings },
  { to: '/academy/students', label: '학생관리', icon: Users },
  { to: '/academy/teachers', label: '강사관리', icon: UserCog },
  { to: '/academy/classes', label: '반관리 · 시간표', icon: Layers },
  { to: '/academy/inquiries', label: '신규 상담·레벨테스트', icon: UserPlus },
  { to: '/academy/assignments', label: '숙제관리', icon: ClipboardList },
  { to: '/academy/homework', label: '게임 숙제 현황', icon: ClipboardCheck },
  // 오늘 배운 단원 1클릭 수업 대결방 + 16:9 중계화면 (2026-12-17)
  { to: '/academy/battle', label: '수업 대결방', icon: Swords },
  { to: '/academy/growth', label: '성장 그래프', icon: TrendingUp },
  { to: '/academy/worksheet', label: '시험지·QR 생성기', icon: FileText },
  { to: '/academy/attendance', label: '출석관리', icon: CalendarCheck },
  { to: '/academy/makeup', label: '등하원·보강', icon: CalendarClock },
  { to: '/academy/checkin', label: '등하원 키패드', icon: QrCode },
  { to: '/academy/reports', label: '학부모 리포트', icon: FileBarChart },
  { to: '/academy/games', label: '게임관리', icon: Gamepad2 },
  { to: '/academy/ai-tutor', label: 'AI 튜터', icon: Sparkles },
  { to: '/academy/website', label: '홈페이지 관리', icon: Globe },
  // 학원 공지사항 · 알림 (학원별 AcademyNotice) + 학원 전용 앱 설정 (아이콘·QR·설치 링크) — 2026-12-21
  { to: '/academy/notices', label: '공지·알림', icon: Megaphone, i18n: true },
  { to: '/academy/app', label: '전용 앱 설정', icon: Smartphone, i18n: true },
  { to: '/academy/analytics', label: '학습통계', icon: BarChart3 },
  { to: '/academy/ranking', label: '랭킹', icon: Trophy },
  { to: '/academy/csv-import', label: 'CSV 업로드', icon: Upload },
  { to: '/academy/question-upload', label: '문제 업로드', icon: BookOpen },
  { to: '/academy/wrong-notebook', label: '학생 오답노트', icon: NotebookPen },
  // 왕초보 한국어 6단계 — 한국어 트랙(코리언클릭 국제교육원) 학원에서만 보인다
  { to: '/academy/korean', label: '한국어 6단계', icon: Languages, koreanOnly: true },
  { to: '/academy/theme', label: '게임 UI 테마', icon: Palette, ownerOnly: true },
  { to: '/academy/tuition', label: '원생 수납관리', icon: Wallet, ownerOnly: true },
  { to: '/academy/billing', label: '구독 관리', icon: CreditCard, ownerOnly: true },
];

const BATTLELINGO_TOURNAMENT = 'https://battlelingo.com/tournament';

function battlelingoUrl({ academyName, academyCode, studentName, medium }) {
  const params = new URLSearchParams();
  params.set('utm_source', 'playon');
  params.set('utm_medium', medium || 'academy_menu');
  if (academyName) params.set('academy', academyName);
  if (academyCode) params.set('academy_code', academyCode);
  if (studentName) params.set('student', studentName);
  return `${BATTLELINGO_TOURNAMENT}?${params.toString()}`;
}

const DISABLED_MENU = [];

const TEACHER_MENU_PATHS = [
  '/academy/assignments',
  '/academy/attendance',
  '/academy/makeup',
  '/academy/question-upload',
  '/academy/wrong-notebook',
  '/academy/battle',
];

/**
 * Sidebar 내부 콘텐츠 — Desktop aside와 Mobile drawer가 동일하게 재사용.
 * role filtering 로직이 단일 경로로 유지된다.
 * onNavigate: 메뉴 클릭 시 drawer를 닫기 위한 콜백 (mobile 전용).
 */
function SidebarContent({ onNavigate }) {
  const { academy_name, academy_code, academy_role, academy } = useCurrentAcademy();
  const { t } = useKLang();
  const koreanTrack = isKoreanTrack(academy);
  const battlelingoHref = battlelingoUrl({ academyName: academy_name, academyCode: academy_code, medium: 'academy_menu' });
  const visible = ACTIVE_MENU.filter((item) => !item.koreanOnly || koreanTrack);
  const menuItems = academy_role === 'TEACHER'
    ? visible.filter((item) => TEACHER_MENU_PATHS.includes(item.to))
    : visible.filter((item) => !item.ownerOnly || academy_role === 'ACADEMY_OWNER');

  return (
    <>
      <Link
        to="/"
        onClick={onNavigate}
        className="h-16 flex items-center gap-2.5 px-4 border-b border-slate-200 cursor-pointer transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
      >
        <AcademyLogo size={32} />
        <div className="leading-tight min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">
            {academy_name || 'Academy'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono truncate">
            {academy_code || ''}
          </div>
        </div>
      </Link>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
          메인
        </p>
        {menuItems.map((item) => {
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
              {item.i18n ? t(item.label) : item.label}
            </NavLink>
          );
        })}

        {academy_role !== 'TEACHER' && (
          <>
            <p className="px-3 pt-5 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
              연동
            </p>
            <a
              href={battlelingoHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-amber-50 hover:text-amber-800 transition-colors"
            >
              <Swords className="w-4 h-4 text-amber-500" />
              배틀링고 대회
            </a>

            {DISABLED_MENU.length > 0 && (
              <>
                <p className="px-3 pt-5 pb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  추후 제공 예정
                </p>
                {DISABLED_MENU.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 cursor-not-allowed select-none"
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                      <Lock className="w-3 h-3 ml-auto text-slate-300" />
                    </div>
                  );
                })}
              </>
            )}
          </>
        )}
      </nav>
    </>
  );
}

export default function AcademySidebar() {
  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <SidebarContent />
    </aside>
  );
}

/**
 * Mobile 전용 햄버거 메뉴 + Drawer.
 * Desktop(<lg)에서는 트리거 버튼이 hidden 처리되어 영향 없음.
 * Drawer 내부는 SidebarContent를 재사용하므로 메뉴/role filtering이 단일 경로로 동작.
 */
export function AcademyMobileNav() {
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
        <SheetTitle className="sr-only">학원 메뉴</SheetTitle>
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}