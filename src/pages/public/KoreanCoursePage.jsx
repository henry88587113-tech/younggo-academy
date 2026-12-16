import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { academySite_getPublic } from '@/lib/academySite';
import KoreanCourse from '@/components/korean/KoreanCourse';

/**
 * KoreanCoursePage — 왕초보 한국어 6단계 (로그인 없이 바로)
 *   #/a/koreanclick/korean
 *
 * 외국인 학습자가 링크만 받아 바로 시작할 수 있게 로그인을 요구하지 않는다.
 * 진행은 이 브라우저에 저장되고, 학생 계정으로 로그인하면 학원에도 남는다.
 */
export default function KoreanCoursePage() {
  const { academyCode } = useParams();
  const [loading, setLoading] = useState(true);
  const [academy, setAcademy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await academySite_getPublic(academyCode);
      if (!active) return;
      if (res.success) {
        setAcademy(res.data.academy);
        setError(null);
      } else {
        // 사이트 공개 전(설정 미완)에도 수업은 열려야 한다 — 학원 이름만 기본값으로
        setAcademy(null);
        setError(null);
      }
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

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <Link
          to={`/a/${academyCode}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> 학원 홈
        </Link>
        <span className="text-[11px] font-semibold text-slate-400">Korean Starter · 6 Steps</span>
      </div>

      {error ? (
        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      ) : (
        <KoreanCourse
          academyCode={academy?.academy_code || academyCode}
          academyName={academy?.academy_name || '코리언클릭 국제교육원'}
          primaryColor={academy?.primary_color || '#B4232A'}
          secondaryColor={academy?.secondary_color || '#FFF5F2'}
        />
      )}
    </div>
  );
}
