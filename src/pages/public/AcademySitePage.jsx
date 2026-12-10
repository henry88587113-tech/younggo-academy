import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { academySite_getPublic } from '@/lib/academySite';
import AcademyTemplateRenderer from '@/components/academy-website/AcademyTemplateRenderer';
import { Loader2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcademyManifest } from '@/lib/pwaInstall';

export default function AcademySitePage() {
  const { academyCode } = useParams();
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
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-slate-300" />
          <h1 className="text-lg font-semibold text-slate-700 mb-2">
            {error || '사이트를 찾을 수 없습니다.'}
          </h1>
          <p className="text-sm text-slate-400 mb-6">
            학원 코드를 확인해 주세요.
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

  return (
    <AcademyTemplateRenderer
      academy={data.academy}
      config={data.config}
      enabled_games={data.enabled_games}
      is_preview={false}
    />
  );
}