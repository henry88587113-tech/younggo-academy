import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Sparkles,
  Link2,
  MessageSquareHeart,
} from 'lucide-react';
import * as attendance from '@/lib/academyAttendance';
import * as people from '@/lib/academyPeople';
import { getTeacherOperationsOptions } from '@/lib/teacherOperations';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import MakeupMissionDialog from '@/components/academy/MakeupMissionDialog';
import { buildAbsenceReplyLink } from '@/lib/absenceLink';
import { copyText } from '@/lib/parentReport';
import { useLiveRefresh } from '@/lib/useLiveRefresh';

const REASON_MIN = 2;
const REASON_MAX = 500;

function isManualStatus(att) {
  return att?.decision_source === 'MANUAL'
    || att?.status === 'PRESENT_MANUAL'
    || att?.status === 'EXCUSED';
}

function isActionable(att) {
  return att?.outcome === 'EVALUATED';
}

const PAGE_SIZE = 25;

const STATUS_LABEL = {
  PENDING: '학습 전',
  IN_PROGRESS: '학습 중',
  PRESENT_AUTO: '자동 출석',
  PRESENT_MANUAL: '수동 출석',
  EXCUSED: '공결',
  ABSENT: '결석',
  NO_REQUIREMENT: '필수 학습 없음',
  INTEGRITY_ERROR: '확인 필요',
  ERROR: '확인 필요',
};

const STATUS_BADGE = {
  PENDING: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-amber-100 text-amber-700',
  PRESENT_AUTO: 'bg-emerald-100 text-emerald-700',
  PRESENT_MANUAL: 'bg-emerald-100 text-emerald-700',
  EXCUSED: 'bg-sky-100 text-sky-700',
  ABSENT: 'bg-rose-100 text-rose-700',
  NO_REQUIREMENT: 'bg-slate-100 text-slate-400',
  INTEGRITY_ERROR: 'bg-orange-100 text-orange-700',
  ERROR: 'bg-orange-100 text-orange-700',
};

const SCOPE_TOO_LARGE_CODE = 'ATTENDANCE-STUDENT-SCOPE-TOO-LARGE';

function todaySeoul() {
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = f.formatToParts(new Date());
    let y = '', m = '', d = '';
    for (const p of parts) {
      if (p.type === 'year') y = p.value;
      else if (p.type === 'month') m = p.value;
      else if (p.type === 'day') d = p.value;
    }
    return `${y}-${m}-${d}`;
  } catch (e) {
    const n = new Date();
    const pad = (v) => String(v).padStart(2, '0');
    return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
  }
}

export default function AcademyAttendance() {
  const { academy_role, academy_name, academy_code } = useCurrentAcademy();
  const isTeacher = academy_role === 'TEACHER';
  const [date, setDate] = useState(todaySeoul());
  const [classId, setClassId] = useState('ALL');
  const [page, setPage] = useState(1);
  const [classes, setClasses] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [scopeTooLarge, setScopeTooLarge] = useState(false);
  const [actionTarget, setActionTarget] = useState(null);
  const [actionType, setActionType] = useState(null);
  const [reason, setReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [makeupTarget, setMakeupTarget] = useState(null);
  const { toast } = useToast();

  const loadClasses = useCallback(async () => {
    if (isTeacher) {
      const res = await getTeacherOperationsOptions();
      if (res && res.ok) {
        setClasses(res.classes || []);
      } else {
        setClasses([]);
      }
      return;
    }
    const res = await people.class_list();
    if (res.success) setClasses(res.data.classes || []);
  }, [isTeacher]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const load = useCallback(async (opts = {}) => {
    if (!opts.silent) {
      setLoading(true);
      setError(null);
      setScopeTooLarge(false);
    }
    const payload = {
      attendance_date: date,
      page,
      page_size: PAGE_SIZE,
    };
    if (classId !== 'ALL') payload.class_id = classId;
    const res = await attendance.listDailyAttendance(payload);
    if (!opts.silent) setLoading(false);
    if (res && res.ok) {
      setData(res);
    } else {
      const code = res?.error?.code;
      if (code === SCOPE_TOO_LARGE_CODE) {
        setScopeTooLarge(true);
        setData(null);
      } else {
        setError(res?.error?.message || '출석 현황을 불러오지 못했습니다. 잠시 후 다시 확인해주세요.');
        setData(null);
      }
    }
  }, [date, classId, page]);

  useEffect(() => {
    load();
  }, [load]);

  // 학부모가 폰에서 결석 사유를 보내면 원장님 화면에 몇 초 안에 나타난다.
  useLiveRefresh(load, { collections: ['AbsenceReason', 'AttendanceRecord'], intervalMs: 15000 });

  const onDateChange = (v) => {
    setDate(v);
    setPage(1);
  };
  const onClassChange = (v) => {
    setClassId(v);
    setPage(1);
  };

  const effectiveDate = data?.date || date;

  const openAction = (student, type) => {
    setActionTarget(student);
    setActionType(type);
    setReason('');
  };

  /* 학부모 1초 응답 링크 복사 — 링크만 따로 카톡·문자로 보낼 때 */
  const copyAbsenceLink = async (student) => {
    const link = buildAbsenceReplyLink({
      academyCode: academy_code,
      studentId: student.student_id,
      date: effectiveDate,
    });
    const ok = await copyText(link);
    toast({
      title: ok ? '학부모 1초 응답 링크를 복사했습니다.' : '링크를 복사하지 못했습니다.',
      description: ok
        ? '학부모에게 붙여넣기하면 로그인 없이 사유를 고를 수 있습니다.'
        : '문구를 직접 선택해 복사해 주세요.',
      variant: ok ? undefined : 'destructive',
    });
  };

  const closeAction = () => {
    if (actionLoading) return;
    setActionTarget(null);
    setActionType(null);
    setReason('');
  };

  const runAction = async () => {
    if (actionLoading || !actionTarget || !actionType) return;
    const studentId = actionTarget.student_id;
    const attendanceDate = effectiveDate;

    if (actionType === 'present' || actionType === 'excused') {
      const trimmed = reason.trim();
      if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) {
        toast({
          variant: 'destructive',
          title: `사유는 ${REASON_MIN}자 이상 ${REASON_MAX}자 이하여야 합니다.`,
        });
        return;
      }
      setActionLoading(true);
      const res = await attendance.setManualAttendanceStatus({
        student_id: studentId,
        attendance_date: attendanceDate,
        status: actionType === 'present' ? 'PRESENT_MANUAL' : 'EXCUSED',
        reason: trimmed,
      });
      setActionLoading(false);
      if (res && res.ok) {
        toast({ title: actionType === 'present' ? '수동 출석 인정 완료' : '공결 처리 완료' });
        closeAction();
        load();
      } else {
        toast({
          variant: 'destructive',
          title: res?.error?.message || '출석 상태를 변경하지 못했습니다.',
        });
      }
    } else if (actionType === 'clear') {
      setActionLoading(true);
      const res = await attendance.clearManualAttendanceStatus({
        student_id: studentId,
        attendance_date: attendanceDate,
      });
      setActionLoading(false);
      if (res && res.ok) {
        toast({ title: '수동 처리가 해제되었습니다.' });
        closeAction();
        load();
      } else {
        toast({
          variant: 'destructive',
          title: res?.error?.message || '수동 처리를 해제하지 못했습니다.',
        });
      }
    }
  };

  const renderActionMenu = (student) => {
    const att = student.attendance || {};
    if (!isActionable(att)) return null;
    const manual = isManualStatus(att);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" className="h-8 px-2">
            <MoreVertical className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => openAction(student, 'present')}>
            <CheckCircle2 className="w-3.5 h-3.5" />
            출석 인정
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openAction(student, 'excused')}>
            <ClipboardCheck className="w-3.5 h-3.5" />
            공결 처리
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setMakeupTarget(student)}>
            <Sparkles className="w-3.5 h-3.5" />
            {att.status === 'ABSENT' ? '보강 미션 발급' : '결석 처리 · 보강 미션'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => copyAbsenceLink(student)}>
            <Link2 className="w-3.5 h-3.5" />
            학부모 1초 응답 링크 복사
          </DropdownMenuItem>
          {manual && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => openAction(student, 'clear')}>
                <RotateCcw className="w-3.5 h-3.5" />
                수동 처리 해제
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const summary = data?.summary || null;
  const students = data?.students || [];
  const pagination = data?.pagination || null;

  const presentTotal = summary ? (summary.present_auto || 0) + (summary.present_manual || 0) : 0;

  const summaryCards = useMemo(() => {
    if (!summary) return [];
    return [
      { label: '출석 완료', value: presentTotal, tone: 'emerald' },
      { label: '학습 중', value: summary.in_progress || 0, tone: 'amber' },
      { label: '결석', value: summary.absent || 0, tone: 'rose' },
      { label: '공결', value: summary.excused || 0, tone: 'sky' },
      { label: '학습 전', value: summary.pending || 0, tone: 'slate' },
      { label: '필수 학습 없음', value: summary.no_requirement || 0, tone: 'slateLight' },
    ];
  }, [summary, presentTotal]);

  const toneClass = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    sky: 'bg-sky-50 text-sky-700',
    slate: 'bg-slate-100 text-slate-600',
    slateLight: 'bg-slate-50 text-slate-400',
  };

  const maxDate = todaySeoul();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">출석관리</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          학생들의 학습 완료 현황과 출석 상태를 확인합니다.
        </p>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">학습일</label>
              <Input
                type="date"
                value={date}
                max={maxDate}
                onChange={(e) => onDateChange(e.target.value)}
                className="w-[170px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">반</label>
              <Select value={classId} onValueChange={onClassChange}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{isTeacher ? '내 담당 반 전체' : '전체 반'}</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.class_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Scope too large notice */}
          {scopeTooLarge && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
              학생 수가 많아 전체 조회가 어렵습니다. 반을 선택하여 조회해주세요.
            </div>
          )}

          {/* Error */}
          {error && !scopeTooLarge && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* 학부모 1초 결석 사유 응답 알림 */}
          {!scopeTooLarge && !error && (summary?.parent_reason_count || 0) > 0 && (
            <div
              className="rounded-lg border border-sky-200 bg-sky-50 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
              data-testid="attendance-parent-reason-banner"
            >
              <p className="text-sm text-sky-900 flex items-center gap-1.5">
                <MessageSquareHeart className="w-4 h-4 text-sky-600" />
                학부모 1초 결석 사유 응답 <b>{summary.parent_reason_count}건</b>
              </p>
              <p className="text-xs text-sky-700/80">
                학생 행의 출석 상태 아래에 사유가 표시됩니다 · 메모까지 함께 저장됩니다.
              </p>
            </div>
          )}

          {/* Summary — PAGE scope */}
          {!scopeTooLarge && !error && summary && (
            <div>
              <p className="text-xs text-slate-400 mb-2">조회된 학생 현황 (현재 페이지)</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {summaryCards.map((c) => (
                  <div
                    key={c.label}
                    className={`rounded-lg px-3 py-2 ${toneClass[c.tone] || 'bg-slate-100 text-slate-600'}`}
                  >
                    <p className="text-lg font-semibold leading-tight">{c.value}</p>
                    <p className="text-xs mt-0.5">{c.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Student list */}
          {!scopeTooLarge && !error && (
            <>
              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                      <th className="py-2 px-2 font-medium">학생</th>
                      <th className="py-2 px-2 font-medium">반</th>
                      <th className="py-2 px-2 font-medium">학습 진행</th>
                      <th className="py-2 px-2 font-medium">출석 상태</th>
                      <th className="py-2 px-2 font-medium">관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      [0, 1, 2, 3].map((i) => (
                        <tr key={i} className="border-b border-slate-50">
                          <td className="py-2.5 px-2">
                            <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="h-4 w-12 bg-slate-100 rounded animate-pulse" />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="h-4 w-8 bg-slate-100 rounded animate-pulse" />
                          </td>
                        </tr>
                      ))
                    ) : students.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          <CalendarCheck className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                          조회할 학생이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => {
                        const att = s.attendance || {};
                        const statusKey = att.outcome === 'ERROR' || att.outcome === 'INTEGRITY_ERROR'
                          ? 'ERROR'
                          : att.status || 'PENDING';
                        const progress = att.outcome === 'NO_REQUIREMENT'
                          ? null
                          : `${att.completed_item_count ?? 0} / ${att.required_item_count ?? 0}`;
                        return (
                          <tr key={s.student_id} className="border-b border-slate-50 hover:bg-slate-50">
                            <td className="py-2.5 px-2">
                              <div className="font-medium text-slate-900">{s.student_name}</div>
                              {s.student_number && (
                                <div className="text-xs text-slate-400 font-mono">{s.student_number}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-slate-600">{s.class_name || '-'}</td>
                            <td className="py-2.5 px-2 text-slate-600">
                              {progress === null ? (
                                <span className="text-xs text-slate-400">-</span>
                              ) : (
                                progress
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <span
                                className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[statusKey] || 'bg-slate-100 text-slate-500'}`}
                              >
                                {STATUS_LABEL[statusKey] || statusKey}
                              </span>
                              {att.parent_reason && (
                                <div className="mt-1 text-[11px] leading-tight" data-testid="attendance-parent-reason">
                                  <span className="font-medium text-slate-700">
                                    {att.parent_reason.reason_emoji} {att.parent_reason.reason_label}
                                  </span>
                                  {att.parent_reason.memo && (
                                    <span className="text-slate-400"> · {att.parent_reason.memo}</span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              {renderActionMenu(s) || <span className="text-xs text-slate-300">-</span>}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="sm:hidden space-y-2">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <div key={i} className="rounded-lg border border-slate-100 p-3">
                      <div className="h-4 w-28 bg-slate-100 rounded animate-pulse mb-2" />
                      <div className="h-3 w-20 bg-slate-100 rounded animate-pulse" />
                    </div>
                  ))
                ) : students.length === 0 ? (
                  <div className="py-10 text-center text-slate-400">
                    <CalendarCheck className="w-8 h-8 mx-auto text-slate-200 mb-2" />
                    조회할 학생이 없습니다.
                  </div>
                ) : (
                  students.map((s) => {
                    const att = s.attendance || {};
                    const statusKey = att.outcome === 'ERROR' || att.outcome === 'INTEGRITY_ERROR'
                      ? 'ERROR'
                      : att.status || 'PENDING';
                    const progress = att.outcome === 'NO_REQUIREMENT'
                      ? null
                      : `${att.completed_item_count ?? 0} / ${att.required_item_count ?? 0}`;
                    return (
                      <div key={s.student_id} className="rounded-lg border border-slate-100 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">{s.student_name}</p>
                            <p className="text-xs text-slate-400">{s.class_name || '반 미배정'}</p>
                          </div>
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${STATUS_BADGE[statusKey] || 'bg-slate-100 text-slate-500'}`}
                          >
                            {STATUS_LABEL[statusKey] || statusKey}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>학습 진행</span>
                          <span className="font-medium text-slate-700">
                            {progress === null ? '-' : progress}
                          </span>
                        </div>
                        {att.parent_reason && (
                          <div className="rounded-md bg-sky-50 border border-sky-100 px-2.5 py-1.5 text-[11.5px] text-sky-900">
                            <b>{att.parent_reason.reason_emoji} {att.parent_reason.reason_label}</b>
                            {att.parent_reason.memo ? <span className="text-sky-700/80"> · {att.parent_reason.memo}</span> : null}
                          </div>
                        )}
                        {isActionable(att) && (
                          <div className="pt-1 border-t border-slate-100">
                            {renderActionMenu(s)}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Pagination */}
              {pagination && !loading && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-slate-400">
                    {pagination.total_students}명 · {pagination.page} / {pagination.total_pages}페이지
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      이전
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!pagination.has_more || loading}
                      onClick={() => setPage(page + 1)}
                    >
                      다음
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Manual Action Dialogs */}
      <Dialog
        open={!!actionTarget && (actionType === 'present' || actionType === 'excused')}
        onOpenChange={(v) => { if (!v) closeAction(); }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'present' ? '수동 출석 인정' : '공결 처리'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-sm text-slate-600 space-y-1">
              <p>학생: <span className="font-medium text-slate-900">{actionTarget?.student_name}</span></p>
              {actionTarget?.attendance && (
                <p>
                  현재 실제 학습:{' '}
                  <span className="font-medium text-slate-900">
                    {actionTarget.attendance.completed_item_count ?? 0} / {actionTarget.attendance.required_item_count ?? 0}
                  </span>
                </p>
              )}
              {actionType === 'present' && (
                <p className="text-xs text-slate-400">
                  출석은 인정하지만 실제 학습 진행도는 변경되지 않습니다.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="action-reason">
                사유 {actionType === 'excused' ? '*' : '*'}
              </Label>
              <Textarea
                id="action-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="사유를 입력해주세요"
                maxLength={REASON_MAX}
                rows={3}
                disabled={actionLoading}
              />
              <p className="text-xs text-slate-400">
                {reason.length} / {REASON_MAX}자 (최소 {REASON_MIN}자)
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={actionLoading}>
              취소
            </Button>
            <Button onClick={runAction} disabled={actionLoading}>
              {actionType === 'present' ? '출석 인정' : '공결 처리'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MakeupMissionDialog
        open={!!makeupTarget}
        onOpenChange={(v) => { if (!v) setMakeupTarget(null); }}
        academyName={academy_name}
        academyCode={academy_code}
        student={makeupTarget}
        date={effectiveDate}
        onIssued={load}
      />

      <Dialog
        open={!!actionTarget && actionType === 'clear'}
        onOpenChange={(v) => { if (!v) closeAction(); }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>수동 처리를 해제할까요?</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm text-slate-600">
            <p>학생: <span className="font-medium text-slate-900">{actionTarget?.student_name}</span></p>
            {actionTarget?.attendance && (
              <p>
                현재 실제 학습:{' '}
                <span className="font-medium text-slate-900">
                  {actionTarget.attendance.completed_item_count ?? 0} / {actionTarget.attendance.required_item_count ?? 0}
                </span>
              </p>
            )}
            <p className="text-xs text-slate-400">
              학생의 실제 학습 완료 상태를 기준으로 자동 출석 상태로 돌아갑니다.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={actionLoading}>
              취소
            </Button>
            <Button variant="destructive" onClick={runAction} disabled={actionLoading}>
              수동 처리 해제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}