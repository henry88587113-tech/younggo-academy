import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAbsenceContext, submitAbsenceReason } from '@/lib/absenceReason';
import { buildAbsenceReplyLink, ABSENCE_REASON_OPTIONS } from '@/lib/absenceLink';
import { useLiveRefresh } from '@/lib/useLiveRefresh';
import { CheckCircle2, Loader2, AlertCircle, Sparkles, Clock3, PencilLine, ShieldCheck } from 'lucide-react';

/**
 * ParentAbsenceReply — 학부모 1초 결석 사유 응답 (공개 페이지 · 로그인 불필요)
 *
 * 경로: /#/p/absence?code={학원코드}&student={학생id}&date={YYYY-MM-DD}
 *
 * 학부모는 링크만 누르면 열리고, 사유 버튼 하나만 누르면 즉시 저장된다.
 * (메모는 선택 · 저장 후에도 사유 변경 가능)
 */

const MEMO_MAX = 200;

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch (e) {
    return '';
  }
}

function Card({ children, className = '' }) {
  return (
    <div className={`rounded-3xl bg-white border border-slate-200/80 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] ${className}`}>
      {children}
    </div>
  );
}

export default function ParentAbsenceReply() {
  const [params] = useSearchParams();
  const code = params.get('code') || '';
  const studentId = params.get('student') || '';
  const date = params.get('date') || '';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [savingCode, setSavingCode] = useState(null);
  const [saved, setSaved] = useState(null);
  const [memo, setMemo] = useState('');
  const [memoDirty, setMemoDirty] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const link = useMemo(
    () => buildAbsenceReplyLink({ academyCode: code, studentId, date }),
    [code, studentId, date]
  );

  const load = useCallback(async (opts = {}) => {
    if (!opts.silent) setLoading(true);
    setError(null);
    if (!code || !studentId) {
      setLoading(false);
      setError({
        code: 'LINK',
        message: '링크가 올바르지 않습니다.',
        hint: '학원에서 받은 링크를 다시 열어 주세요.',
      });
      return;
    }
    const res = await getAbsenceContext({ code, student: studentId, date });
    if (!opts.silent) setLoading(false);
    if (res && res.ok) {
      setData(res.data);
      if (res.data.existing) {
        setSaved({
          reason: { code: res.data.existing.code, label: res.data.existing.label },
          memo: res.data.existing.memo || '',
          submitted_at: res.data.existing.submitted_at,
          replaced: true,
          message: '이미 사유를 보내 주셨어요.',
        });
        setMemo(res.data.existing.memo || '');
      }
    } else {
      setError({
        code: res?.error?.code || 'LOAD',
        message: res?.error?.message || '정보를 불러오지 못했습니다.',
        hint: '잠시 후 다시 시도하거나 학원으로 문의해 주세요.',
      });
    }
  }, [code, studentId, date]);

  useEffect(() => {
    load();
  }, [load]);

  // 배우자·다른 보호자가 먼저 응답했거나 학원에서 상태가 바뀌면 몇 초 안에 반영된다.
  useLiveRefresh(load, {
    collections: ['AbsenceReason', 'Academy'],
    intervalMs: 15000,
    enabled: Boolean(code && studentId) && !memoDirty && !savingCode,
  });

  const submit = async (reasonCode, memoText) => {
    if (savingCode) return;
    setSavingCode(reasonCode);
    setSaveError(null);
    const res = await submitAbsenceReason({
      code,
      student: studentId,
      date,
      reason_code: reasonCode,
      memo: memoText,
    });
    setSavingCode(null);
    if (res && res.ok) {
      setSaved({
        reason: res.data.reason,
        memo: res.data.memo || '',
        submitted_at: res.data.submitted_at,
        replaced: res.data.replaced,
        message: res.data.message,
      });
      setMemo(res.data.memo || '');
      setMemoDirty(false);
      setData((prev) => (prev ? { ...prev, existing: { code: reasonCode, memo: res.data.memo || '' } } : prev));
    } else {
      setSaveError(res?.error?.message || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  const onPick = (reasonCode) => {
    submit(reasonCode, memo.trim());
  };

  const onSaveMemo = () => {
    const current = saved?.reason?.code || data?.existing?.code;
    if (!current) return;
    submit(current, memo.trim());
  };

  const accent = data?.academy?.primary_color || '#4F46E5';
  const studentName = data?.student?.name || '학생';
  const dateLabel = data?.date_label || '오늘';
  const selectedCode = saved?.reason?.code || null;
  const selectedMeta = ABSENCE_REASON_OPTIONS.find((r) => r.code === selectedCode) || null;
  const lastLabel = selectedMeta ? `${selectedMeta.emoji} ${selectedMeta.label}` : saved?.reason?.label || '';

  return (
    <div
      className="min-h-screen bg-slate-50"
      data-testid="parent-absence-page"
      style={{ backgroundImage: `radial-gradient(1200px 400px at 50% -120px, ${accent}22, transparent 70%)` }}
    >
      <div className="mx-auto w-full max-w-md px-4 pt-6 pb-14">
        {/* 학원 배지 */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
            style={{ backgroundColor: `${accent}14`, color: accent }}
          >
            <Sparkles className="w-3 h-3" />
            {data ? data.academy.name : 'PLAYON 학원'}
          </span>
        </div>

        {loading ? (
          <Card className="p-10 flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <p className="text-sm">확인 중…</p>
          </Card>
        ) : error ? (
          <Card className="p-7 text-center space-y-3">
            <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
            <h1 className="text-lg font-semibold text-slate-900">{error.message}</h1>
            {error.hint && <p className="text-sm text-slate-500 leading-relaxed">{error.hint}</p>}
            <button
              type="button"
              onClick={load}
              className="mt-2 inline-flex items-center justify-center rounded-xl bg-slate-900 text-white text-sm font-semibold px-4 py-2.5"
            >
              다시 시도
            </button>
            {code && studentId && (
              <p className="pt-2 text-[10px] text-slate-300 break-all">{link}</p>
            )}
          </Card>
        ) : (
          <div className="space-y-3.5">
            {/* 헤더 */}
            <div className="text-center">
              <p className="text-[11px] font-semibold tracking-wide text-slate-400">
                {dateLabel} 결석 사유 · 1초 응답
              </p>
              <h1 className="mt-1.5 text-[22px] leading-snug font-bold text-slate-900">
                {studentName} 학생<br />
                <span style={{ color: accent }}>{dateLabel} 결석 사유</span>를 알려주세요
              </h1>
              <p className="mt-2 text-[13px] text-slate-500 leading-relaxed">
                아래 버튼 <b className="text-slate-700">하나만</b> 누르면 원장님께 바로 전달됩니다.
                {data?.class_name ? ` (${data.class_name})` : ''}
              </p>
            </div>

            {/* 저장 완료 안내 */}
            {saved && (
              <div
                className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4"
                data-testid="absence-saved"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-emerald-900">
                      {saved.replaced ? '사유가 저장되어 있어요' : '사유가 전달됐어요!'}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-emerald-800/80 leading-relaxed">
                      {studentName} 학생 · {dateLabel} · <b>{lastLabel}</b>
                      {saved.memo ? <span className="text-emerald-700"> — “{saved.memo}”</span> : null}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700/70">
                      <Clock3 className="w-3 h-3" />
                      {formatTime(saved.submitted_at) || '방금'} 저장
                      <span className="text-emerald-300">·</span>
                      <ShieldCheck className="w-3 h-3" />
                      원장님 화면에 바로 표시됩니다
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 사유 버튼 3개 */}
            <div className="space-y-2.5">
              {ABSENCE_REASON_OPTIONS.map((opt) => {
                const active = selectedCode === opt.code;
                const busy = savingCode === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    data-testid={`absence-reason-${opt.code}`}
                    onClick={() => onPick(opt.code)}
                    disabled={!!savingCode}
                    aria-pressed={active}
                    className={`w-full flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all disabled:opacity-60 ${
                      active
                        ? 'border-transparent bg-slate-900 text-white shadow-lg'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:shadow-sm active:scale-[0.99]'
                    }`}
                  >
                    <span
                      className={`w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0 ${
                        active ? 'bg-white/15' : 'bg-slate-50'
                      }`}
                    >
                      {opt.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] font-bold ${active ? 'text-white' : 'text-slate-900'}`}>
                        {opt.label}
                      </span>
                      <span className={`block text-[11.5px] mt-0.5 ${active ? 'text-white/70' : 'text-slate-400'}`}>
                        {opt.hint}
                      </span>
                    </span>
                    {busy ? (
                      <Loader2 className={`w-5 h-5 animate-spin ${active ? 'text-white' : 'text-slate-400'}`} />
                    ) : active ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-300">탭</span>
                    )}
                  </button>
                );
              })}
            </div>

            {saveError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700">
                {saveError}
              </div>
            )}

            {/* 선택 메모 */}
            <Card className="p-4">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">
                <PencilLine className="w-3.5 h-3.5 text-slate-400" />
                메모 (선택)
              </div>
              <textarea
                data-testid="absence-memo"
                value={memo}
                onChange={(e) => {
                  setMemo(e.target.value.slice(0, MEMO_MAX));
                  setMemoDirty(true);
                }}
                rows={2}
                placeholder="예) 39도 열이 나서 병원에 다녀왔습니다 (선택)"
                className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-300"
              />
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-slate-400">{memo.length} / {MEMO_MAX}자</span>
                {selectedCode && (
                  <button
                    type="button"
                    data-testid="absence-memo-save"
                    onClick={onSaveMemo}
                    disabled={!!savingCode || !memoDirty}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11.5px] font-semibold text-white disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    메모 저장
                  </button>
                )}
              </div>
            </Card>

            <p className="text-center text-[11px] text-slate-400 leading-relaxed">
              사유는 원장님만 볼 수 있어요. 잘못 눌렀다면 다른 버튼을 다시 눌러 바꿀 수 있습니다.
              <br />
              문의: {data?.academy?.name || '학원'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
