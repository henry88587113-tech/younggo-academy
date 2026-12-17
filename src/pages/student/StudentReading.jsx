import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Headphones, Mic, Sparkles } from 'lucide-react';
import ReadingShadowingPlayer from '@/components/reading/ReadingShadowingPlayer';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';
import KoreanTrackNotice from '@/components/korean/KoreanTrackNotice';

/**
 * StudentReading — 학생 포털 '읽기 쉐도잉'
 * 가사 싱크처럼 한 줄씩 따라 읽으며 발음·억양을 익힌다. 서버 호출 없이 브라우저 음성만 사용.
 */
export default function StudentReading() {
  const { academy_code } = useStudentPlay();
  if (trackOfAcademy({ academy_code }) === TRACK.KO) return <KoreanTrackNotice />;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link to="/student/home" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> 홈
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">읽기 쉐도잉</h1>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">NEW</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">통신비 0원</span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          노래방 가사처럼 한 줄씩 흐르는 문장을 따라 읽어 보세요. 지금 줄만 밝게 보이고, 발음 힌트와 뜻을 켜고 끌 수 있어요.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { icon: Headphones, title: '한 줄씩 자동 재생', desc: '0.75x·1.0x 속도, 줄을 누르면 그 줄부터' },
          { icon: Mic, title: '따라 말하기 채점', desc: '마이크로 읽으면 단어 일치율을 바로 확인' },
          { icon: Sparkles, title: '초등·중등·고등·수능', desc: '코스별 대화·지문 12편' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-3">
            <Icon className="h-4 w-4 text-indigo-500" />
            <p className="mt-1.5 text-xs font-bold text-slate-800">{title}</p>
            <p className="text-[11px] leading-snug text-slate-500">{desc}</p>
          </div>
        ))}
      </div>

      <ReadingShadowingPlayer variant="student" />
    </div>
  );
}
