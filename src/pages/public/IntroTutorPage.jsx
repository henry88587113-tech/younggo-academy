import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, ShieldCheck, PhoneCall } from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';

/**
 * IntroTutorPage — 학원 관계자용 소개서(#/intro)나 가맹점 공개 홈페이지(/#/a/{code})
 * 메인에서 '사람 선생님 AI 튜터 체험'으로 들어오는 공개 체험 화면.
 * 로그인 없이 학생 화면과 같은 AiTutorPanel(guest 모드)을 그대로 보여 준다.
 *
 * ?academy=학원이름&code=학원코드 로 들어오면 그 학원 이름으로 튜터가 열리고,
 * 돌아가기 링크도 그 학원 사이트로 바뀐다.
 */
export default function IntroTutorPage() {
  const [params] = useSearchParams();
  const academyName = (params.get('academy') || '').trim();
  const academyCode = (params.get('code') || '').trim();
  const displayName = academyName || 'PLAYON 체험 학원';
  const backTo = academyCode ? `/a/${academyCode}` : '/intro';
  const backLabel = academyCode ? '학원 홈페이지로 돌아가기' : '소개서로 돌아가기';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased break-keep">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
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

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-9">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-bold text-violet-700 ring-1 ring-inset ring-violet-100">
            <Sparkles className="h-3.5 w-3.5" />
            체험 모드 · 로그인 없이 바로
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            학생 화면과 같은 사람 선생님 튜터
          </span>
        </div>

        <h1 className="mt-3 text-[22px] font-extrabold tracking-tight sm:text-[26px]">
          {academyName ? `${academyName} 사람 선생님 AI 튜터` : '사람 선생님 AI 튜터 체험'}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
          마이크로 말하거나 문장을 입력해 보세요. 사람 선생님 아바타가 영어로 실시간 대화를 이어 가고, 문법·표현을 한국어로 바로 짚어 줍니다.
          <br className="hidden sm:block" />
          우리 학원 학생 화면에서는 같은 튜터가 학생 이름과 학원 로고로 열립니다.
        </p>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-indigo-800">
          <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
          <span>
            <b className="font-bold">📞 실시간 음성 대화</b> — 아바타 아래 <b className="font-bold">‘실시간 음성 대화 시작’</b> 버튼을 누르면
            손 대지 않고 말로만 대화합니다. 마이크 권한을 허용해 주세요.
          </span>
        </div>

        <div className="mt-5">
          <AiTutorPanel
            variant="guest"
            academyName={displayName}
            academyCode={academyCode}
            primaryColor="#4F46E5"
          />
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            to={backTo}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
          {academyCode ? (
            <Link
              to="/intro"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600"
            >
              📄 학원 관계자용 소개서 보기
            </Link>
          ) : (
            <Link
              to="/a/ACE-ENG"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600"
            >
              🏫 모범 가맹점(에이스 영어학원) 체험
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
