import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useKLang } from '@/lib/koreanI18n.jsx';
import {
  Smartphone,
  ShieldCheck,
  Copy,
  Download,
  CheckCircle2,
  Gamepad2,
  CalendarCheck,
  Trophy,
  Home,
} from 'lucide-react';
import { useInstallPrompt, isIOS, isAndroid, isStandalone, buildAcademyManifest } from '@/lib/pwaInstall';
import { startInstall } from '@/lib/openInstall';
import { copyText } from '@/lib/parentReport';

/**
 * AcademyAppInstall
 * 학원 이름·로고에 맞춘 전용 앱(PWA) 설치 버튼 + 설치 안내 모달.
 * - Android: beforeinstallprompt 가 잡히면 네이티브 설치 창을 띄우고,
 *   없으면 Chrome 메뉴의 "앱 설치 / 홈 화면에 추가" 단계를 안내한다.
 * - iOS: Safari 공유 → 홈 화면에 추가 단계를 안내한다.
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
}) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState(isIOS() ? 'ios' : 'android');
  const [copied, setCopied] = useState(false);
  const [manualHint, setManualHint] = useState(false);
  const { canPrompt, installed, promptInstall } = useInstallPrompt();
  const { toast } = useToast();
  const { t, lang } = useKLang();
  const standalone = isStandalone();

  // 설치 버튼은 공용 설치 안내(InstallUX)로 바로 연결한다: 설치창이 있으면 그 창을,
  // 없으면(카톡·삼성인터넷·iOS 등) 그 브라우저에 맞는 안내를 즉시 띄우고, 수락 뒤에는
  // "설치 중" → "설치 완료"까지 보여 준다. InstallUX 를 못 불러온 경우에만 예전 모달을 쓴다.
  const openInstall = () => {
    if (startInstall(lang === 'ja' ? 'ja' : lang === 'ko' ? 'ko' : 'en')) return;
    setOpen(true);
  };

  const manifest = buildAcademyManifest({ academyName, academyCode, logoUrl, primaryColor });
  const installUrl = typeof window !== 'undefined' ? window.location.href : '';

  async function handleInstall() {
    if (canPrompt) {
      const result = await promptInstall();
      if (result.outcome === 'accepted') {
        toast({ title: t('학원 앱 설치를 시작했습니다.') });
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
    setTimeout(() => setCopied(false), 2000);
  }

  const trigger = (() => {
    if (variant === 'card') {
      return (
        <button
          type="button"
          onClick={openInstall}
          className={`w-full text-left rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow ${className}`}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{t('우리 학원 앱 설치하기')}</p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {t('{name} 전용 앱으로 오늘의 학습·보강 미션을 홈 화면에서 바로 엽니다.', { name: t(academyName) || t('학원') })}
              </p>
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: primaryColor }}>
                <Download className="w-3 h-3" />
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
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/30 text-white text-sm font-semibold hover:bg-white/20 transition-colors ${className}`}
        >
          <Smartphone className="w-4 h-4" />
          {t('우리 학원 앱 설치하기')}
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
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-colors ${className}`}
          style={{
            borderRadius: 999,
            color: light ? '#1F2937' : '#FFFFFF',
            border: `1px solid ${light ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.35)'}`,
            backgroundColor: light ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.10)',
          }}
        >
          <Smartphone className="w-4 h-4" />
          {t('우리 학원 앱 설치하기')}
        </button>
      );
    }
    if (variant === 'header') {
      // 공개 사이트 헤더용 컴팩트 버튼
      return (
        <button
          type="button"
          onClick={openInstall}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold hover:opacity-80 transition-opacity ${className}`}
          style={{ color: primaryColor, border: `1px solid ${primaryColor}55`, borderRadius: 999 }}
        >
          <span className="text-[13px] leading-none">📲</span>
          {t('앱 설치')}
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={openInstall}
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity ${className}`}
        style={{ backgroundColor: primaryColor, color: textColor }}
      >
        <Smartphone className="w-4 h-4" />
        {t('우리 학원 앱 설치하기')}
      </button>
    );
  })();

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">{t(academyName) || t('학원')} {t('앱 설치')}</DialogTitle>
          </DialogHeader>

          {/* 앱 미리보기 */}
          <div className="rounded-2xl bg-slate-900 p-4">
            <div className="mx-auto w-[190px] rounded-[22px] bg-white overflow-hidden shadow-lg">
              <div className="px-3 pt-3 pb-2.5" style={{ background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}CC)` }}>
                <div className="flex items-center gap-2">
                  {logoUrl ? (
                    <img src={logoUrl} alt="" className="w-7 h-7 rounded-lg object-cover bg-white" />
                  ) : (
                    <div className="w-7 h-7 rounded-lg bg-white/90 flex items-center justify-center text-[11px] font-bold" style={{ color: primaryColor }}>
                      {(academyName || 'P').charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-white truncate">{academyName || 'PLAYON 학원'}</p>
                    <p className="text-[8px] text-white/70">학생 앱</p>
                  </div>
                </div>
              </div>
              <div className="p-2.5 space-y-1.5">
                <div className="rounded-md bg-slate-50 px-2 py-1.5">
                  <p className="text-[9px] font-semibold text-slate-700">오늘의 학습</p>
                  <div className="mt-1 h-1 rounded-full bg-indigo-200">
                    <div className="h-1 w-2/3 rounded-full bg-indigo-500" />
                  </div>
                </div>
                <div className="rounded-md bg-indigo-50 px-2 py-1.5">
                  <p className="text-[9px] font-semibold text-indigo-700">결석 보강 미션 · 10분</p>
                </div>
                <div className="flex justify-around pt-1 text-slate-400">
                  <Home className="w-3 h-3" />
                  <Gamepad2 className="w-3 h-3" />
                  <CalendarCheck className="w-3 h-3" />
                  <Trophy className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>

          {standalone || installed ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              이미 앱으로 실행 중입니다.
            </div>
          ) : (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-[11.5px] text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">설치 정보</span>
              <br />
              앱 이름 {manifest.name} · 짧은 이름 {manifest.short_name}
              <br />
              테마 {manifest.theme_color} · 학원 코드 {academyCode || '-'} 기준으로 자동 생성됩니다.
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlatform('android')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium border ${platform === 'android' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              안드로이드
            </button>
            <button
              type="button"
              onClick={() => setPlatform('ios')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium border ${platform === 'ios' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              아이폰
            </button>
          </div>

          {platform === 'android' ? (
            <ol className="text-[12.5px] text-slate-600 space-y-1.5 leading-relaxed">
              <li>1. Chrome에서 이 학원 페이지를 엽니다.</li>
              <li>2. 주소창 옆 <b>⋮ 메뉴</b>를 누릅니다.</li>
              <li>3. <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 선택합니다.</li>
              <li>4. 홈 화면의 {manifest.short_name} 아이콘으로 바로 시작합니다.</li>
            </ol>
          ) : (
            <ol className="text-[12.5px] text-slate-600 space-y-1.5 leading-relaxed">
              <li>1. Safari에서 이 학원 페이지를 엽니다.</li>
              <li>2. 하단 <b>공유</b> 아이콘을 누릅니다.</li>
              <li>3. <b>홈 화면에 추가</b>를 선택합니다.</li>
              <li>4. 홈 화면의 {manifest.short_name} 아이콘으로 바로 시작합니다.</li>
            </ol>
          )}

          {manualHint && !canPrompt && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-800">
              이 브라우저에서는 설치 팝업이 자동으로 뜨지 않아 위 단계로 안내합니다. (설치 파일은 브라우저가 만듭니다)
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={handleCopyLink}>
              <Copy className="w-4 h-4 mr-1.5" />
              {copied ? '복사됨' : '설치 링크 복사'}
            </Button>
            <Button className="flex-1" onClick={handleInstall}>
              <Download className="w-4 h-4 mr-1.5" />
              {canPrompt ? '지금 설치' : '설치 방법 보기'}
            </Button>
          </div>

          <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            학원 전용 이름·로고로 설치되며, PLAYON 계정으로 로그인해 사용합니다.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
