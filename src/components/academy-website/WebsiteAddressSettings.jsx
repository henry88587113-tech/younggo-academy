import React, { useEffect, useMemo, useState } from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import {
  changeAcademyCode,
  setCustomDomain,
  buildPublicUrl,
  CNAME_TARGET,
  DOMAIN_STEPS,
  copyText,
} from '@/lib/siteAddress';
import { normalizeAcademyCode, validateAcademyCode } from '@/server/shared/franchiseSite.ts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import {
  Globe,
  Copy,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Link2,
  AlertTriangle,
  Info,
  ChevronDown,
} from 'lucide-react';

const DOMAIN_STATUS_META = {
  NONE: { label: '미접수', className: 'bg-slate-100 text-slate-500 border-slate-200' },
  REQUESTED: { label: '본사 확인 중', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONNECTED: { label: '연결 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

/**
 * WebsiteAddressSettings — 원장님 [홈페이지 관리]의 '🌐 사이트 주소 · 도메인 설정'
 *
 * ① 바로 바뀌는 고유 주소(슬러그): 저장하면 #/a/{code} 공개 주소가 즉시 새 코드로 열린다.
 * ② 개인 도메인: 입력하면 본사에 접수된다. DNS(CNAME) 설정과 본사 확인이 끝나야 실제로 열린다.
 */
export default function WebsiteAddressSettings({ config, onConfigChange }) {
  const { academy_code, refresh } = useCurrentAcademy();
  const { toast } = useToast();

  const [slug, setSlug] = useState(academy_code || '');
  const [slugSaving, setSlugSaving] = useState(false);
  const [slugError, setSlugError] = useState('');
  const [domain, setDomain] = useState(config?.custom_domain || '');
  const [domainSaving, setDomainSaving] = useState(false);
  const [domainError, setDomainError] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setSlug(academy_code || '');
  }, [academy_code]);

  useEffect(() => {
    setDomain(config?.custom_domain || '');
  }, [config?.custom_domain]);

  const normalizedSlug = normalizeAcademyCode(slug);
  const slugChanged = normalizedSlug && normalizedSlug !== String(academy_code || '').toLowerCase();
  const currentUrl = buildPublicUrl(academy_code);
  const nextUrl = buildPublicUrl(normalizedSlug || academy_code);
  const domainStatus = config?.custom_domain_status || 'NONE';
  const domainMeta = DOMAIN_STATUS_META[domainStatus] || DOMAIN_STATUS_META.NONE;

  const slugPreviewError = useMemo(() => (normalizedSlug ? validateAcademyCode(normalizedSlug) : ''), [normalizedSlug]);

  const copy = async (text, label) => {
    const ok = await copyText(text);
    toast({ title: ok ? `${label} 복사되었습니다.` : '복사에 실패했습니다.', variant: ok ? undefined : 'destructive' });
  };

  const saveSlug = async () => {
    setSlugError('');
    if (slugPreviewError) {
      setSlugError(slugPreviewError);
      return;
    }
    if (/[A-Z]/.test(slug.trim())) {
      // normalize 가 소문자로 바꾸지만, 사용자가 대문자를 넣은 사실을 알려 준다
      toast({ title: '영문 소문자로 저장됩니다.', description: normalizedSlug });
    }
    setSlugSaving(true);
    const res = await changeAcademyCode(normalizedSlug);
    setSlugSaving(false);
    if (res?.success) {
      if (refresh) await refresh();
      toast({
        title: res.data?.changed ? '사이트 주소가 변경되었습니다.' : '이미 쓰고 있는 주소입니다.',
        description: `#/a/${res.data?.academy?.academy_code || normalizedSlug}`,
      });
    } else {
      setSlugError(res?.error_message || '주소 변경에 실패했습니다.');
    }
  };

  const saveDomain = async (value) => {
    setDomainError('');
    setDomainSaving(true);
    const res = await setCustomDomain(value);
    setDomainSaving(false);
    if (res?.success) {
      if (onConfigChange) onConfigChange(res.data.config);
      toast({
        title: value.trim()
          ? '개인 도메인 연결을 본사에 접수했습니다.'
          : '도메인 접수를 취소했습니다.',
        description: value.trim()
          ? `DNS CNAME 값을 ${CNAME_TARGET} 로 설정해 주세요. 본사 확인 후 연결됩니다.`
          : undefined,
      });
    } else {
      setDomainError(res?.error_message || '도메인 접수에 실패했습니다.');
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm" data-testid="website-address-settings">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Globe className="w-4 h-4 text-slate-400" />
          🌐 사이트 주소 · 도메인 설정
        </CardTitle>
        <p className="text-xs text-slate-500 mt-1">
          학원 사이트 주소를 우리 학원 이름으로 바꾸고, 보유하신 개인 도메인을 연결할 수 있습니다.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* ① 슬러그 */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-500" />
            <Label className="text-sm font-semibold text-slate-800">학원 고유 주소 (슬러그)</Label>
            <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
              저장 즉시 변경
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden bg-white">
              <span className="px-2.5 py-2 text-xs text-slate-400 bg-slate-50 border-r border-slate-200 font-mono">#/a/</span>
              <Input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveSlug()}
                placeholder="gangnam-ace"
                className="border-0 focus-visible:ring-0 font-mono w-52 h-9 rounded-none"
                data-testid="slug-input"
              />
            </div>
            <Button size="sm" onClick={saveSlug} disabled={slugSaving || !slugChanged} data-testid="slug-save">
              {slugSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              주소 저장
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-slate-500"
              onClick={() => copy(nextUrl, '사이트 주소가')}
            >
              <Copy className="w-3.5 h-3.5 mr-1" /> 복사
            </Button>
          </div>

          {(slugError || (slugChanged && slugPreviewError)) && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {slugError || slugPreviewError}
            </p>
          )}
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-500 space-y-1">
            <p>
              현재 주소: <span className="font-mono text-slate-700">#/a/{academy_code}</span>
            </p>
            {slugChanged && !slugPreviewError && (
              <p className="text-indigo-600">
                저장하면 <span className="font-mono">#/a/{normalizedSlug}</span> 로 바뀌고, 이전 주소는 더 이상 열리지 않습니다.
              </p>
            )}
            <p className="text-slate-400">영문 소문자·숫자·하이픈(-) 3~24자. 다른 학원이 쓰는 주소는 사용할 수 없습니다.</p>
          </div>
        </div>

        <div className="border-t border-slate-100" />

        {/* ② 개인 도메인 */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-500" />
            <Label className="text-sm font-semibold text-slate-800">개인 도메인 연결 (선택)</Label>
            <Badge variant="outline" className={`text-[10px] ${domainMeta.className}`}>{domainMeta.label}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="예) ace-english.kr"
              className="font-mono w-full sm:w-72"
              data-testid="domain-input"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => saveDomain(domain)}
              disabled={domainSaving}
              data-testid="domain-save"
            >
              {domainSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Link2 className="w-4 h-4 mr-1.5" />}
              도메인 접수
            </Button>
            {config?.custom_domain && (
              <Button size="sm" variant="ghost" className="text-slate-500" onClick={() => saveDomain('')} disabled={domainSaving}>
                접수 취소
              </Button>
            )}
          </div>

          {domainError && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {domainError}
            </p>
          )}

          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-[11px] text-amber-900 leading-relaxed flex gap-2">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              <b>개인 도메인은 도메인 구매 후 CNAME(<span className="font-mono">{CNAME_TARGET}</span>) 연결 및 본사 확인이 필요합니다.</b>{' '}
              입력하시면 연결 방법을 안내하고 본사에 접수됩니다. 도메인 구매·DNS 설정·인증서 발급까지 끝나야 실제로 열리며,
              보통 신청 후 10분~24시간이 걸립니다.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="w-full flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <span>CNAME 연결 안내 보기 (4단계)</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showGuide ? 'rotate-180' : ''}`} />
          </button>

          {showGuide && (
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
              {DOMAIN_STEPS.map((step) => (
                <div key={step.title} className="px-3 py-2.5">
                  <p className="text-xs font-semibold text-slate-800">{step.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{step.body}</p>
                </div>
              ))}
              <div className="px-3 py-2.5 bg-slate-50">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">CNAME 값</span>
                  <code className="text-[11px] font-mono text-slate-800 bg-white border border-slate-200 rounded px-2 py-0.5">
                    {CNAME_TARGET}
                  </code>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() => copy(CNAME_TARGET, 'CNAME 값이')}
                  >
                    <Copy className="w-3 h-3 mr-1" /> 복사
                  </Button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  ※ 이 화면에서 도메인을 입력해도 즉시 연결되지는 않습니다. 본사가 도메인 소유 확인 후 등록합니다.
                </p>
              </div>
            </div>
          )}

          {config?.custom_domain && (
            <div className="rounded-lg border border-slate-200 px-3 py-2 text-[11px] text-slate-500">
              접수한 도메인: <span className="font-mono text-slate-800">{config.custom_domain}</span>
              {config.custom_domain_requested_at && (
                <span className="text-slate-400"> · {new Date(config.custom_domain_requested_at).toLocaleString('ko-KR')} 접수</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <Button size="sm" variant="outline" asChild>
            <a href={`#/a/${academy_code}`} target="_blank" rel="noreferrer">
              <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> 현재 공개 사이트 열기
            </a>
          </Button>
          <span className="text-[11px] text-slate-400 font-mono break-all">{currentUrl}</span>
        </div>
      </CardContent>
    </Card>
  );
}
