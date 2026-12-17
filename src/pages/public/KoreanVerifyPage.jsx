import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, AlertTriangle, BadgeCheck, Loader2, ShieldCheck, ShieldX } from 'lucide-react';
import KoreanSeal from '@/components/korean/KoreanSeal.jsx';
import { KoreanBarcode, KoreanQr } from '@/components/korean/KoreanCodes.jsx';
import { KOREAN_ISSUER, KOREAN_ISSUER_EN, fetchRemoteDocument, getDocument, qrTextFor, verifySignature } from '@/lib/koreanCredentials.js';
import { useKLang, KoreanLangPicker } from '@/lib/koreanI18n.jsx';

/**
 * KoreanVerifyPage — 학생증·수료증 QR 진위 확인 화면
 *   #/verify/korean/KCC-2026-0001?s=서명
 *
 * 서버 발급 기록(korean_verifyDocument)을 먼저 보고, 없으면 이 브라우저에 남은 발급 기록을 본다.
 * 서명이 맞지 않거나 기록이 없으면 '확인할 수 없음'으로 분명히 알린다. (추측으로 정상이라고 하지 않는다)
 */
export default function KoreanVerifyPage() {
  const { number } = useParams();
  const location = useLocation();
  const { t } = useKLang();
  const [state, setState] = useState({ status: 'loading', row: null, sig: '' });

  useEffect(() => {
    let active = true;
    (async () => {
      const sig = new URLSearchParams(location.search).get('s') || '';
      const local = getDocument(number);
      if (local) {
        if (active) setState({ status: verifySignature(local) ? 'valid' : 'invalid', row: local, sig });
        return;
      }
      const remote = await fetchRemoteDocument(number);
      if (!active) return;
      if (remote) {
        setState({ status: verifySignature(remote) ? 'valid' : 'invalid', row: remote, sig });
      } else {
        setState({ status: 'notfound', row: null, sig });
      }
    })();
    return () => { active = false; };
  }, [number, location.search]);

  const { status, row } = state;
  /** 미리보기(샘플) 문서 — 서명은 맞지만 정식 발급 기록이 아니므로 '정상 발급'이라고 말하지 않는다. */
  const preview = !!row?.preview;
  const good = status === 'valid' && !preview;
  const shown = preview ? 'preview' : status;

  return (
    <div className="flex min-h-screen items-start justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-lg space-y-4" data-testid="korean-verify" data-status={shown} data-preview={preview ? 'true' : 'false'}>
        <div className="flex justify-end"><KoreanLangPicker compact /></div>
        {preview ? (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-100 px-4 py-3 text-amber-900 shadow-sm" data-testid="korean-verify-preview-banner">
            <p className="flex items-center gap-1.5 text-sm font-extrabold">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {t('미리보기(샘플) 문서입니다')}
            </p>
            <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-amber-800">
              {t('정식 발급 전 확인용 화면입니다. 진위 확인은 정식 발급된 문서에서만 유효합니다.')}
            </p>
          </div>
        ) : null}
        <div className={`rounded-3xl p-6 text-white shadow-sm ${preview ? 'bg-amber-500' : good ? 'bg-emerald-600' : status === 'loading' ? 'bg-slate-500' : 'bg-rose-600'}`}>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-white/80">
            <ShieldCheck className="h-3.5 w-3.5" /> KOREANCLICK · VERIFY
          </p>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold" data-testid="korean-verify-status" data-valid={good ? 'true' : 'false'}>
            {status === 'loading' ? <><Loader2 className="h-5 w-5 animate-spin" /> {t('확인 중…')}</>
              : preview ? <><AlertTriangle className="h-5 w-5" /> {t('미리보기(샘플) 문서입니다')}</>
                : good ? <><BadgeCheck className="h-5 w-5" /> {t('정상 발급된 문서입니다')}</>
                  : <><ShieldX className="h-5 w-5" /> {t('진위를 확인할 수 없습니다')}</>}
          </h1>
          <p className="mt-1 text-xs text-white/85">
            {status === 'loading' ? t('발급 기록을 조회하고 있습니다.')
              : preview ? t('정식 발급 전 확인용 화면입니다. 진위 확인은 정식 발급된 문서에서만 유효합니다.')
                : good ? t('{issuer}이(가) 발급한 기록과 일치합니다.', { issuer: t(KOREAN_ISSUER) })
                  : status === 'invalid' ? t('발급 기록은 있으나 서명이 일치하지 않습니다. 문서가 변조되었을 수 있습니다.')
                    : t('이 번호의 발급 기록을 찾지 못했습니다. 미리보기로 만든 문서는 진위 확인이 되지 않습니다.')}
          </p>
        </div>

        {row ? (
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-slate-400">{row.kind === 'certificate' ? 'CERTIFICATE OF COMPLETION' : 'STUDENT ID'}</p>
                <p className="mt-0.5 text-lg font-extrabold text-slate-900" data-testid="korean-verify-name">{row.name}</p>
                <p className="text-[11px] text-slate-500">{row.nationality || '-'} · {row.level === 'intermediate' ? t('중급반') : t('초급반')}</p>
              </div>
              <KoreanSeal size={62} />
            </div>
            <dl className="grid grid-cols-2 gap-3 px-5 py-4 text-[11px]">
              <div><dt className="text-slate-400">{t('발급번호')}</dt><dd className="font-mono text-xs font-bold text-slate-800">{row.number}</dd></div>
              <div><dt className="text-slate-400">{t('점수')}</dt><dd className="text-xs font-bold text-slate-800">{t('{n}점', { n: row.score })}</dd></div>
              <div><dt className="text-slate-400">{t('레벨테스트')}</dt><dd className="text-xs font-bold text-slate-800">{t('{n}점', { n: row.levelScore })}</dd></div>
              <div><dt className="text-slate-400">{t('게임 최고')}</dt><dd className="text-xs font-bold text-slate-800">{t('{n}점', { n: row.gameBest })}</dd></div>
              <div><dt className="text-slate-400">{t('발급처')}</dt><dd className="text-xs font-bold text-slate-800">{row.issuer ? t(row.issuer) : t(KOREAN_ISSUER)}</dd></div>
              <div><dt className="text-slate-400">{t('발급일')}</dt><dd className="text-xs font-bold text-slate-800">{new Date(row.issuedAt).toLocaleDateString('ko-KR')}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">{t('영문 발급처')}</dt><dd className="text-[11px] text-slate-600">{KOREAN_ISSUER_EN}</dd></div>
            </dl>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
              <KoreanBarcode value={row.number} height={30} />
              <KoreanQr value={qrTextFor(row)} size={52} />
            </div>
            {row.preview ? <p className="bg-rose-50 px-5 py-2 text-[11px] font-bold text-rose-600">{t('미리보기 문서 — 정식 발급 기록이 아닙니다.')}</p> : null}
          </div>
        ) : status !== 'loading' ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700">{t('발급번호 {no}', { no: number })}</p>
            <p className="mt-1 text-[11px] text-slate-500">{t('번호를 다시 확인하거나, 학원에 발급 기록을 문의해 주세요.')}</p>
          </div>
        ) : null}

        <div className="text-center">
          <Link to="/" className="text-[11px] font-semibold text-slate-500 underline-offset-2 hover:underline">{t('플레이온 홈으로')}</Link>
        </div>
      </div>
    </div>
  );
}
