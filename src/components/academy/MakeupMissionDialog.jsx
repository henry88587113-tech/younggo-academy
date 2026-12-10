import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Badge } from '@/components/ui/badge';
import { Check, Copy, Bell, Loader2, Gamepad2, Smartphone, X, Sparkles, Link2 } from 'lucide-react';
import { issueMakeupMission } from '@/lib/academyOps';
import { copyText, trySystemNotification, formatKoreanDate } from '@/lib/parentReport';
import { buildAbsenceReplyLink } from '@/lib/absenceLink';

/**
 * MakeupMissionDialog
 * 출석관리에서 학생을 "결석 처리"하면서, 그 반의 오늘 단어·문장 게임 세트를
 * 보강 미션(숙제)으로 즉시 발급한다. 발급 후 학부모 안내 문구를 바로 복사/푸시할 수 있다.
 */
export default function MakeupMissionDialog({ open, onOpenChange, academyName, academyCode, student, date, onIssued }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pushed, setPushed] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setResult(null);
      setError(null);
      setCopied(false);
      setCopiedLink(false);
      setPushed(false);
      setLoading(false);
    }
  }, [open, student?.student_id]);

  const att = student?.attendance || {};
  const replyLink = buildAbsenceReplyLink({
    academyCode,
    studentId: student?.student_id,
    date,
  });
  const shownLink = result?.absence_reply_link || replyLink;

  async function onCopyLink() {
    const ok = await copyText(shownLink);
    setCopiedLink(ok);
    setTimeout(() => setCopiedLink(false), 2200);
  }

  async function issue() {
    if (!student || loading) return;
    setLoading(true);
    setError(null);
    const res = await issueMakeupMission({
      student_id: student.student_id,
      attendance_date: date,
      mark_absent: true,
    });
    setLoading(false);
    if (res.success) {
      setResult(res.data);
      toast({
        title: res.data.already_issued ? '이미 발급된 보강 미션이 있습니다.' : '보강 미션이 발급되었습니다.',
      });
      if (onIssued) onIssued();
    } else {
      setError(res.error_message || '보강 미션을 발급하지 못했습니다.');
    }
  }

  async function onCopy() {
    const ok = await copyText(result?.parent_message || '');
    setCopied(ok);
    setTimeout(() => setCopied(false), 2200);
  }

  function onPush() {
    const sent = trySystemNotification(
      `${academyName || '학원'} 보강 미션`,
      `${student?.student_name || '학생'} 학생에게 보강 게임 미션이 발급되었습니다.`
    );
    setPushed(true);
    if (sent) toast({ title: '브라우저 알림으로 학부모 안내를 보냈습니다.' });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">
            {result ? '보강 미션 발급 완료' : '결석 처리 · 보강 미션 발급'}
          </DialogTitle>
        </DialogHeader>

        {!result && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 p-3.5 space-y-1 text-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">{student?.student_name}</p>
                <Badge variant="outline" className="text-[10px]">{student?.class_name || '반 미배정'}</Badge>
              </div>
              <p className="text-xs text-slate-500">
                {formatKoreanDate(date)} · 현재 학습 {att.completed_item_count ?? 0} / {att.required_item_count ?? 0}
              </p>
            </div>

            <div className="rounded-lg bg-indigo-50 border border-indigo-100 p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
                <Sparkles className="w-4 h-4" />
                클릭 한 번으로 자동 발급됩니다
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-indigo-800/80 leading-relaxed">
                <li>· 이 반의 오늘 단어·문장 게임 세트를 그대로 복사해 <b>학생 전용 보강 숙제</b>를 만듭니다.</li>
                <li>· 출석은 결석으로 기록되고, 보강 숙제는 출석 판정에 영향을 주지 않습니다.</li>
                <li>· 학부모에게 보낼 안내 문구가 바로 생성되어 복사·알림 전송이 가능합니다.</li>
                <li>· 안내 문구에 <b>학부모 1초 응답 링크</b>가 함께 들어갑니다. (로그인 없이 버튼 한 번)</li>
              </ul>
            </div>

            {error && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>
        )}

        {result && (
          <div className="space-y-3">
            {result.already_issued && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
                같은 날짜의 보강 미션이 이미 있어 새로 만들지 않았습니다.
              </div>
            )}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <Check className="w-4 h-4" />
                {result.assignment?.title || '보강 미션'}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(result.assignment?.items || []).map((it) => (
                  <span
                    key={it.game_code}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[11px] text-emerald-700"
                  >
                    <Gamepad2 className="w-3 h-3" />
                    {it.game_name} {it.required_count}회
                  </span>
                ))}
                {(!result.assignment?.items || result.assignment.items.length === 0) && (
                  <span className="text-[11px] text-emerald-700">이미 발급된 미션입니다.</span>
                )}
              </div>
              <p className="text-[11px] text-emerald-700/70 mt-2">
                기한 {result.assignment?.due_at ? String(result.assignment.due_at).slice(5, 10).replace('-', '/') : '-'} 23:59
                {result.attendance_status === 'ABSENT' ? ' · 출석: 결석 처리됨' : ''}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5">학부모 안내 문구</p>
              <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-[12.5px] leading-relaxed text-slate-700 font-sans">
                {result.parent_message}
              </pre>
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5" data-testid="absence-reply-link-box">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-sky-900">
                <Link2 className="w-3.5 h-3.5" />
                학부모 1초 응답 링크 (문구에 자동 포함)
              </div>
              <p className="mt-1 text-[11px] text-sky-800/80 leading-relaxed">
                학부모가 이 링크를 누르면 로그인 없이 사유 버튼 3개 중 하나만 누르면 됩니다.
              </p>
              <p className="mt-2 break-all rounded-lg bg-white/80 border border-sky-100 px-2.5 py-2 font-mono text-[10.5px] text-sky-800">
                {shownLink}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={onCopyLink}>
                  {copiedLink ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                  {copiedLink ? '링크 복사됨' : '링크만 복사'}
                </Button>
                <a
                  href={shownLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-7 items-center rounded-md border border-sky-200 bg-white px-2.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100"
                >
                  미리 열어보기
                </a>
              </div>
            </div>

            {pushed && (
              <div className="rounded-xl border border-slate-800 bg-slate-900 text-white p-3 flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Smartphone className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold">{academyName} · 학부모 앱 알림</p>
                    <button type="button" onClick={() => setPushed(false)} className="text-white/50" aria-label="닫기">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-xs mt-0.5 leading-snug">
                    {student?.student_name} 학생 보강 게임 미션이 도착했습니다. 10분이면 끝나요!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {!result ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                취소
              </Button>
              <Button onClick={issue} disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                {loading ? '발급 중…' : '결석 처리 + 보강 발급'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>닫기</Button>
              <Button variant="outline" onClick={onPush}>
                <Bell className="w-4 h-4 mr-1.5" />
                알림 보내기
              </Button>
              <Button onClick={onCopy}>
                {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copied ? '복사됨' : '안내 문구 복사'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
