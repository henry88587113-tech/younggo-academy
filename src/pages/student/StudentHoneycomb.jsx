import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Zap, Timer, Mic, Users } from 'lucide-react';
import HoneycombGame from '@/components/honeycomb/HoneycombGame';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';
import KoreanTrackNotice from '@/components/korean/KoreanTrackNotice';

/**
 * StudentHoneycomb — 학생 포털 '벌집 알파벳 1:1 대결'
 * 유치원·초등 눈높이 알파벳/단어 순서 찾기. 혼자·한 폰 2인·온라인 학원 친구 대결.
 */
export default function StudentHoneycomb() {
  const { academy_code } = useStudentPlay();
  if (trackOfAcademy({ academy_code }) === TRACK.KO) return <KoreanTrackNotice />;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link to="/student/home" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> 홈
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">벌집 알파벳 대결</h1>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">NEW</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">추가 과금 0원</span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          벌집 알파벳 순서 찾기(기본 A~Z 26칸)와 그림을 보고 스펠링을 직접 찾는 벌집 단어 맞추기 — 두 가지 모드로 톡톡! 누를 때마다 원어민 발음이 나오고, 학원 친구와 1:1로 겨룰 수 있어요.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { icon: Zap, title: '① A~Z 26칸 (기본)', desc: '들어가자마자 A부터 Z까지 · 대/소문자' },
          { icon: Timer, title: '② 벌집 단어 맞추기', desc: '그림 보고 스펠링 · 힌트 · 연속 플레이' },
          { icon: Users, title: '1:1 대결', desc: '혼자 · 한 폰 2인 · 온라인 방 코드' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-3">
            <Icon className="h-4 w-4 text-indigo-500" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">{title}</p>
            <p className="text-[11px] leading-snug text-slate-500">{desc}</p>
          </div>
        ))}
      </div>

      <HoneycombGame variant="student" />
      <p className="flex items-center gap-1 text-[11px] text-slate-400">
        <Mic className="h-3.5 w-3.5" /> 발음은 브라우저 음성(Web Speech)으로 재생되어 서버 비용이 들지 않습니다.
      </p>
    </div>
  );
}
