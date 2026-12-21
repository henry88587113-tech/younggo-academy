import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/parentReport';
import {
  buildAcademyManifest,
  academyAppUrl,
  useAcademyManifest,
} from '@/lib/pwaInstall';
import { buildAppInstallMessage, IOS_PUSH_NOTE } from '@/lib/academyNotice';
import { qrSvg } from '@/lib/qrEncode';
import {
  ArrowLeft,
  Smartphone,
  Copy,
  CheckCircle2,
  ExternalLink,
  QrCode,
  Share,
  MessageCircle,
  Info,
  Bell,
} from 'lucide-react';

/**
 * AcademyApp — 원장 화면 [📱 전용 앱 설정] (#/academy/app · 0원)
 *
 *  · 이 페이지에 들어오는 순간 <title> · <meta name="apple-mobile-web-app-title"> ·
 *    <link rel="manifest"> 가 우리 학원 이름/아이콘/시작 주소(#/a/<학원코드>) 로 바뀐다.
 *  · 홈 화면에 생길 앱 아이콘(로고 또는 학원 첫 글자 + 대표색)을 미리 보여 준다.
 *  · 학부모·학생에게 보낼 설치 링크와 QR 코드, [카톡·문자 앱 설치 안내 복사] 를 한 번에 준다.
 *  · 모든 화면 문구는 useKLang().t() 로 6개국어(ko·en·ja·vi·id·zh) 번역한다.
 */
export default function AcademyApp() {
  const { academy, academy_name, academy_code, logo_url, primary_color } = useCurrentAcademy();
  const { t } = useKLang();
  const { toast } = useToast();
  const [copied, setCopied] = useState('');

  const name = (academy_name || '').trim() || t('우리 학원');
  const logo = logo_url || academy?.logo_url || '';
  const color = primary_color || academy?.primary_color || '#2563EB';
  const installUrl = academyAppUrl(academy_code);

  // 이 화면에서도 학원 전용 매니페스트·제목으로 바꿔 둔다 (요청: #/a/<slug> 또는 #/academy/app)
  useAcademyManifest({
    academyName: name,
    academyCode: academy_code,
    logoUrl: logo,
    primaryColor: color,
    enabled: !!academy_code,
  });

  const manifest = useMemo(
    () =>
      buildAcademyManifest({
        academyName: name,
        academyCode: academy_code,
        logoUrl: logo,
        primaryColor: color,
        description: t('{name} 학생 학습·출석·보강 미션 앱 (PLAYON)', { name }),
      }),
    [name, academy_code, logo, color, t],
  );
  const iconSrc = logo || manifest.icons?.[0]?.src || '';
  const qrHtml = useMemo(
    () => qrSvg(installUrl, { size: 232, margin: 2, ec: 'M', dark: '#0f172a', light: '#ffffff' }),
    [installUrl],
  );

  const copyGuide = async () => {
    const text = buildAppInstallMessage({ academyName: name, academyCode: academy_code, installUrl, t });
    const ok = await copyText(text);
    if (ok) {
      setCopied('guide');
      setTimeout(() => setCopied(''), 2000);
      toast({
        title: t('카톡·문자에 붙여넣을 앱 설치 안내를 복사했어요.'),
        description: t('학부모·학생에게 그대로 보내면 돼요. (비용 0원)'),
      });
    } else {
      toast({ variant: 'destructive', title: t('복사하지 못했습니다. 다시 눌러 주세요.') });
    }
  };

  const copyLink = async () => {
    const ok = await copyText(installUrl);
    if (ok) {
      setCopied('link');
      setTimeout(() => setCopied(''), 2000);
      toast({ title: t('전용 앱 설치 링크를 복사했어요.') });
    } else {
      toast({ variant: 'destructive', title: t('복사하지 못했습니다. 다시 눌러 주세요.') });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="academy-app-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/academy/dashboard" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <h1 className="mt-2 flex flex-wrap items-center gap-2 text-[20px] font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
            📱 {t('전용 앱 설정')}
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">{t('원장·관리자')}</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{t('0원')}</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-slate-500">
            {t('학부모·학생이 학원 홈페이지를 열고 [📱 전용 앱 설치]를 누르면, 폰 홈 화면에 {name} 이름과 아이콘으로 우리 학원만의 앱이 생겨요.', { name })}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">
          {academy_code || '-'} · {name}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* 앱 아이콘 · 이름 미리보기 */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900">
            <Smartphone className="h-4 w-4 text-indigo-500" /> {t('홈 화면에 생길 앱')}
          </h2>

          <div
            className="mt-4 flex flex-col items-center rounded-2xl px-4 py-7"
            style={{ background: `linear-gradient(145deg, #0f172a 0%, #1e293b 55%, ${color} 140%)` }}
          >
            <div className="flex flex-col items-center gap-2">
              <div
                className="h-[72px] w-[72px] overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-white/20"
                data-testid="academy-app-icon"
              >
                {iconSrc ? <img src={iconSrc} alt={t('{name} 앱 아이콘', { name })} className="h-full w-full object-cover" /> : null}
              </div>
              <span
                className="max-w-[180px] truncate text-[12px] font-bold text-white drop-shadow"
                data-testid="academy-app-short-name"
              >
                {manifest.short_name}
              </span>
            </div>
            <p className="mt-4 text-center text-[11px] leading-relaxed text-white/60">
              {t('주소창 없는 전체 화면 앱으로 열려요.')}
            </p>
          </div>

          <dl className="mt-4 space-y-2 text-[12px]">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="shrink-0 text-slate-400">{t('앱 이름')}</dt>
              <dd className="min-w-0 truncate font-semibold text-slate-800" data-testid="academy-app-name">
                {manifest.name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="shrink-0 text-slate-400">{t('홈 화면 이름')}</dt>
              <dd className="min-w-0 truncate font-semibold text-slate-800">{manifest.short_name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="shrink-0 text-slate-400">{t('시작 주소')}</dt>
              <dd className="min-w-0 truncate font-mono text-[11px] text-slate-600">#/a/{academy_code || ''}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="shrink-0 text-slate-400">{t('테마 색')}</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-slate-800">
                <span className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-slate-200" style={{ backgroundColor: manifest.theme_color }} />
                {manifest.theme_color}
              </dd>
            </div>
          </dl>
        </div>

        {/* 설치 링크 · 복사 · QR */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900">
              <Share className="h-4 w-4 text-indigo-500" /> {t('학부모·학생에게 보낼 설치 링크')}
            </h2>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={installUrl}
                data-testid="academy-app-link"
                onFocus={(e) => e.target.select()}
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-[11.5px] text-slate-700"
              />
              <div className="flex gap-1.5">
                <Button variant="outline" onClick={copyLink} data-testid="academy-app-copy-link-btn" className="shrink-0">
                  {copied === 'link' ? <CheckCircle2 className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
                  {copied === 'link' ? t('복사됨') : t('링크 복사')}
                </Button>
                <a
                  href={installUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="academy-app-open"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t('열어 보기')} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={copyGuide} data-testid="academy-app-copy-btn" className="h-11 flex-1 whitespace-normal text-[12.5px] font-bold">
                {copied === 'guide' ? <CheckCircle2 className="mr-1.5 h-4 w-4 shrink-0" /> : <MessageCircle className="mr-1.5 h-4 w-4 shrink-0" />}
                {copied === 'guide' ? t('복사됨!') : t('📋 카톡·문자 앱 설치 안내 복사')}
              </Button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              {t('카톡·문자에 그대로 붙여넣으면 설치 링크와 안드로이드·아이폰 설치 방법이 함께 전해져요.')}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900">
                  <QrCode className="h-4 w-4 text-indigo-500" /> {t('학원 안내문·게시판용 QR 코드')}
                </h2>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
                  {t('학원 입구나 프린트 안내문, 카톡 이미지에 이 QR을 넣어 주세요. 폰 카메라로 찍으면 {name} 전용 앱 설치 페이지가 바로 열려요.', { name })}
                </p>
                <ul className="mt-3 space-y-1 text-[11.5px] leading-relaxed text-slate-500">
                  <li>· {t('안드로이드(크롬): [📱 전용 앱 설치] 버튼 → 한 번에 설치')}</li>
                  <li>· {t('아이폰(사파리): 공유(⬆️) → 홈 화면에 추가 → 추가')}</li>
                </ul>
              </div>
              <div className="shrink-0">
                {qrHtml ? (
                  <div
                    className="inline-block rounded-2xl border border-slate-200 bg-white p-2.5 [&_svg]:block"
                    data-testid="academy-app-qr"
                    dangerouslySetInnerHTML={{ __html: qrHtml }}
                  />
                ) : (
                  <div className="flex h-[150px] w-[150px] items-center justify-center rounded-2xl border border-dashed border-slate-200 text-[11px] text-slate-400">
                    {t('QR을 만들 수 없어요')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 솔직한 안내 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-800">
          <Info className="h-4 w-4 text-slate-400" /> {t('꼭 알아 두세요')}
        </p>
        <ul className="mt-2 space-y-1 text-[11.5px] leading-relaxed text-slate-500">
          <li>· {t('앱스토어에 출시하지 않고 홈 화면에 바로 추가하는 무료 웹앱(PWA)이라 설치·이용 추가 비용이 0원이에요.')} {t('(앱스토어 검색으로는 찾을 수 없어요)')}</li>
          <li className="flex items-start gap-1">
            <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{t(IOS_PUSH_NOTE)}</span>
          </li>
          <li>· {t('아이콘은 원장님이 [홈페이지 관리]에서 올린 로고를 그대로 써요. 로고가 없으면 학원 이름 첫 글자 + 대표색으로 자동으로 만들어요.')}</li>
        </ul>
      </div>
    </div>
  );
}
