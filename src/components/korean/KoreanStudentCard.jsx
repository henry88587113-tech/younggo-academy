import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck, CheckCircle2, Circle, Download, IdCard, Loader2, Printer, QrCode, Sparkles, Stamp,
} from 'lucide-react';
import KoreanSeal from './KoreanSeal.jsx';
import { KoreanBarcode, KoreanQr } from './KoreanCodes.jsx';
import {
  cardCriteria, certificateCriteria, ensureDocument, getDocument, isCardEligible, isCertificateEligible,
  issueDocument, qrTextFor, syncDocument, verifyUrl, KOREAN_ISSUER,
} from '@/lib/koreanCredentials.js';
import { openPrintDocument, downloadCredentialSvg } from '@/lib/koreanPrint.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanStudentCard — 디지털 학생증 · 1년 과정 수료증 (자동 발급 + 미리보기)
 *
 * 성헌님 확정(2026-12-17)
 *  · 학생증 필수 항목: 이름 · 국적 · 점수 · 발급번호 · 발급처 · 공식 직인(SVG) · 바코드 · QR(진위 확인)
 *  · 1년 과정 수료증: 졸업식용 — 직인 · 발급번호 · 수료일 · 인쇄/이미지 저장
 *  · 예습·게임 기준을 채우면 자동 발급. 기준 전이라도 [미리보기 발급]으로 화면 확인이 가능하다.
 */
export default function KoreanStudentCard({ profile, accent = '#B4232A', onChanged, compact = false }) {
  const [card, setCard] = useState(null);
  const [cert, setCert] = useState(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const { t, lang } = useKLang();

  /* 발급 기준 라벨·상세는 한국어 데이터를 화면 언어로 다시 만든다 */
  const num = (s) => (String(s || '').match(/\d+/) || [])[0] || '';
  /** "3 / 12단원" 처럼 분모가 붙은 상세에서 두 숫자를 모두 꺼낸다 (분모가 사라지지 않게) */
  const nums = (s) => (String(s || '').match(/\d+/g) || []);
  const criteriaLabel = (c) => {
    if (c.id === 'identity') return t('이름 · 국적 입력');
    if (c.id === 'level') return t('레벨테스트 완료');
    if (c.id === 'prep') return t('예습 완료 {n}단원', { n: num(c.label) });
    if (c.id === 'game') return t('게임 최고 {n}점', { n: num(c.label) });
    if (c.id === 'units') return t('배정 반 단원 모두 예습');
    if (c.id === 'minutes') return t('누적 학습 {n}분', { n: num(c.label) });
    if (c.id === 'period') return t('1년 과정 ({n}일)', { n: num(c.label) });
    return lang === 'ko' ? c.label : (c.label_en || c.label);
  };
  const criteriaDetail = (c) => {
    if (c.id === 'identity') return c.met ? c.detail : t('레벨테스트에서 입력');
    if (c.id === 'level') return /\d/.test(c.detail) ? t('{n}점', { n: num(c.detail) }) : t('아직 응시 전');
    if (c.id === 'prep' || c.id === 'units') {
      const [a, b] = nums(c.detail);
      return t('{a} / {b}단원', { a: a || num(c.detail), b: b || num(c.label) });
    }
    if (c.id === 'game') return /\d/.test(c.detail) ? t('{n}점', { n: num(c.detail) }) : t('아직 게임 전');
    if (c.id === 'minutes') return t('{n}분', { n: num(c.detail) });
    if (c.id === 'period') return t('등록 후 {n}일', { n: num(c.detail) });
    return c.detail;
  };

  const name = profile?.enrollment?.name || '';
  const nationality = profile?.enrollment?.nationality || '';
  const level = profile?.enrollment?.level || '';
  const cardReady = useMemo(() => isCardEligible(profile), [profile]);
  const certReady = useMemo(() => isCertificateEligible(profile), [profile]);
  const checks = useMemo(() => cardCriteria(profile), [profile]);
  const certChecks = useMemo(() => certificateCriteria(profile), [profile]);

  // 이미 발급된 문서가 있으면 그대로 보여 준다
  useEffect(() => {
    if (!name) { setCard(null); setCert(null); return; }
    const all = Object.values((() => { try { return JSON.parse(localStorage.getItem('playon_korean_docs_v1') || '{}'); } catch { return {}; } })());
    const mine = all.filter((row) => row.name === name && row.nationality === nationality && row.level === level);
    setCard(mine.find((r) => r.kind === 'card') || null);
    setCert(mine.find((r) => r.kind === 'certificate') || null);
  }, [name, nationality, level]);

  const issue = useCallback(async (kind, preview) => {
    setBusy(kind);
    setNotice('');
    const res = preview
      ? issueDocument(kind, profile, { preview: true })
      : ensureDocument(kind, profile, { preview: false });
    if (!res.ok) {
      setNotice(res.error || t('발급하지 못했습니다.'));
      setBusy('');
      return;
    }
    if (kind === 'card') setCard(res.row); else setCert(res.row);
    if (!res.row.preview) await syncDocument({ ...res.row, learnerId: profile?.enrollment?.learnerId });
    setBusy('');
    setNotice(res.row.preview ? t('미리보기로 발급했습니다 — QR 진위 확인은 실제 발급에서만 동작합니다.') : t('발급 완료! QR을 스캔하면 진위 확인 화면이 열립니다.'));
    onChanged?.();
  }, [onChanged, profile, t]);

  // 기준을 채우면 자동 발급 (한 번만)
  useEffect(() => {
    if (!name || !cardReady || card) return;
    if (getDocument(card?.number)) return;
    issue('card', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, cardReady]);

  if (!name) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center" data-testid="korean-student-card">
        <IdCard className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-2 text-sm font-bold text-slate-700">{t('학생증은 레벨테스트를 마치면 자동으로 준비됩니다.')}</p>
        <p className="mt-1 text-[11px] text-slate-500">{t('이름·국적을 넣고 레벨테스트를 마치면 발급 기준이 채워집니다.')}</p>
      </section>
    );
  }

  return (
    <section className="space-y-4" data-testid="korean-student-card">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
          <IdCard className="h-3 w-3" /> DIGITAL ID · CERTIFICATE
        </span>
        <h2 className="mt-2 text-lg font-bold text-slate-900">{t('내 학생증 & 수료증')}</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {t('예습·게임·레벨테스트 기준을 채우면 자동 발급됩니다. QR을 스캔하면 코리언클릭 국제교육원 발급 진위를 확인할 수 있습니다.')}
        </p>
      </div>

      {notice ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600" data-testid="korean-doc-notice">{notice}</p> : null}

      {/* 발급 기준 */}
      <div className="grid gap-2 sm:grid-cols-2" data-testid="korean-card-criteria">
        {checks.map((c) => (
          <div key={c.id} className={cn('flex items-start gap-2 rounded-xl border px-3 py-2', c.met ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white')} data-met={c.met ? 'true' : 'false'}>
            {c.met ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800">{criteriaLabel(c)}</p>
              <p className="text-[11px] text-slate-500">{criteriaDetail(c)}</p>
            </div>
          </div>
        ))}
      </div>

      {!card ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => issue('card', false)}
            disabled={!cardReady || busy === 'card'}
            data-testid="korean-card-issue"
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            style={{ backgroundColor: accent }}
          >
            {busy === 'card' ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />} {t('학생증 발급')}
          </button>
          <button
            type="button"
            onClick={() => issue('card', true)}
            data-testid="korean-card-preview"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-600"
          >
            <Sparkles className="h-3.5 w-3.5" /> {t('기준 전 미리보기 발급')}
          </button>
        </div>
      ) : null}

      {/* 학생증 카드 */}
      {card ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md" data-testid="korean-card-visual" data-number={card.number}>
          <div className="flex items-start justify-between gap-3 px-5 py-4 text-white" style={{ background: `linear-gradient(135deg, ${accent} 0%, #1F2937 100%)` }}>
            <div>
              <p className="text-[15px] font-extrabold">{t(KOREAN_ISSUER)}</p>
              <p className="text-[9px] tracking-[0.18em] text-white/70">KOREANCLICK INTERNATIONAL EDUCATION CENTER</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold">{t('학생증')}</p>
              <p className="text-[9px] tracking-[0.14em] text-white/70">STUDENT ID</p>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-[10px] tracking-[0.14em] text-slate-400">NAME</p>
              <p className="text-2xl font-extrabold text-slate-900" data-testid="korean-card-name">{card.name}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{card.nationality || '-'} · {card.level === 'intermediate' ? t('중급반') : t('초급반')}</p>
              <p className="mt-3 text-[10px] tracking-[0.14em] text-slate-400">SCORE</p>
              <p className="text-3xl font-extrabold" style={{ color: accent }} data-testid="korean-card-score">{card.score}<span className="text-sm text-slate-500"> {t('점')}</span></p>
              <p className="text-[10px] text-slate-500">{t('레벨테스트 {a}점 · 게임 최고 {b}점', { a: card.levelScore, b: card.gameBest })}</p>
              <p className="mt-3 text-[10px] tracking-[0.14em] text-slate-400">ISSUE NO.</p>
              <p className="font-mono text-sm font-bold text-slate-900" data-testid="korean-card-number">{card.number}</p>
              <p className="text-[10px] text-slate-400">{t('발급처 {issuer} · {date}', { issuer: t(KOREAN_ISSUER), date: new Date(card.issuedAt).toLocaleDateString(lang === 'ko' ? 'ko-KR' : lang) })}</p>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 p-3">
              <KoreanQr value={qrTextFor(card)} size={92} />
              <p className="text-[9px] font-semibold text-slate-400">SCAN TO VERIFY</p>
              <KoreanBarcode value={card.number} height={36} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3">
            <div className="flex items-center gap-2">
              <KoreanSeal size={58} />
              <div>
                <p className="text-[10px] font-bold text-slate-600">{t('공식 직인')}</p>
                <p className="text-[10px] text-slate-400">{t('발급번호로 진위 확인')}</p>
              </div>
              {card.preview ? <span className="rounded-full bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-600">{t('미리보기')}</span> : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openPrintDocument('card', card)} data-testid="korean-card-print" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
                <Printer className="h-3.5 w-3.5" /> {t('인쇄 · PDF')}
              </button>
              <button type="button" onClick={() => downloadCredentialSvg('card', card)} data-testid="korean-card-svg" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
                <Download className="h-3.5 w-3.5" /> {t('이미지(SVG) 저장')}
              </button>
              <a href={`#${verifyUrl(card).split('#')[1]}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
                <QrCode className="h-3.5 w-3.5" /> {t('진위 확인 화면')}
              </a>
            </div>
          </div>
        </div>
      ) : null}

      {/* 수료증 */}
      {!compact ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900"><Stamp className="h-4 w-4" style={{ color: accent }} /> {t('1년 과정 수료증')}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{t('배정 반 단원을 모두 예습하고 누적 240분·게임 70점을 채우면 수료증이 자동 발급됩니다. (졸업식용 인쇄·이미지 저장)')}</p>
            </div>
            {cert ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700" data-testid="korean-cert-number">{cert.number}</span> : null}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="korean-cert-criteria">
            {certChecks.filter((c) => !c.optional).map((c) => (
              <div key={c.id} className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]', c.met ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800' : 'border-slate-200 text-slate-600')} data-met={c.met ? 'true' : 'false'}>
                {c.met ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5 text-slate-300" />}
                <span className="font-bold">{criteriaLabel(c)}</span><span className="text-slate-400">{criteriaDetail(c)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-slate-400">
            {criteriaDetail(certChecks.find((c) => c.optional) || { id: 'period', label: '1년 과정 (365일)', detail: '등록 후 0일' })} / {t('365일 — 1년 과정 기간도 함께 표시됩니다.')}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => issue('certificate', false)}
              disabled={!certReady || busy === 'certificate'}
              data-testid="korean-cert-issue"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              {busy === 'certificate' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />} {t('수료증 발급')}
            </button>
            <button type="button" onClick={() => issue('certificate', true)} data-testid="korean-cert-preview" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
              <Sparkles className="h-3.5 w-3.5" /> {t('수료증 미리보기')}
            </button>
            {cert ? (
              <>
                <button type="button" onClick={() => openPrintDocument('certificate', cert)} data-testid="korean-cert-print" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
                  <Printer className="h-3.5 w-3.5" /> {t('인쇄 · PDF')}
                </button>
                <button type="button" onClick={() => downloadCredentialSvg('certificate', cert)} data-testid="korean-cert-svg" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-[11px] font-bold text-slate-600">
                  <Download className="h-3.5 w-3.5" /> {t('이미지(SVG) 저장')}
                </button>
              </>
            ) : null}
          </div>

          {cert ? (
            <div className="mt-3 rounded-xl border border-slate-200 bg-[#FFFDFB] p-4 text-center" data-testid="korean-certificate">
              <p className="text-[10px] tracking-[0.2em]" style={{ color: accent }}>KOREANCLICK INTERNATIONAL EDUCATION CENTER</p>
              <p className="mt-1 text-2xl font-extrabold tracking-[0.2em] text-slate-900">{t(lang === 'ko' ? '수 료 증' : '수료증')}</p>
              <p className="text-[9px] tracking-[0.24em] text-slate-400">CERTIFICATE OF COMPLETION</p>
              <p className="mt-3 text-[11px] text-slate-500">{t('성명')}</p>
              <p className="text-xl font-bold text-slate-900">{cert.name}</p>
              <p className="mt-1 text-[10px] text-slate-500">{t('국적 {nat} · {level} · 레벨테스트 {score}점', { nat: cert.nationality || '-', level: cert.level === 'intermediate' ? t('중급반') : t('초급반'), score: cert.levelScore })}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-slate-600">{t('위 사람은 코리언클릭 국제교육원 1년 과정을 이수하여 이 수료증을 수여합니다.')}</p>
              <p className="mt-2 text-[11px] font-bold text-slate-700">{new Date(cert.completedAt || cert.issuedAt).toLocaleDateString(lang === 'ko' ? 'ko-KR' : lang, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              <p className="text-[9px] text-slate-400">{t('발급번호 {no} · 누적 {n}분', { no: cert.number, n: cert.studyMinutes })}</p>
              <div className="mt-2 flex items-center justify-center gap-4">
                <KoreanBarcode value={cert.number} height={28} />
                <KoreanSeal size={54} />
                <KoreanQr value={qrTextFor(cert)} size={54} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
