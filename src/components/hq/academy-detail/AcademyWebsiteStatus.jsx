import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Globe, Loader2 } from 'lucide-react';

/**
 * AcademyWebsiteStatus
 * AcademySiteConfig READ ONLY 상태 확인.
 * HQ에서 편집 기능 없음 — 학원 관리자 포털에서 설정.
 * /academy/website 링크 금지.
 */
export default function AcademyWebsiteStatus({ academyId, academyCode }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const configs = await base44.entities.AcademySiteConfig.filter({ academy_id: academyId });
        if (cancelled) return;
        setConfig(configs && configs.length > 0 ? configs[0] : null);
      } catch {
        if (!cancelled) setConfig(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [academyId]);

  if (loading) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          홈페이지 정보를 불러오는 중...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Globe className="w-4 h-4 text-slate-500" />
          학원 홈페이지
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {config ? (
          <>
            <div className="flex items-center gap-2">
              <Badge variant={config.published ? 'default' : 'secondary'} className="text-xs">
                {config.published ? '공개 중' : '비공개'}
              </Badge>
              {config.template_id && (
                <span className="text-xs text-slate-500 font-mono">{config.template_id}</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">공개 경로:</span>
              <Link
                to={`/a/${academyCode}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline font-mono text-xs"
              >
                #/a/{academyCode}
              </Link>
            </div>
            {config.site_title && (
              <p className="text-sm text-slate-600 truncate">{config.site_title}</p>
            )}
            {config.custom_domain && (
              <div className="flex flex-wrap items-center gap-2 text-sm pt-2 border-t border-slate-100">
                <span className="text-slate-500">개인 도메인:</span>
                <span className="font-mono text-xs text-slate-800">{config.custom_domain}</span>
                <Badge variant="secondary" className="text-[10px]">
                  {config.custom_domain_status === 'CONNECTED' ? '연결 완료' : '본사 확인 중'}
                </Badge>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-400">홈페이지 설정이 없습니다.</p>
        )}
        <p className="text-xs text-slate-400 pt-2 border-t border-slate-100">
          ※ 홈페이지는 학원 관리자 포털에서 설정합니다. HQ는 상태 확인만 가능합니다.
        </p>
      </CardContent>
    </Card>
  );
}