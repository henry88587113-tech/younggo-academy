import React from 'react';
import { Link } from 'react-router-dom';
import { Languages, Swords } from 'lucide-react';
import ClassBattleLauncher from '@/components/academy/ClassBattleLauncher.jsx';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';

/**
 * AcademyBattle — 원장·강사의 수업 대결방 페이지 (#/academy/battle)
 *
 * 한국어 트랙(코리언클릭)과 영어 가맹점이 같은 화면을 쓴다.
 * 단원(한국어) 또는 레벨(영어)을 고르고 1클릭으로 방을 열면
 *   ① 학생 입장 링크 + QR   ② Zoom 화면 공유용 16:9 중계화면 링크
 * 가 함께 뜬다. 방 목록은 내 학원 것만 보인다(학원별 격리).
 */
export default function AcademyBattle() {
  const { academy_name, academy_code, academy } = useCurrentAcademy();
  const koreanTrack = academy?.track === 'KOREAN' || String(academy_code || '').toLowerCase() === 'koreanclick';

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <Swords className="h-3.5 w-3.5" /> CLASS BATTLE
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">수업 대결방</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {academy_name || '학원'} · 오늘 배운 단원으로 1클릭 대결 · 16:9 중계화면으로 수업 생중계
          </p>
        </div>
        {koreanTrack && (
          <Link
            to="/academy/korean"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Languages className="h-3.5 w-3.5" /> 한국어 6단계 · 숙제 현황
          </Link>
        )}
      </div>

      <ClassBattleLauncher track={koreanTrack ? 'korean' : 'english'} allowTrackSwitch />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[12px] leading-relaxed text-slate-500">
        <p className="font-bold text-slate-700">수업에서 이렇게 쓰세요</p>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5">
          <li>오늘 수업한 단원(한국어) 또는 레벨(영어)을 고르고 <b>이 단원으로 수업 대결방 열기</b>를 누릅니다.</li>
          <li>학생 링크나 QR을 채팅(줌·카톡)에 올리면 학생은 로그인 없이 이름만 넣고 입장합니다.</li>
          <li>줌에서는 <b>중계 링크</b>를 열고 [화면 공유]로 16:9 중계화면을 띄웁니다.</li>
          <li>학생이 문제를 풀면 순위표·진행도가 실시간으로 움직이고, <b>게임 끝내기</b>를 누르면 1~3등 팡파레가 울립니다.</li>
          <li>점수는 학생 학습 이력(주 3회/60분·게임 기록)에 저장되고, 끝난 방은 <b>방 닫기</b>로 정리합니다.</li>
        </ol>
        <p className="mt-2 text-slate-400">
          방·학생·문제는 학원별로 격리되어 다른 학원의 방은 목록에도 중계에도 나타나지 않습니다. (본사 화면 제외)
        </p>
      </div>
    </div>
  );
}
