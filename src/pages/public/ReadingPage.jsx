import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import ReadingShadowingPlayer from '@/components/reading/ReadingShadowingPlayer';

/**
 * ReadingPage — 로그인 없이 체험하는 읽기 쉐도잉(#/reading)
 * 모범 가맹점(#/a/ACE-ENG)과 소개서에서 학생·학부모가 바로 눌러 체험한다.
 * ?academy=학원이름&code=학원코드 로 들어오면 학원 이름이 표시되고 돌아가기 링크가 그 학원으로 바뀐다.
 */
export default function ReadingPage() {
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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-bold text-violet-700 ring-1 ring-inset ring-violet-100">
            체험 모드 · 로그인 없이
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            가사 싱크형 리딩 쉐도잉
          </span>
        </div>
        <h1 className="mt-3 text-[22px] font-extrabold tracking-tight sm:text-[26px]">읽기 쉐도잉 체험</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
          지나간 줄은 흐리게, 지금 읽는 줄은 가운데 크게. 한 줄씩 따라 읽으며 발음과 억양을 익혀 보세요.
          {academyName ? <span className="font-semibold text-slate-600"> {academyName} 학생 화면과 같은 연습입니다.</span> : null}
        </p>

        <div className="mt-5">
          <ReadingShadowingPlayer variant="guest" academyName={academyName} />
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            to={backTo}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Link>
          <Link
            to="/intro/tutor"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600"
          >
            👩‍🏫 사람 선생님 AI 튜터도 체험하기
          </Link>
        </div>
      </main>
    </div>
  );
}
