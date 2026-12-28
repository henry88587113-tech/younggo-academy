import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import PlayonLogo from '@/components/brand/PlayonLogo';
import BgmToggle from '@/components/public/BgmToggle';
import EscapeGame from '@/components/escape/EscapeGame';

/**
 * EscapePage — 로그인 없이 체험하는 미로 방탈출 영어 퀴즈 (#/escape)
 *
 * · 혼자 연습은 서버를 전혀 쓰지 않고 브라우저에서만 돈다. (추가 비용 0원)
 * · 1:1·학원 단체는 방 코드로 Firestore 방 문서 1건만 쓴다.
 * · ?code=ABC123 으로 들어오면 그 방 코드가 미리 채워진다. (선생님이 링크로 바로 공유)
 */
export default function EscapePage() {
  const [params] = useSearchParams();
  const academyName = (params.get('academy') || '').trim();
  const academyCode = (params.get('code') || '').trim();
  const joinCode = (params.get('room') || '').trim();
  // 선생님이 '우리 학원 문제'로 방탈출을 열며 보낸 링크 (#/escape?set=…)
  const initialSetId = (params.get('set') || '').trim();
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

      <main className="mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
            체험 모드 · 로그인 없이
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
            미로 방탈출 · 방탈출 문항 328개(코스당 82)
          </span>
        </div>
        <h1 className="mt-3 text-[22px] font-extrabold tracking-tight sm:text-[26px]">미로 방탈출 영어 퀴즈</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">
          위에서 내려다보는 미로에서 내 아바타를 움직여 잠긴 문을 열고 탈출하세요. 문에 닿으면 플레이온 문제은행(전체 1,652문항) 중 방탈출용 328문항에서
          영어 문제(⌨️ 타이핑 · 🧩 문장 나열 · 4지선다)가 열리고, 맞히면 열쇠를 얻습니다.
          마지막 문은 3~5문제를 연속으로 맞히는 👑 보스 미션! 혼자 연습 · 1:1 대결 · 학원 30명 동시 레이스까지.
          {academyName ? <span className="font-semibold text-slate-600"> {academyName} 학생 화면과 같은 게임입니다.</span> : null}
        </p>

        <div className="mt-4">
          <EscapeGame variant="guest" academyName={academyName} initialJoinCode={joinCode} initialSetId={initialSetId} />
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Link to={backTo} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-slate-800">
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Link>
          <Link to="/honeycomb" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-600">
            🐝 벌집 알파벳 1:1 도 체험하기 <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
