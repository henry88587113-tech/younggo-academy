import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2 } from 'lucide-react';
import GameUiThemeAdmin from '@/components/admin/GameUiThemeAdmin';
import UsageGuideButton from '@/components/help/UsageGuide';

/**
 * HQTheme — 본사 화면 [🎨 게임 UI 테마 선택]
 * /hq/theme
 *
 *  · 플레이온 전체(모든 학원·학생)에 적용되는 게임 UI 테마를 정한다.
 *  · 저장 → Firestore `_meta/game_ui_theme` → 학생 게임 화면에 실시간 반영.
 */
export default function HQTheme() {
  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="hq-theme-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/hq/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            🎨 게임 UI 테마
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">본사</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            모든 가맹 학원의 학습게임 화면 테마를 정합니다.
            <b className="text-slate-700"> 기본값은 A 클린 화이트</b>이고, 저장하면 각 학원 학생 화면에 실시간 반영돼요.
            (가맹 학원 원장님이 자기 학원 화면에서 직접 바꿀 수도 있습니다)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="admin-theme" testId="theme-usage-guide" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            <Building2 className="h-3.5 w-3.5" /> 본사 관리자
          </span>
        </div>
      </div>

      <GameUiThemeAdmin updatedBy="hq" gameLink="/student/games" />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[12px] leading-relaxed text-slate-600">
        <p className="font-bold text-slate-800">B2B 제안·상담 때 이렇게 쓰세요</p>
        <ul className="mt-2 space-y-1.5">
          <li>· 학원 상담·발표 자리에서는 <b>C 프리미엄 네이비</b>로 바꾸면 화면이 훨씬 고급스럽게 보입니다.</li>
          <li>· 교실 전자칠판 시연에서는 <b>B 전자칠판 고가독성</b>을 쓰면 뒤쪽 자리에서도 문제가 잘 보입니다.</li>
          <li>· 시연이 끝나면 <b>A 클린 화이트</b>로 되돌려 두세요(학생 개인 폰에 가장 편합니다).</li>
        </ul>
      </div>
    </div>
  );
}
