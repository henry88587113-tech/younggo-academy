import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import HoneycombGame from '@/components/honeycomb/HoneycombGame';

/**
 * HoneycombPage — 로그인 없이 체험하는 벌집 알파벳 대결(#/honeycomb)
 * 모범 가맹점·소개서에서 학부모·학생이 바로 눌러 체험한다.
 */
export default function HoneycombPage() {
  const [params] = useSearchParams();
  const academyName = (params.get('academy') || '').trim();
  const academyCode = (params.get('code') || '').trim();
  const backTo = academyCode ? `/a/${academyCode}` : '/';
  const backLabel = academyCode ? '학원 홈페이지로 돌아가기' : 'PLAYON 홈으로';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased break-keep">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to={backTo} className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-700 hover:text-indigo-600">
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          <div className="flex items-center gap-2">
            <BgmToggle />
            <Link to="/" aria-label="PLAYON 본사 홈">
              <PlayonLogo size={26} compact />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-[11px] font-bold text-sky-700 ring-1 ring-inset ring-sky-100">
            체험 모드 · 로그인 없이
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            유치원·초등 벌집 알파벳 1:1
          </span>
        </div>
        <h1 className="mt-3 text-[22px] font-extrabold tracking-tight sm:text-[26px]">벌집 알파벳 1:1 대결 체험</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
          벌집 알파벳 순서 찾기(기본 A~Z 26칸)와 그림만 보고 스펠링을 찾아내는 벌집 단어 맞추기. 두 모드 모두 누를 때마다 원어민 발음이 나오고, 학원 친구와 방 코드로 1:1 대결도 할 수 있어요.
          {academyName ? <span className="font-semibold text-slate-600"> {academyName} 학생 화면과 같은 게임입니다.</span> : null}
        </p>

        <div className="mt-5">
          <HoneycombGame variant="guest" academyName={academyName} />
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link to={backTo} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-slate-800">
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Link>
          <Link to="/reading" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600">
            📖 읽기 쉐도잉도 체험하기
          </Link>
        </div>
      </main>
    </div>
  );
}
