import React from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { Building2, LogOut, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HQMobileNav } from './HQSidebar';
import { Badge } from '@/components/ui/badge';
import HqAiAssistant from './HqAiAssistant';
import BgmToggle from '@/components/public/BgmToggle';

function roleLabel(role) {
  const map = {
    admin: 'HQ 관리자',
    user: '일반 사용자',
  };
  return map[role] || role || '-';
}

export default function HQHeader() {
  const { user, logout } = useAuth();
  const { selectedAcademy, clearAcademy } = useSelectedAcademy();

  return (
    <header className="h-16 shrink-0 border-b border-slate-200 bg-white px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 min-w-0">
        <HQMobileNav />
        <h1 className="text-base font-semibold text-slate-900 hidden sm:block">
          PLAYON HQ
        </h1>
      </div>

      <div className="flex items-center gap-3 lg:gap-5">
        {/* 현재 선택된 학원 */}
        <div className="hidden md:flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] uppercase tracking-wider text-slate-400">
              선택 학원
            </span>
            {selectedAcademy ? (
              <span className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                {selectedAcademy.academy_name}
                <ChevronRight className="w-3 h-3 text-slate-400" />
                <span className="text-xs text-slate-500 font-mono">
                  {selectedAcademy.academy_code}
                </span>
              </span>
            ) : (
              <span className="text-sm text-slate-400">선택 없음</span>
            )}
          </div>
          {selectedAcademy && (
            <>
              <Building2
                className="w-4 h-4 text-slate-400"
                style={{ color: selectedAcademy.primary_color }}
              />
              <button
                onClick={clearAcademy}
                aria-label="선택 해제"
                className="ml-0.5 p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* 🎵 배경음악 ON/OFF — 모든 게임 공통 · localStorage(playon_bgm_v1) 기억 */}
        <BgmToggle />

        {/* 본사 AI 비서 — 원장님 화면과 동일한 위치·스타일 */}
        <HqAiAssistant />

        {/* 사용자 정보 */}
        <div className="flex items-center gap-3">
          <div className="text-right leading-tight hidden sm:block">
            <div className="text-sm font-medium text-slate-900">
              {user?.full_name || user?.email || '사용자'}
            </div>
            <Badge variant="secondary" className="text-[10px] mt-0.5">
              {roleLabel(user?.role)}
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
      </div>
    </header>
  );
}