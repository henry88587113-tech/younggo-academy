import React from 'react';
import { Loader2, Mail, MailCheck, MailWarning, RefreshCw, ExternalLink, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

/**
 * ApprovalMailSection — 승인 안내 메일의 발송 상태 + 재발송 + Gmail 폴백.
 *
 * 쓰는 곳
 *   · 승인 직후 결과 창 (자동 발송 결과)
 *   · 승인 완료 카드 ([승인 메일 재발송])
 */

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const LAST_STATUS = {
  SENT: { label: '발송됨', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FAILED: { label: '발송 실패', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  SKIPPED: { label: '미발송', className: 'bg-slate-100 text-slate-500 border-slate-200' },
};

export default function ApprovalMailSection({
  target,
  state,
  onSend,
  last = {},
  lastError = '',
  previewText = '',
  dense = false,
}) {
  const phase = state?.phase || '';
  const busy = phase === 'sending';
  const lastMeta = LAST_STATUS[last.status] || null;

  return (
    <div
      className={`rounded-xl border p-3 ${dense ? 'border-slate-200' : 'border-indigo-100 bg-indigo-50/50'}`}
      data-testid="approval-mail-section"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Mail className={`w-4 h-4 ${dense ? 'text-slate-400' : 'text-indigo-500'}`} />
        <p className={`text-sm font-semibold ${dense ? 'text-slate-700' : 'text-indigo-800'}`}>
          승인 안내 메일 자동 발송
        </p>
        {phase === 'sent' && (
          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
            <MailCheck className="w-3 h-3 mr-1" /> 발송 완료
          </Badge>
        )}
        {phase === 'failed' && (
          <Badge variant="outline" className="text-[10px] bg-rose-50 text-rose-700 border-rose-200">
            <MailWarning className="w-3 h-3 mr-1" /> 발송 실패
          </Badge>
        )}
        {!phase && lastMeta && (
          <Badge variant="outline" className={`text-[10px] ${lastMeta.className}`} data-testid="approval-mail-last-status">
            {lastMeta.label}
            {last.sent_at ? ` · ${formatTime(last.sent_at)}` : ''}
          </Badge>
        )}
        <span className="text-[11px] text-slate-500 font-mono truncate max-w-[220px]" data-testid="approval-mail-to">
          {state?.to || target?.login_email || '받는 사람 없음'}
        </span>
      </div>

      {busy && (
        <p className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1.5" data-testid="approval-mail-status">
          <Loader2 className="w-3 h-3 animate-spin" /> EmailJS 로 발송하는 중...
        </p>
      )}

      {phase === 'sent' && (
        <p className="mt-1.5 text-[11px] text-emerald-800 leading-relaxed" data-testid="approval-mail-status">
          원장님 이메일로 승인 안내 메일을 보냈습니다.
          {state?.sent_at ? ` (${formatTime(state.sent_at)})` : ''}
        </p>
      )}

      {phase === 'failed' && (
        <div className="mt-1.5 space-y-2" data-testid="approval-mail-status">
          <p className="text-[11px] text-rose-800 leading-relaxed">{state?.message}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs bg-white"
            >
              <a href={state?.gmail_url} target="_blank" rel="noreferrer" data-testid="approval-mail-gmail">
                <ExternalLink className="w-3 h-3 mr-1" /> Gmail 작성 창으로 바로 보내기
              </a>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs bg-white"
              onClick={() => onSend?.(target)}
              disabled={busy}
              data-testid="approval-mail-retry"
            >
              <RefreshCw className="w-3 h-3 mr-1" /> 다시 시도
            </Button>
          </div>
        </div>
      )}

      {phase === 'sent' && (
        <div className="mt-1.5 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs bg-white"
            onClick={() => onSend?.(target)}
            disabled={busy}
            data-testid="approval-mail-resend"
          >
            <RefreshCw className="w-3 h-3 mr-1" /> 메일 다시 보내기
          </Button>
          {state?.gmail_url && (
            <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs bg-white">
              <a href={state.gmail_url} target="_blank" rel="noreferrer">
                <ExternalLink className="w-3 h-3 mr-1" /> Gmail 로 직접
              </a>
            </Button>
          )}
        </div>
      )}

      {/* 승인 완료 카드에서 마지막 실패 사유를 남긴다 */}
      {!phase && last.status === 'FAILED' && lastError && (
        <div className="mt-1.5 space-y-1.5">
          <p className="text-[11px] text-rose-700 leading-relaxed">{lastError}</p>
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs"
            onClick={() => onSend?.(target)}
            data-testid="resend-approval-mail"
          >
            <RefreshCw className="w-3 h-3 mr-1" /> 승인 메일 재발송
          </Button>
        </div>
      )}

      {!phase && last.status !== 'FAILED' && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs"
            onClick={() => onSend?.(target)}
            disabled={busy}
            data-testid="resend-approval-mail"
          >
            <RefreshCw className="w-3 h-3 mr-1" /> 승인 메일 재발송
          </Button>
          <span className="text-[11px] text-slate-400">
            {target?.login_email ? `${target.login_email} 로` : '원장님 이메일로'} 다시 보냅니다.
          </span>
        </div>
      )}

      {previewText && (
        <details className="mt-2 group">
          <summary className="text-[11px] text-slate-500 cursor-pointer inline-flex items-center gap-1">
            <ChevronDown className="w-3 h-3" /> 메일 본문 미리보기
          </summary>
          <pre className="mt-1.5 text-[11px] text-slate-600 whitespace-pre-wrap leading-relaxed font-sans bg-white/80 border border-slate-200 rounded-lg p-2 max-h-52 overflow-y-auto">
            {previewText}
          </pre>
        </details>
      )}
    </div>
  );
}
