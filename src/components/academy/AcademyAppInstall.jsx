import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { Copy, Download, CheckCircle2, ShieldCheck, Share } from 'lucide-react';
import { useInstallPrompt, isIOS, isAndroid, isStandalone, buildAcademyManifest, academyAppUrl } from '@/lib/pwaInstall';
import { copyText } from '@/lib/parentReport';

/**
 * AcademyAppInstall — 학원 이름·로고에 맞춘 전용 앱(PWA) 설치 버튼 + 설치 안내 모달 (₩0)
 *
 * - 누르면 [📱 <학원명> 전용 앱 설치] 모달이 바로 열린다.
 *   · Android Chrome: beforeinstallprompt 가 잡혀 있으면 [지금 1탭으로 설치] 버튼으로 네이티브 설치창을 띄운다.
 *     (프롬프트가 없으면 Chrome 메뉴 ⋮ → '앱 설치 / 홈 화면에 추가' 단계를 안내)
 *   · iPhone Safari: 공유(⬆️) → '홈 화면에 추가' → '추가' 단계를 안내
 *   · 앱스토어 없이 홈 화면에 바로 추가하는 무료 웹앱(PWA)이라는 점을 솔직하게 한 줄로 적어 둔다.
 * - 모든 화면 문구는 useKLang().t() 로 6개국어(ko·en·ja·vi·id·zh) 번역한다.
 */
export default function AcademyAppInstall({
  academyName,
  academyCode,
  logoUrl,
  primaryColor = '#2563EB',
  textColor = '#FFFFFF',
  variant = 'button',
  tone = 'onDark',
  className = '',
  shortLabel = false,
}) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState(() => (isIOS() ? 'ios' : 'android'));
  const [copied, setCopied] = useState(false);
  const [manualHint, setManualHint] = useState(false);
  const { canPrompt, installed, promptInstall } = useInstallPrompt();
  const { toast } = useToast();
  const { t } = useKLang();
  const standalone = isStandalone();

  const displayName = (academyName || '').trim() || t('우리 학원');
  const installUrl = academyAppUrl(academyCode);
  const manifest = useMemo(
    () =>
      buildAcademyManifest({
        academyName: displayName,
        academyCode,
        logoUrl,
        primaryColor,
        description: t('{name} 학생 학습·출석·보강 미션 앱 (PLAYON)', { name: displayName }),
      }),
    [displayName, academyCode, logoUrl, primaryColor, t],
  );
  const iconSrc = logoUrl || manifest.icons?.[0]?.src || '';
  const installLabel = t('📱 {name} 전용 앱 설치', { name: displayName });

  const openInstall = () => {
    setManualHint(false);
    setCopied(false);
    setPlatform(isIOS() ? 'ios' : 'android');
    setOpen(true);
  };

  async function handleDirectInstall() {
    if (canPrompt) {
      const result = await promptInstall();
      if (result.outcome === 'accepted') {
        toast({ title: t('{name} 전용 앱 설치를 시작했어요.', { name: displayName }) });
        setOpen(false);
      }
      return;
    }
    setPlatform(isIOS() ? 'ios' : isAndroid() ? 'android' : 'android');
    setManualHint(true);
  }

  async function handleCopyLink() {
    const ok = await copyText(installUrl);
    setCopied(ok);
    if (ok) toast({ title: t('{name} 전용 앱 설치 링크를 복사했어요.', { name: displayName }) });
    setTimeout(() => setCopied(false), 2000);
  }

  const trigger = (() => {
    if (variant === 'card') {
      return (
        <button
          type="button"
          onClick={openInstall}
          data-testid="academy-app-install-open"
          className={`w-full text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow ${className}`}
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center shrink-0 bg-white border border-slate-100">
              {iconSrc ? (
                <img src={iconSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                <Download className="w-6 h-6 text-white" style={{ color: primaryColor }} />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 break-keep">{installLabel}</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {t('홈 화면에 {name} 아이콘이 생겨요. 오늘의 학습·보강 미션을 앱처럼 바로 엽니다.', { name: manifest.short_name })}
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: primaryColor }}>
                {t('설치 안내 보기')}
              </span>
            </div>
          </div>
        </button>
      );
    }
    if (variant === 'light') {
      return (
        <button
          type="button"
          onClick={openInstall}
          data-testid="academy-app-install-open"
          className={`inline-flex max-w-full items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/30 text-white text-sm font-semibold hover:bg-white/20 transition-colors ${className}`}
        >
          <span className="truncate">{shortLabel ? t('앱 설치') : installLabel}</span>
        </button>
      );
    }
    if (variant === 'ghost') {
      // 밝은/어두운 히어로 위에 올리는 외곽선 버튼
      const light = tone === 'onLight';
      return (
        <button
          type="button"
          onClick={openInstall}
          data-testid="academy-app-install-open"
          className={`inline-flex max-w-full items-center gap-2 px-5 py-3 text-sm font-semibold transition-colors ${className}`}
          style={{
            borderRadius: 999,
            color: light ? '#1F2937' : '#FFFFFF',
            border: `1px solid ${light ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.35)'}`,
            backgroundColor: light ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.10)',
          }}
        >
          <span className="truncate">{shortLabel ? t('앱 설치') : installLabel}</span>
        </button>
      );
    }
    if (variant === 'header') {
      // 공개 사이트 헤더용 컴팩트 버튼
      return (
        <button
          type="button"
          onClick={openInstall}
          data-testid="academy-app-install-open"
          className={`inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-bold hover:opacity-80 transition-opacity ${className}`}
          style={{ color: primaryColor, border: `1px solid ${primaryColor}55`, borderRadius: 999 }}
        >
          <span className="text-[13px] leading-none">📱</span>
          {t('앱 설치')}
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={openInstall}
        data-testid="academy-app-install-open"
        className={`inline-flex max-w-full items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity ${className}`}
        style={{ backgroundColor: primaryColor, color: textColor }}
      >
        <span className="truncate">{shortLabel ? t('앱 설치') : installLabel}</span>
      </button>
    );
  })();

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[92vh] w-[calc(100vw-24px)] max-w-md overflow-y-auto p-4 sm:p-6"
          data-testid="academy-install-modal"
        >
          <DialogHeader>
            <DialogTitle className="text-base leading-snug break-keep">
              {installLabel}
            </DialogTitle>
            <DialogDescription className="text-[11.5px] text-slate-500">
              {t('앱스토어 없이 홈 화면에 바로 추가하는 전용 앱이에요.')}
            </DialogDescription>
          </DialogHeader>

          {/* 홈 화면에 생길 아이콘 미리보기 */}
          <div className="rounded-2xl bg-slate-900 p-4" data-testid="academy-install-preview">
            <div className="flex items-center justify-center gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <div className="h-16 w-16 overflow-hidden rounded-[18px] bg-white shadow-lg">
                  {iconSrc ? <img src={iconSrc} alt="" className="h-full w-full object-cover" /> : null}
                </div>
                <span className="max-w-[92px] truncate text-[10px] font-semibold text-white/90">
                  {manifest.short_name}
                </span>
              </div>
              <div className="min-w-0 text-white/80">
                <p className="text-sm font-bold text-white break-words">{manifest.name}</p>
                <p className="mt-1 text-xs leading-relaxed">{t('홈 화면에 이 아이콘이 생겨요.')}</p>
                <p className="mt-0.5 text-[10.5px] text-white/50">{t('주소창 없는 앱 화면으로 열립니다.')}</p>
              </div>
            </div>
          </div>

          {standalone || installed ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {t('이미 {name} 전용 앱으로 실행 중이에요.', { name: displayName })}
            </div>
          ) : null}

          {/* 안드로이드 크롬 1탭 설치 (브라우저가 설치를 허락한 경우) */}
          {canPrompt && !standalone && !installed ? (
            <Button
              onClick={handleDirectInstall}
              className="h-11 w-full text-sm font-bold text-white hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
              data-testid="academy-install-direct-btn"
            >
              {t('📲 지금 1탭으로 설치하기')}
            </Button>
          ) : null}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlatform('android')}
              data-testid="academy-install-tab-android"
              className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${platform === 'android' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
            >
              {t('🤖 안드로이드')}
            </button>
            <button
              type="button"
              onClick={() => setPlatform('ios')}
              data-testid="academy-install-tab-ios"
              className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${platform === 'ios' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
            >
              {t('🍎 아이폰')}
            </button>
          </div>

          {platform === 'android' ? (
            <ol className="space-y-1.5 text-[12.5px] leading-relaxed text-slate-600" data-testid="academy-install-steps-android">
              <li>
                <b>1.</b>{' '}
                {canPrompt
                  ? t('크롬에서 이 페이지를 엽니다. 위의 [📲 지금 1탭으로 설치하기] 버튼을 누르면 바로 설치돼요.')
                  : t('크롬에서 이 페이지를 엽니다.')}
              </li>
              <li>
                <b>2.</b> {t('버튼이 안 보이면 오른쪽 위 ⋮ 메뉴 → 앱 설치 또는 홈 화면에 추가를 누릅니다.')}
              </li>
              <li>
                <b>3.</b> {t('설치를 누르면 홈 화면에 {name} 아이콘이 생깁니다.', { name: manifest.short_name })}
              </li>
              <li>
                <b>4.</b> {t('홈 화면의 아이콘으로 열면 주소창 없는 앱 화면으로 시작합니다.')}
              </li>
            </ol>
          ) : (
            <div data-testid="academy-install-steps-ios">
              <ol className="space-y-1.5 text-[12.5px] leading-relaxed text-slate-600">
                <li>
                  <b>1.</b> {t('사파리(Safari)에서 이 페이지를 엽니다. (카톡 안이면 오른쪽 위 ⋯ → Safari로 열기)')}
                </li>
                <li>
                  <b>2.</b> {t('아래쪽 공유 버튼(⬆️)을 누릅니다.')} <Share className="inline h-3.5 w-3.5 align-text-bottom" />
                </li>
                <li>
                  <b>3.</b> {t('홈 화면에 추가 → 오른쪽 위 추가를 누릅니다.')}
                </li>
                <li>
                  <b>4.</b> {t('홈 화면에 {name} 아이콘이 생깁니다.', { name: manifest.short_name })}
                </li>
              </ol>
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-800">
                {t('아이폰은 홈 화면에 앱을 추가한 뒤 알림을 허용해야 푸시를 받을 수 있어요.')}
              </p>
            </div>
          )}

          {manualHint && !canPrompt && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">
              {t('이 브라우저에서는 설치 팝업이 자동으로 뜨지 않아 위 단계로 안내해요. (설치 파일은 브라우저가 만들어요)')}
            </div>
          )}

          {/* 솔직한 한 줄 안내 — 앱스토어 없는 무료 PWA */}
          <p
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500"
            data-testid="academy-install-note"
          >
            {t('앱스토어에 출시하지 않고 홈 화면에 바로 추가하는 무료 웹앱(PWA)이라 설치·이용 추가 비용이 0원이에요.')}
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="flex-1" onClick={handleCopyLink} data-testid="academy-install-copy-btn">
              <Copy className="mr-1.5 h-4 w-4" />
              {copied ? t('복사됨') : t('설치 링크 복사')}
            </Button>
            <Button className="flex-1" onClick={handleDirectInstall} data-testid="academy-install-confirm-btn">
              <Download className="mr-1.5 h-4 w-4" />
              {canPrompt ? t('지금 설치') : t('설치 방법 확인')}
            </Button>
          </div>

          <p className="flex items-center gap-1 text-[10.5px] text-slate-400">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            {t('{name} 전용 이름·아이콘으로 설치되며, PLAYON 계정으로 로그인해 사용합니다.', { name: displayName })}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
