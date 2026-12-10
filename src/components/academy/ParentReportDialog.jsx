import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, Copy, Check, X, Smartphone } from 'lucide-react';
import {
  buildStudentReport,
  copyText,
  trySystemNotification,
  notificationPermission,
} from '@/lib/parentReport';

/**
 * ParentReportDialog
 * 학생 1명의 학부모 안심 리포트를 보여 주고, 원클릭 복사 / 푸시(브라우저 알림) 시뮬레이션을 제공한다.
 */
export default function ParentReportDialog({
  open,
  onOpenChange,
  academyName,
  studentName,
  className,
  status,
  completed,
  required,
  weekSessions,
  weekAccuracy,
  signals,
  dateLabel,
}) {
  const [copied, setCopied] = useState(false);
  const [pushState, setPushState] = useState('idle');

  const text = useMemo(
    () =>
      buildStudentReport({
        academyName,
        studentName,
        className,
        status,
        completed,
        required,
        weekSessions,
        weekAccuracy,
        signals,
        dateLabel,
      }),
    [academyName, studentName, className, status, completed, required, weekSessions, weekAccuracy, signals, dateLabel]
  );

  async function onCopy() {
    const ok = await copyText(text);
    setCopied(ok);
    setTimeout(() => setCopied(false), 2200);
  }

  function onPush() {
    const sent = trySystemNotification(`${academyName || '학원'} 알림`, `${studentName} 학생의 오늘 학습 리포트가 도착했습니다.`);
    setPushState(sent ? 'system' : 'inapp');
    setTimeout(() => setPushState((s) => (s === 'system' ? 'idle' : s)), 5000);
  }

  const permission = notificationPermission();

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setCopied(false);
          setPushState('idle');
        }
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">학부모 안심 리포트</DialogTitle>
        </DialogHeader>

        {pushState !== 'idle' && pushState !== 'system' && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 text-white p-3.5 shadow-lg">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold truncate">{academyName || '학원'} · 학부모 앱 알림</p>
                  <button
                    type="button"
                    onClick={() => setPushState('idle')}
                    className="text-white/50 hover:text-white"
                    aria-label="알림 닫기"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm mt-0.5 leading-snug">
                  {studentName} 학생의 오늘 학습 리포트가 도착했습니다.
                </p>
                <p className="text-[11px] text-white/50 mt-1">방금 · 앱 알림으로 표시</p>
              </div>
            </div>
          </div>
        )}
        {pushState === 'system' && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
            브라우저 알림으로 발송했습니다. (OS 알림 권한 허용됨)
          </div>
        )}

        <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 border border-slate-200 p-4 text-[13px] leading-relaxed text-slate-700 max-h-72 overflow-y-auto font-sans">
          {text}
        </pre>

        <p className="text-[11px] text-slate-400">
          {permission === 'granted'
            ? '브라우저 알림 권한이 허용되어 있어요.'
            : permission === 'denied'
              ? '브라우저 알림이 차단되어 있어 앱 안 알림 카드로 표시됩니다.'
              : permission === 'unsupported'
                ? '이 브라우저는 알림 API를 지원하지 않아 앱 안 알림 카드로 표시됩니다.'
                : '알림 권한을 허용하면 OS 알림으로도 보낼 수 있어요. (Dashboard > 알림 받기)'}
        </p>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          <Button variant="outline" onClick={onPush}>
            <Bell className="w-4 h-4 mr-1.5" />
            알림 보내기
          </Button>
          <Button onClick={onCopy}>
            {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
            {copied ? '복사됨' : '카톡용 복사'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
