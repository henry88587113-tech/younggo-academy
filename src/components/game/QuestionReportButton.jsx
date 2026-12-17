import React, { useState } from 'react';
import { Bug, Check, X, Loader2 } from 'lucide-react';
import { REPORT_REASONS, sendQuestionReport } from '@/lib/questionReport';

/**
 * QuestionReportButton — 게임 화면의 🐛 1초 문항 신고
 *
 * · 게임 상단 줄(점수 옆)에 작게 붙는다. 누르면 이유 칩이 뜨고, 칩을 고르면 **바로 전송**된다.
 * · 같이 보내는 것: 문제 id·문제·보기·정답·내가 고른 답·게임·레벨·학원 코드·트랙
 *   → 관제탑 `bug_reports` 에 그대로 쌓여, 들어오는 족족 고칠 수 있다.
 * · 전송이 실패해도 게임은 멈추지 않는다(안내 문구만 보여 준다).
 */
export default function QuestionReportButton({
  question, gameCode, gameName, level, academyCode, studentName, chosen, className = '',
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const [memo, setMemo] = useState('');

  const submit = async (reason) => {
    setState('sending');
    const ok = await sendQuestionReport({
      question, gameCode, gameName, level, academyCode, studentName, reason, memo, chosen,
    });
    setState(ok ? 'done' : 'error');
    if (ok) {
      setMemo('');
      window.setTimeout(() => { setOpen(false); setState('idle'); }, 1600);
    }
  };

  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); setState('idle'); }}
        data-testid="question-report-button"
        title="이 문제가 이상해요? 1초 신고"
        aria-label="문항 신고"
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
      >
        <Bug className="h-3 w-3" /> 신고
      </button>

      {open ? (
        <div
          className="absolute right-0 top-7 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl"
          data-testid="question-report-sheet"
        >
          {state === 'done' ? (
            <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-2 text-[11.5px] font-bold text-emerald-700">
              <Check className="h-3.5 w-3.5" /> 접수됐어요. 고맙습니다!
            </p>
          ) : state === 'error' ? (
            <p className="rounded-xl bg-rose-50 px-2.5 py-2 text-[11.5px] font-bold text-rose-700">
              전송이 안 됐어요. 잠시 뒤 다시 눌러 주세요.
            </p>
          ) : (
            <>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-slate-700">이 문제, 무엇이 이상한가요?</p>
                <button type="button" onClick={() => setOpen(false)} className="rounded p-0.5 text-slate-400 hover:bg-slate-100" aria-label="닫기">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    disabled={state === 'sending'}
                    onClick={() => submit(r.id)}
                    data-testid={`question-report-reason-${r.id}`}
                    className="rounded-xl border border-slate-200 px-2 py-1.5 text-left text-[10.5px] font-bold text-slate-600 hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <span aria-hidden="true">{r.emoji}</span> {r.label}
                  </button>
                ))}
              </div>
              <input
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                maxLength={200}
                placeholder="한 줄 메모(선택)"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10.5px] outline-none focus:border-slate-300"
              />
              {state === 'sending' ? (
                <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" /> 보내는 중…
                </p>
              ) : (
                <p className="mt-1 text-[9.5px] leading-snug text-slate-400">
                  문제·보기·내 답이 함께 전달돼요. 칩을 누르면 바로 전송됩니다.
                </p>
              )}
            </>
          )}
        </div>
      ) : null}
    </span>
  );
}
