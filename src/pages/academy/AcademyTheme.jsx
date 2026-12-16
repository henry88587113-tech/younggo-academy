import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gamepad2 } from 'lucide-react';
import GameUiThemeAdmin from '@/components/admin/GameUiThemeAdmin';
import UsageGuideButton from '@/components/help/UsageGuide';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';

/**
 * AcademyTheme — 원장님 화면 [🎨 게임 UI 테마 선택]
 * /academy/theme
 *
 *  · 테마 A(클린 화이트, 기본)·B(전자칠판)·C(프리미엄 네이비)를 고르고 저장하면
 *    플레이온 모든 학습게임·학생 화면에 실시간 반영된다.
 */
export default function AcademyTheme() {
  const { academy_name, academy_role } = useCurrentAcademy();
  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="academy-theme-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/academy/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            🎨 게임 UI 테마
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">원장·관리자</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            학원 학생들이 보는 게임 화면의 색과 글씨 크기를 한 번에 바꿉니다.
            <b className="text-slate-700"> 기본값은 A 클린 화이트</b>이고, 저장하면 학생 화면에 새로고침 없이 바로 적용돼요.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="admin-theme" testId="theme-usage-guide" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            {academy_name || '우리 학원'} · {academy_role === 'TEACHER' ? '선생님' : '원장님'}
          </span>
        </div>
      </div>

      <GameUiThemeAdmin updatedBy={academy_name || 'academy-owner'} gameLink="/student/games" />

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-800">
          <Gamepad2 className="h-4 w-4 text-indigo-500" /> 테마별로 어울리는 곳
        </p>
        <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-slate-600">
          <li>· <b>A 클린 화이트</b> — 학생 개인 폰·태블릿, 학부모가 보는 화면 (기본)</li>
          <li>· <b>B 전자칠판 고가독성</b> — 교실 전자칠판·대형 태블릿 (3~5m 거리에서도 큰 글씨)</li>
          <li>· <b>C 프리미엄 네이비</b> — 원장님 상담·B2B 제안·학부모 리포트</li>
        </ul>
        <p className="mt-2 text-[11.5px] text-slate-400">
          테마는 학원 하나에 하나입니다. 수업 전에 바꿔 두면 모든 반 학생에게 함께 적용됩니다.
        </p>
      </div>
    </div>
  );
}
