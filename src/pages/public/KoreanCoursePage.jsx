import React, { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { academySite_getPublic } from '@/lib/academySite';
import KoreanStudyHub from '@/components/korean/KoreanStudyHub.jsx';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';
import KoreanBrandBadge from '@/components/korean/KoreanBrandBadge.jsx';
import BgmToggle from '@/components/public/BgmToggle';

/**
 * KoreanCoursePage — 코리언클릭 국제교육원 학생 학습 홈 (로그인 없이 바로)
 *   #/a/koreanclick/korean
 *
 * 웹진 예습 → 게임 → 주간 그래프(🔴 빨간불) → 학생증·수료증을 한 화면에서 이어 준다.
 * 반 배정 전이면 3분 레벨테스트가 먼저 열린다. 진행은 이 브라우저에 저장되고,
 * 이름을 넣으면 학원(Firestore)에도 함께 남는다.
 */
export default function KoreanCoursePage() {
  const { academyCode } = useParams();
  const location = useLocation();
  const { t } = useKLang();
  /**
   * 탭 바로 열기 — #/a/koreanclick/korean?tab=speak
   * 2027 신청 완료 화면의 [2] 30초 자기소개(Before) 영상 버튼이 이 주소로 들어온다.
   */
  const initialTab = new URLSearchParams(location.search).get('tab') || 'prep';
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
          <ArrowLeft className="h-3.5 w-3.5" /> {t('학원 홈')}
        </Link>
        <div className="flex items-center gap-2">
          <BgmToggle />
          <Link
            to={`/a/${academyCode}/korean-games`}
            data-testid="korean-games-link"
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-slate-800"
          >
            🎮 {t('게임으로 확인')}
          </Link>
          <KoreanLangPicker compact />
          <span className="text-[11px] font-semibold text-slate-400">Korean Starter · 6 Steps</span>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl px-4 pt-3 sm:px-6">
        <KoreanBrandBadge accent={academy?.primary_color || '#B4232A'} />
      </div>

      {error ? (
        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      ) : (
        <KoreanStudyHub
          academyCode={academy?.academy_code || academyCode}
          academyName={academy?.academy_name || '코리언클릭 국제교육원'}
          primaryColor={academy?.primary_color || '#B4232A'}
          secondaryColor={academy?.secondary_color || '#FFF5F2'}
          initialTab={initialTab}
        />
      )}
    </div>
  );
}
