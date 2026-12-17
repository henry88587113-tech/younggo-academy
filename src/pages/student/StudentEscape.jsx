import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, DoorOpen, KeyRound, Radio, Users } from 'lucide-react';
import EscapeGame from '@/components/escape/EscapeGame';
import UsageGuideButton from '@/components/help/UsageGuide';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';

/**
 * StudentEscape — 학생 포털 '미로 방탈출 영어 퀴즈'
 * 혼자 연습 · 1:1 대결 · 학원 단체(최대 30명) · 선생님 중계 화면.
 */
export default function StudentEscape() {
  const { loading, academy_id: academyId, academy_code } = useStudentPlay();
  const [params] = useSearchParams();
  // 선생님이 우리 학원 문제로 방탈출을 열면 ?set=세트id 로 들어온다.
  const initialSetId = (params.get('set') || '').trim();
  // 미로 방탈출은 영어 문제로만 만든다 — 한국어 트랙 학원에는 영어 문항을 내지 않는다.
  const koreanTrack = trackOfAcademy({ academy_code }) === TRACK.KO;
  if (loading) {
    return <div className="flex justify-center py-20 text-sm text-slate-400">불러오는 중…</div>;
  }
  if (koreanTrack) {
    return (
      <div className="mx-auto max-w-md space-y-4 py-16 text-center">
        <DoorOpen className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="text-xl font-bold text-slate-900">한국어 트랙에서는 열리지 않는 화면이에요</h1>
        <p className="text-sm text-slate-500">
          미로 방탈출은 영어 문제로 만든 게임이에요. 한국어 학원에서는 <b>한국어 게임</b>을 이용해 주세요.
        </p>
        <Link to="/student/korean-games" className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">
          한국어 게임으로 이동
        </Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link to="/student/home" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> 홈
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">미로 방탈출 영어 퀴즈</h1>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">NEW</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">추가 과금 0원</span>
          <UsageGuideButton guideId="escape" testId="escape-usage-guide" />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          미로를 걸어 잠긴 문(🔒)을 열고 탈출하세요. 문마다 플레이온 문제은행에서 영어 문제(⌨️ 타이핑 · 🧩 문장 나열 ·
          4지선다)가 랜덤으로 나오고, 맞히면 열쇠를 얻습니다. 마지막 문은 3~5문제 연속 👑 보스 미션!
          친구와 1:1, 또는 학원 친구 30명과 같은 미로에서 동시에 레이스를 즐겨 보세요.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { icon: DoorOpen, title: '혼자 연습', desc: '로그인 없이 바로 · 초등~수능' },
          { icon: KeyRound, title: '잠긴 문 = 영어 문제', desc: '타이핑·문장 나열·4지선다 · 보스 미션' },
          { icon: Users, title: '1:1 · 30명 레이스', desc: '방 코드 하나로 동시 출발' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-3">
            <Icon className="h-4 w-4 text-indigo-500" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">{title}</p>
            <p className="text-[11px] leading-snug text-slate-500">{desc}</p>
          </div>
        ))}
      </div>

      <EscapeGame variant="student" academyId={academyId} initialSetId={initialSetId} />

      <p className="flex items-center gap-1 text-[11px] text-slate-400">
        <Radio className="h-3.5 w-3.5" /> 선생님은 방을 만들 때 '관전만'을 고르면 2분할 중계 화면으로 학급 전체를 볼 수 있습니다.
      </p>
    </div>
  );
}
