import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { academySite_getPublic } from '@/lib/academySite';
import AcademyTemplateRenderer from '@/components/academy-website/AcademyTemplateRenderer';
import { Loader2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcademyManifest } from '@/lib/pwaInstall';
import KoreanRecruit from '@/components/korean/KoreanRecruit.jsx';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';
import KoreanBrandBadge from '@/components/korean/KoreanBrandBadge.jsx';

export default function AcademySitePage() {
  const { academyCode } = useParams();
  const { t } = useKLang();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // 학원 이름·로고·테마색으로 전용 앱 매니페스트를 즉시 생성한다.
  useAcademyManifest({
    academyName: data?.academy?.academy_name,
    academyCode: data?.academy?.academy_code || academyCode,
    logoUrl: data?.academy?.logo_url,
    primaryColor: data?.academy?.primary_color,
    enabled: !!data?.academy,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      const res = await academySite_getPublic(academyCode);
      if (!active) return;
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.error_message || '사이트를 불러올 수 없습니다.');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [academyCode]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader2 className="w-8 h-8 animate-spin text-slate-300" />
      </div>
    );
  }

  if (error || !data) {
    // 직영(코리언클릭)은 학원 정보를 못 불러와도 모집공고가 비면 안 된다 — 기본값으로 바로 연다.
    // (원장님 시연·해외 네트워크에서 Firestore 가 잠깐 막혀도 첫 화면이 살아 있게)
    if (String(academyCode || '').toLowerCase() === 'koreanclick') {
      return (
        <div className="min-h-screen bg-white">
          <div className="flex flex-wrap items-center justify-center gap-2 bg-amber-50 px-4 py-2 text-center text-[11px] font-semibold text-amber-800">
            <span>{t('학원 정보를 불러오지 못해 기본 모집공고로 열었습니다. (수업·레벨테스트·예습은 그대로 동작합니다)')}</span>
            <KoreanLangPicker compact />
          </div>
          <div className="mx-auto w-full max-w-3xl px-4 pt-3">
            <KoreanBrandBadge />
          </div>
          <KoreanRecruit academyCode="koreanclick" />
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-slate-300" />
          <h1 className="text-lg font-semibold text-slate-700 mb-2">
            {error || t('사이트를 찾을 수 없습니다.')}
          </h1>
          <p className="text-sm text-slate-400 mb-6">
            {t('학원 코드를 확인해 주세요.')}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium"
          >
            PLAYON 홈으로
          </Link>
        </div>
      </div>
    );
  }

  const isKoreanClick = String(academyCode || '').toLowerCase() === 'koreanclick';
  return (
    <>
      {isKoreanClick ? (
        <div className="mx-auto w-full max-w-6xl px-4 pt-3">
          <KoreanBrandBadge accent={data?.academy?.primary_color || '#B4232A'} />
        </div>
      ) : null}
      <AcademyTemplateRenderer
        academy={data.academy}
        config={data.config}
        enabled_games={data.enabled_games}
        is_preview={false}
      />
    </>
  );
}