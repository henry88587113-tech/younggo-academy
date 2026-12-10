import React, { useState, useEffect } from 'react';
import { academySite_previewMyConfig } from '@/lib/academySite';
import AcademyTemplateRenderer from '@/components/academy-website/AcademyTemplateRenderer';
import { Loader2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * AcademyWebsitePreview
 * 학원 관리자 전용 미리보기 페이지.
 * published 여부와 무관하게 자기 학원의 config로 템플릿을 렌더링한다.
 * ProtectedRoute 안에 있으므로 인증 + Academy 권한 필요.
 */
export default function AcademyWebsitePreview() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await academySite_previewMyConfig();
      if (!active) return;
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.error_message || '미리보기를 불러올 수 없습니다.');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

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
            {error || '미리보기를 불러올 수 없습니다.'}
          </h1>
          <Link
            to="/academy/website"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium mt-4"
          >
            홈페이지 관리로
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
      is_preview={true}
    />
  );
}