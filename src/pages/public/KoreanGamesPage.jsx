import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { academySite_getPublic } from '@/lib/academySite';
import StudentKoreanGames from '@/pages/student/StudentKoreanGames';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';

/**
 * KoreanGamesPage — 한국어 학원 공개 '게임으로 확인' 페이지 (로그인 없이 바로)
 *   #/a/{academyCode}/korean-games
 *
 * 왜 필요한가
 *  · 코리언클릭 국제교육원 수업(#/a/koreanclick/korean)은 원래 로그인 없이 열린다(무료 수업).
 *    그 흐름에서 '외운 카드로 바로 게임'까지 이어지도록 공개 게임 페이지를 둔다.
 *  · 영어 학원(en) 주소로 들어오면 한국어 문제를 한 건도 내지 않고 안내만 보여 준다.
 *  · 출제·채점 모두 브라우저에서 계산 → Firestore 읽기·쓰기 0회.
 */
export default function KoreanGamesPage() {
  const { academyCode } = useParams();
  const [academy, setAcademy] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await academySite_getPublic(academyCode);
      if (!active) return;
      if (res?.success) setAcademy(res.data.academy);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [academyCode]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    );
  }

  const code = academy?.academy_code || academyCode;
  if (trackOfAcademy({ academy_code: code, track: academy?.track }) !== TRACK.KO) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-6 py-20 text-center">
        <h1 className="text-xl font-bold text-slate-900">한국어 학원 전용 페이지예요</h1>
        <p className="text-sm text-slate-500">이 학원은 영어 트랙이라 한국어 문제를 내지 않아요.</p>
        <Link to={`/a/${code}`} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">
          <ArrowLeft className="h-4 w-4" /> 학원 홈
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <StudentKoreanGames
        embed
        academyCode={code}
        academyName={academy?.academy_name || '코리언클릭 국제교육원'}
      />
    </div>
  );
}
