import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  Smartphone,
  ShieldCheck,
  Copy,
  Download,
  CheckCircle2,
  Gamepad2,
  Store,
  Trophy,
  Home,
} from 'lucide-react';
import { useInstallPrompt, isIOS, isAndroid, isStandalone, buildPlayonManifest } from '@/lib/pwaInstall';
import { startInstall } from '@/lib/openInstall';
import { copyText } from '@/lib/parentReport';
import PlayonLogo from '@/components/brand/PlayonLogo';

/**
 * PlayonAppInstall — 본사(PLAYON) 공개 홈 앱 설치 버튼 + 설치 안내 모달.
 *
 * - PLAYON 로고·이름으로 만든 기본 매니페스트(PublicLayout 의 usePlayonManifest)로 설치된다.
 * - Android(Chrome/Edge): beforeinstallprompt 가 잡히면 네이티브 설치 창,
 *   없으면 Chrome 메뉴의 "앱 설치 / 홈 화면에 추가" 단계를 안내한다.
 * - iOS(Safari): 공유 → 홈 화면에 추가 단계를 안내한다.
 */
export default function PlayonAppInstall({ variant = 'hero', className = '' }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState(isIOS() ? 'ios' : 'android');
  const [copied, setCopied] = useState(false);
  const [manualHint, setManualHint] = useState(false);
  const { canPrompt, installed, promptInstall } = useInstallPrompt();
  const { toast } = useToast();
  const standalone = isStandalone();

  // 설치 버튼은 공용 설치 안내(InstallUX)로 바로 연결한다: 설치창이 있으면 그 창을,
  // 없으면(카톡·삼성인터넷·iOS 등) 그 브라우저에 맞는 안내를 즉시 띄우고, 수락 뒤에는
  // "설치 중" → "설치 완료"까지 보여 준다. InstallUX 를 못 불러온 경우에만 예전 모달을 쓴다.
  const openInstall = () => {
    if (startInstall('ko')) return;
    setOpen(true);
  };

  const manifest = buildPlayonManifest();
  const installUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

  async function handleInstall() {
    if (canPrompt) {
      const result = await promptInstall();
      if (result.outcome === 'accepted') {
        toast({ title: 'PLAYON 앱 설치를 시작했습니다.' });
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
    if (variant === 'header') {
      return (
        <button
          type="button"
          data-testid="playon-app-install-header"
          onClick={openInstall}
          className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
        >
          <Smartphone className="w-3.5 h-3.5" />
          앱 설치
        </button>
      );
    }
    if (variant === 'menu') {
      return (
        <Button
          size="sm"
          variant="outline"
          className="w-full border-indigo-200 text-indigo-700 hover:bg-indigo-50"
          onClick={openInstall}
        >
          <Smartphone className="w-4 h-4 mr-1.5" />
          📱 PLAYON 앱 설치
        </Button>
      );
    }
    return (
      <Button
        size="lg"
        variant="outline"
        data-testid="playon-app-install"
        className={`border-indigo-200 text-indigo-700 hover:bg-indigo-50 ${className}`}
        onClick={openInstall}
      >
        <Smartphone className="w-4 h-4 mr-2" />
        PLAYON 앱 설치
      </Button>
    );
  })();

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md" data-testid="playon-app-install-dialog">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-indigo-500" />
              PLAYON 앱 설치
            </DialogTitle>
          </DialogHeader>

          {/* 앱 미리보기 */}
          <div className="rounded-2xl bg-slate-900 p-4">
            <div className="mx-auto w-[190px] rounded-[22px] bg-white overflow-hidden shadow-lg">
              <div className="px-3 pt-3 pb-2.5 bg-gradient-to-br from-indigo-600 to-violet-600">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-white flex items-center justify-center overflow-hidden">
                    <PlayonLogo size={20} compact showWordmark={false} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-white truncate">PLAYON</p>
                    <p className="text-[8px] text-white/70">학원 플랫폼 앱</p>
                  </div>
                </div>
              </div>
              <div className="p-2.5 space-y-1.5">
                <div className="rounded-md bg-slate-50 px-2 py-1.5">
                  <p className="text-[9px] font-semibold text-slate-700">학원 찾기 · 가맹 신청</p>
                  <div className="mt-1 h-1 rounded-full bg-indigo-200">
                    <div className="h-1 w-2/3 rounded-full bg-indigo-500" />
                  </div>
                </div>
                <div className="rounded-md bg-indigo-50 px-2 py-1.5">
                  <p className="text-[9px] font-semibold text-indigo-700">게임 체험 · 2분</p>
                </div>
                <div className="flex justify-around pt-1 text-slate-400">
                  <Home className="w-3 h-3" />
                  <Gamepad2 className="w-3 h-3" />
                  <Trophy className="w-3 h-3" />
                  <Store className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>

          {standalone || installed ? (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              이미 PLAYON 앱으로 실행 중입니다.
            </div>
          ) : (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-[11.5px] text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">설치 정보</span>
              <br />
              앱 이름 {manifest.name} · 짧은 이름 {manifest.short_name}
              <br />
              테마 {manifest.theme_color} · PLAYON 로고로 자동 생성됩니다.
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPlatform('android')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium border ${
                platform === 'android' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              안드로이드
            </button>
            <button
              type="button"
              onClick={() => setPlatform('ios')}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium border ${
                platform === 'ios' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              아이폰
            </button>
          </div>

          {platform === 'android' ? (
            <ol className="text-[12.5px] text-slate-600 space-y-1.5 leading-relaxed">
              <li>1. Chrome에서 지금 보고 있는 PLAYON 페이지를 그대로 둡니다.</li>
              <li>2. 주소창 옆 <b>⋮ 메뉴</b>를 누릅니다.</li>
              <li>3. <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 선택합니다.</li>
              <li>4. 홈 화면의 <b>PLAYON</b> 아이콘으로 바로 시작합니다.</li>
            </ol>
          ) : (
            <ol className="text-[12.5px] text-slate-600 space-y-1.5 leading-relaxed">
              <li>1. Safari에서 지금 보고 있는 PLAYON 페이지를 그대로 둡니다.</li>
              <li>2. 하단 <b>공유</b> 아이콘을 누릅니다.</li>
              <li>3. <b>홈 화면에 추가</b>를 선택합니다.</li>
              <li>4. 홈 화면의 <b>PLAYON</b> 아이콘으로 바로 시작합니다.</li>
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
            <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={handleInstall}>
              <Download className="w-4 h-4 mr-1.5" />
              {canPrompt ? '지금 설치' : '설치 방법 보기'}
            </Button>
          </div>

          <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            PLAYON 앱은 학원 찾기·게임 체험·도입 문의를 홈 화면에서 바로 엽니다. 설치 파일은 브라우저가 만들며 별도 다운로드가 없습니다.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
