import React, { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { academySite_getPublic } from '@/lib/academySite';
import { useAcademyManifest } from '@/lib/pwaInstall';
import KoreanRecruit from '@/components/korean/KoreanRecruit.jsx';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';

/**
 * KoreanRecruitPage — 새 수업 방식 원페이지 모집공고 (단독 링크)
 *   #/a/koreanclick/recruit
 *
 * 학원 홈(#/a/koreanclick)의 상단·히어로에서 이 링크로 들어온다.
 * 모집공고 → 앱 설치 → 3분 레벨테스트 → 반 배정까지 이 한 페이지에서 끝난다.
 */
export default function KoreanRecruitPage() {
  const { academyCode } = useParams();
  const { t } = useKLang();
  const location = useLocation();
  const startWithTest = new URLSearchParams(location.search).get('test') === '1';
  const startWithApply = new URLSearchParams(location.search).get('apply') === '1';
  const [loading, setLoading] = useState(true);
  const [academy, setAcademy] = useState(null);
  const [config, setConfig] = useState(null);

  // 모집공고 탭 제목도 학원 이름 | PLAYON 으로 유지한다 (학원 홈에서 넘어와도 기본 제목으로 돌아가지 않게)
  useAcademyManifest({
    academyName: academy?.academy_name || '코리언클릭 국제교육원',
    academyCode: academy?.academy_code || academyCode,
    logoUrl: academy?.logo_url,
    primaryColor: academy?.primary_color,
    enabled: true,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await academySite_getPublic(academyCode);
      if (!active) return;
      if (res.success) {
        setAcademy(res.data.academy);
        setConfig(res.data.config || null);
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [academyCode]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-white"><Loader2 className="h-8 w-8 animate-spin text-slate-300" /></div>;
  }

  return (
    <div className="min-h-screen break-keep bg-white">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link to={`/a/${academyCode}`} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('학원 홈')}
        </Link>
        <div className="flex items-center gap-2">
          <KoreanLangPicker compact />
          <span className="text-[11px] font-semibold text-slate-400">{t('새 수업 방식 · 모집공고')}</span>
        </div>
      </div>
      <KoreanRecruit
        academyCode={academy?.academy_code || academyCode}
        academyName={academy?.academy_name || '코리언클릭 국제교육원'}
        accent={academy?.primary_color || '#B4232A'}
        soft={academy?.secondary_color || '#FFF5F2'}
        logoUrl={academy?.logo_url || ''}
        phone={config?.consultation_phone || config?.phone || ''}
        startWithTest={startWithTest}
        startWithApply={startWithApply}
      />
    </div>
  );
}
