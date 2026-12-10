import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
import { useToast } from '@/components/ui/use-toast';
import { Plus, BookOpen, Settings2, MoreVertical, Send, Ban, Loader2, Pencil } from 'lucide-react';
import * as attendance from '@/lib/academyAttendance';
import * as people from '@/lib/academyPeople';
import { getTeacherOperationsOptions } from '@/lib/teacherOperations';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import AssignmentItemEditor from '@/components/academy/AssignmentItemEditor';

const PUBLISH_FRIENDLY = {
  'ATTENDANCE-ASSIGNMENT-PUBLISH-007': '게시할 숙제 항목이 없습니다. 필수 학습을 먼저 설정해주세요.',
  'ATTENDANCE-ASSIGNMENT-PUBLISH-008': '출석 반영 숙제에는 필수 항목이 최소 1개 필요합니다.',
  'ATTENDANCE-ASSIGNMENT-PUBLISH-009': '출석 반영 숙제에는 마감시간이 필요합니다.',
  'ATTENDANCE-ASSIGNMENT-PUBLISH-013': '마감 시간이 이미 지난 숙제는 게시할 수 없습니다.',
  'ATTENDANCE-ASSIGNMENT-PUBLISH-012': '마감시간은 학습일 이후여야 합니다.',
};

const CANCEL_FRIENDLY = {
  'ATTENDANCE-ASSIGNMENT-CANCEL-008': '이미 학습이 시작된 숙제는 취소할 수 없습니다.',
  'ATTENDANCE-ASSIGNMENT-CANCEL-006': '이미 취소되었거나 보관된 숙제입니다.',
};

function friendlyMessage(errorCode, fallback, map) {
  if (errorCode && map[errorCode]) return map[errorCode];
  return fallback;
}

const STATUS_LABEL = {
  DRAFT: '작성 중',
  PUBLISHED: '게시됨',
  CANCELLED: '취소됨',
  ARCHIVED: '보관됨',
};

const STATUS_BADGE = {
  DRAFT: 'bg-slate-100 text-slate-600',
  PUBLISHED: 'bg-emerald-50 text-emerald-600',
  CANCELLED: 'bg-rose-50 text-rose-600',
  ARCHIVED: 'bg-slate-100 text-slate-400',
};

function formatDate(value) {
  if (!value) return '-';
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('ko-KR', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (e) {
    return '-';
  }
}

function toLocalDateTimeInput(date) {
  // yyyy-MM-ddTHH:mm for <input type="datetime-local">
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AcademyAssignments() {
  const { toast } = useToast();
  const { academy_role } = useCurrentAcademy();
  const isTeacher = academy_role === 'TEACHER';
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState(null);
  const [actionType, setActionType] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    target_type: 'CLASS',
    class_id: '',
    student_id: '',
    assignment_date: '',
    due_at: '',
    attendance_required: true,
  });

  // form state
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState({
    title: '',
    target_type: 'CLASS',
    class_id: '',
    student_id: '',
    assignment_date: toLocalDateTimeInput(new Date()),
    due_at: '',
    attendance_required: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const res = await attendance.listAssignments({});
    if (res && res.ok) {
      setAssignments(res.assignments || []);
    } else {
      setError(true);
    }
    setLoading(false);
  }, []);

  const loadOptions = useCallback(async () => {
    if (isTeacher) {
      const res = await getTeacherOperationsOptions();
      if (res && res.ok) {
        setClasses(res.classes || []);
        setStudents(res.students || []);
      } else {
        setClasses([]);
        setStudents([]);
        toast({ variant: 'destructive', title: '담당 반 정보를 불러오지 못했습니다.' });
      }
      return;
    }
    const [cRes, sRes] = await Promise.all([people.class_list(), people.student_list()]);
    if (cRes.success) setClasses(cRes.data.classes || []);
    if (sRes.success) setStudents(sRes.data.students || []);
  }, [isTeacher, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const resetForm = () => {
    setForm({
      title: '',
      target_type: 'CLASS',
      class_id: '',
      student_id: '',
      assignment_date: toLocalDateTimeInput(new Date()),
      due_at: '',
      attendance_required: true,
    });
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!form.title.trim()) {
      toast({ variant: 'destructive', title: '숙제 제목을 입력해주세요.' });
      return;
    }
    if (form.target_type === 'CLASS' && !form.class_id) {
      toast({ variant: 'destructive', title: '반을 선택해주세요.' });
      return;
    }
    if (form.target_type === 'STUDENT' && !form.student_id) {
      toast({ variant: 'destructive', title: '학생을 선택해주세요.' });
      return;
    }
    if (!form.assignment_date) {
      toast({ variant: 'destructive', title: '학습일을 입력해주세요.' });
      return;
    }
    if (form.attendance_required && !form.due_at) {
      toast({ variant: 'destructive', title: '출석 반영 시 마감시간이 필요합니다.' });
      return;
    }

    setSubmitting(true);
    const payload = {
      title: form.title.trim(),
      target_type: form.target_type,
      assignment_date: form.assignment_date ? new Date(form.assignment_date).toISOString() : null,
      due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
      attendance_required: form.attendance_required,
    };
    if (form.target_type === 'CLASS') {
      payload.class_id = form.class_id;
    } else {
      payload.student_id = form.student_id;
    }

    const res = await attendance.createAssignment(payload);
    setSubmitting(false);
    if (res && res.ok) {
      toast({ title: '숙제 초안이 생성되었습니다.' });
      setDialogOpen(false);
      load();
    } else {
      toast({ variant: 'destructive', title: res?.error_message || '숙제 생성에 실패했습니다.' });
    }
  };

  const className = (id) => classes.find((c) => c.id === id)?.class_name || '-';
  const studentName = (id) => students.find((s) => s.id === id)?.student_name || '-';

  const renderActions = (a) => {
    if (a.status !== 'DRAFT' && a.status !== 'PUBLISHED') return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" className="h-8 px-2">
            <MoreVertical className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {a.status === 'DRAFT' && (
            <>
              <DropdownMenuItem onClick={() => openEditDraft(a)}>
                <Pencil className="w-3.5 h-3.5" />
                기본정보 수정
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setEditingAssignment(a); setEditorOpen(true); }}>
                <Settings2 className="w-3.5 h-3.5" />
                내용 설정
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openPublish(a)}>
                <Send className="w-3.5 h-3.5" />
                게시하기
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-rose-600" onClick={() => openCancel(a)}>
                <Ban className="w-3.5 h-3.5" />
                취소
              </DropdownMenuItem>
            </>
          )}
          {a.status === 'PUBLISHED' && (
            <DropdownMenuItem className="text-rose-600" onClick={() => openCancel(a)}>
              <Ban className="w-3.5 h-3.5" />
              취소
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const openPublish = (a) => {
    setActionTarget(a);
    setActionType('publish');
  };

  const openCancel = (a) => {
    setActionTarget(a);
    setActionType('cancel');
  };

  const openEditDraft = (a) => {
    setEditTarget(a);
    setEditForm({
      title: a.title || '',
      target_type: a.target_type || 'CLASS',
      class_id: a.class_id || '',
      student_id: a.student_id || '',
      assignment_date: a.assignment_date ? toLocalDateTimeInput(new Date(a.assignment_date)) : '',
      due_at: a.due_at ? toLocalDateTimeInput(new Date(a.due_at)) : '',
      attendance_required: a.attendance_required !== false,
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async () => {
    if (editSubmitting || !editTarget) return;
    if (!editForm.title.trim()) {
      toast({ variant: 'destructive', title: '숙제 제목을 입력해주세요.' });
      return;
    }
    if (editForm.target_type === 'CLASS' && !editForm.class_id) {
      toast({ variant: 'destructive', title: '반을 선택해주세요.' });
      return;
    }
    if (editForm.target_type === 'STUDENT' && !editForm.student_id) {
      toast({ variant: 'destructive', title: '학생을 선택해주세요.' });
      return;
    }
    if (!editForm.assignment_date) {
      toast({ variant: 'destructive', title: '학습일을 입력해주세요.' });
      return;
    }
    if (editForm.attendance_required && !editForm.due_at) {
      toast({ variant: 'destructive', title: '출석 반영 시 마감시간이 필요합니다.' });
      return;
    }

    setEditSubmitting(true);
    const payload = {
      assignment_id: editTarget.id,
      title: editForm.title.trim(),
      target_type: editForm.target_type,
      assignment_date: editForm.assignment_date ? new Date(editForm.assignment_date).toISOString() : null,
      due_at: editForm.due_at ? new Date(editForm.due_at).toISOString() : null,
      attendance_required: editForm.attendance_required,
    };
    if (editForm.target_type === 'CLASS') {
      payload.class_id = editForm.class_id;
    } else {
      payload.student_id = editForm.student_id;
    }

    const res = await attendance.updateAssignmentDraft(payload);
    setEditSubmitting(false);
    if (res && res.ok) {
      toast({ title: '숙제 기본정보가 수정되었습니다.' });
      setEditOpen(false);
      setEditTarget(null);
      load();
    } else {
      toast({ variant: 'destructive', title: res?.error_message || '숙제 기본정보를 수정하지 못했습니다.' });
    }
  };

  const runAction = async () => {
    if (actionLoading || !actionTarget || !actionType) return;
    setActionLoading(true);
    const payload = { assignment_id: actionTarget.id };
    const res = actionType === 'publish'
      ? await attendance.publishAssignment(payload)
      : await attendance.cancelAssignment(payload);
    setActionLoading(false);
    if (res && res.ok) {
      toast({ title: actionType === 'publish' ? '숙제가 게시되었습니다.' : '숙제가 취소되었습니다.' });
      setActionTarget(null);
      setActionType(null);
      load();
    } else {
      const code = res?.error?.code;
      const msg = actionType === 'publish'
        ? friendlyMessage(code, res?.error?.message || '숙제를 게시할 수 없습니다. 필수 학습과 마감시간 설정을 확인해주세요.', PUBLISH_FRIENDLY)
        : friendlyMessage(code, res?.error?.message || '숙제를 취소할 수 없습니다.', CANCEL_FRIENDLY);
      toast({ variant: 'destructive', title: msg });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">숙제관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            학생들에게 오늘의 학습을 지정하고 출석 기준이 되는 필수 학습을 관리합니다.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          숙제 만들기
        </Button>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-2 font-medium">제목</th>
                  <th className="py-2 px-2 font-medium">학습일</th>
                  <th className="py-2 px-2 font-medium">대상</th>
                  <th className="py-2 px-2 font-medium">출석 반영</th>
                  <th className="py-2 px-2 font-medium">마감시간</th>
                  <th className="py-2 px-2 font-medium">상태</th>
                  <th className="py-2 px-2 font-medium">관리</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8">
                      <div className="space-y-2 max-w-md mx-auto">
                        <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                        <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
                        <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
                      </div>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      숙제 목록을 불러오지 못했습니다.
                    </td>
                  </tr>
                ) : assignments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center">
                          <BookOpen className="w-6 h-6 text-slate-300" />
                        </div>
                        <p className="text-sm text-slate-400">
                          아직 등록된 숙제가 없습니다.
                        </p>
                        <p className="text-xs text-slate-400">
                          학생에게 오늘의 학습을 만들어보세요.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  assignments.map((a) => (
                    <tr key={a.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="py-2.5 px-2 font-medium text-slate-900 max-w-[220px] truncate" title={a.title}>{a.title}</td>
                      <td className="py-2.5 px-2 text-slate-600">{formatDate(a.assignment_date)}</td>
                      <td className="py-2.5 px-2 text-slate-600">
                        {a.target_type === 'CLASS'
                          ? `반 · ${className(a.class_id)}`
                          : `학생 · ${studentName(a.student_id)}`}
                      </td>
                      <td className="py-2.5 px-2">
                        {a.attendance_required ? (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
                            출석 반영
                          </span>
                        ) : (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                            일반 학습
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600">{formatDate(a.due_at)}</td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-500'}`}
                        >
                          {STATUS_LABEL[a.status] || a.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-2">
                        {renderActions(a) || <span className="text-xs text-slate-300">-</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="py-8 text-center text-sm text-slate-400">불러오는 중...</div>
            ) : error ? (
              <div className="py-8 text-center text-sm text-slate-500">
                숙제 목록을 불러오지 못했습니다.
              </div>
            ) : assignments.length === 0 ? (
              <div className="py-10 text-center">
                <div className="w-12 h-12 rounded-xl bg-slate-100 mx-auto flex items-center justify-center mb-2">
                  <BookOpen className="w-6 h-6 text-slate-300" />
                </div>
                <p className="text-sm text-slate-400">아직 등록된 숙제가 없습니다.</p>
                <p className="text-xs text-slate-400 mt-1">학생에게 오늘의 학습을 만들어보세요.</p>
              </div>
            ) : (
              assignments.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 break-words min-w-0 flex-1">
                      {a.title}
                    </p>
                    {renderActions(a) && <div className="shrink-0">{renderActions(a)}</div>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-500'}`}>
                      {STATUS_LABEL[a.status] || a.status}
                    </span>
                    {a.attendance_required ? (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">출석 반영</span>
                    ) : (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">일반 학습</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 space-y-1">
                    <div className="flex gap-2">
                      <span className="shrink-0 w-10">대상</span>
                      <span className="font-medium text-slate-700 break-words min-w-0">
                        {a.target_type === 'CLASS' ? `반 · ${className(a.class_id)}` : `학생 · ${studentName(a.student_id)}`}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="shrink-0 w-10">학습일</span>
                      <span className="font-medium text-slate-700">{formatDate(a.assignment_date)}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="shrink-0 w-10">마감</span>
                      <span className="font-medium text-slate-700">{formatDate(a.due_at)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Draft Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => !submitting && setDialogOpen(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>숙제 만들기</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="asg-title">숙제 제목</Label>
              <Input
                id="asg-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="예: 오늘의 영어 학습"
                maxLength={200}
              />
            </div>

            <div className="space-y-1.5">
              <Label>대상 유형</Label>
              <Select
                value={form.target_type}
                onValueChange={(v) => setForm({ ...form, target_type: v, class_id: '', student_id: '' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLASS">반 전체</SelectItem>
                  <SelectItem value="STUDENT">개별 학생</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.target_type === 'CLASS' ? (
              <div className="space-y-1.5">
                <Label>반</Label>
                <Select
                  value={form.class_id}
                  onValueChange={(v) => setForm({ ...form, class_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="반 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.class_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>학생</Label>
                <Select
                  value={form.student_id}
                  onValueChange={(v) => setForm({ ...form, student_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="학생 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.student_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="asg-date">학습일</Label>
                <Input
                  id="asg-date"
                  type="datetime-local"
                  value={form.assignment_date}
                  onChange={(e) => setForm({ ...form, assignment_date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-due">마감시간</Label>
                <Input
                  id="asg-due"
                  type="datetime-local"
                  value={form.due_at}
                  onChange={(e) => setForm({ ...form, due_at: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="asg-att" className="cursor-pointer">출석에 반영</Label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    학생이 이 숙제의 필수 학습을 모두 완료하면 자동 출석으로 인정됩니다.
                  </p>
                </div>
                <Switch
                  id="asg-att"
                  checked={form.attendance_required}
                  onCheckedChange={(v) => setForm({ ...form, attendance_required: v })}
                />
              </div>
              {form.attendance_required && (
                <p className="text-xs text-amber-600">
                  출석 반영 시 마감시간이 필요합니다.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={submitting}
            >
              취소
            </Button>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? '생성 중...' : '초안 생성'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AssignmentItemEditor
        assignment={editingAssignment}
        open={editorOpen}
        onOpenChange={setEditorOpen}
      />

      {/* Draft Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={(v) => !editSubmitting && setEditOpen(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>기본정보 수정</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-asg-title">숙제 제목</Label>
              <Input
                id="edit-asg-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                placeholder="예: 오늘의 영어 학습"
                maxLength={200}
              />
            </div>

            <div className="space-y-1.5">
              <Label>대상 유형</Label>
              <Select
                value={editForm.target_type}
                onValueChange={(v) => setEditForm({ ...editForm, target_type: v, class_id: '', student_id: '' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLASS">반 전체</SelectItem>
                  <SelectItem value="STUDENT">개별 학생</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {editForm.target_type === 'CLASS' ? (
              <div className="space-y-1.5">
                <Label>반</Label>
                <Select
                  value={editForm.class_id}
                  onValueChange={(v) => setEditForm({ ...editForm, class_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="반 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.class_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>학생</Label>
                <Select
                  value={editForm.student_id}
                  onValueChange={(v) => setEditForm({ ...editForm, student_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="학생 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.student_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-asg-date">학습일</Label>
                <Input
                  id="edit-asg-date"
                  type="datetime-local"
                  value={editForm.assignment_date}
                  onChange={(e) => setEditForm({ ...editForm, assignment_date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-asg-due">마감시간</Label>
                <Input
                  id="edit-asg-due"
                  type="datetime-local"
                  value={editForm.due_at}
                  onChange={(e) => setEditForm({ ...editForm, due_at: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="edit-asg-att" className="cursor-pointer">출석에 반영</Label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    학생이 이 숙제의 필수 학습을 모두 완료하면 자동 출석으로 인정됩니다.
                  </p>
                </div>
                <Switch
                  id="edit-asg-att"
                  checked={editForm.attendance_required}
                  onCheckedChange={(v) => setEditForm({ ...editForm, attendance_required: v })}
                />
              </div>
              {editForm.attendance_required && (
                <p className="text-xs text-amber-600">
                  출석 반영 시 마감시간이 필요합니다.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={editSubmitting}
            >
              취소
            </Button>
            <Button onClick={handleEditSubmit} disabled={editSubmitting}>
              {editSubmitting ? '수정 중...' : '수정하기'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Publish / Cancel Confirmation */}
      <Dialog
        open={!!actionTarget}
        onOpenChange={(v) => { if (!actionLoading && !v) { setActionTarget(null); setActionType(null); } }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'publish' ? '숙제를 게시할까요?' : '숙제를 취소할까요?'}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 whitespace-pre-line">
            {actionType === 'publish'
              ? '게시 후에는 숙제 내용과\n필수 학습 항목을 수정할 수 없습니다.\n\n학생의 오늘의 학습에 반영되고,\n출석 기준으로 사용됩니다.'
              : actionTarget?.status === 'PUBLISHED'
                ? '게시된 숙제를 취소할까요?\n\n이미 학습일이 시작된 숙제는\n취소할 수 없습니다.'
                : '이 숙제를 취소할까요?\n\n취소된 숙제는 학생에게 배정되지 않습니다.'}
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => { setActionTarget(null); setActionType(null); }}
              disabled={actionLoading}
            >
              취소
            </Button>
            <Button
              variant={actionType === 'publish' ? 'default' : 'destructive'}
              onClick={runAction}
              disabled={actionLoading}
            >
              {actionLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {actionType === 'publish' ? '게시 중...' : '취소 중...'}
                </>
              ) : actionType === 'publish' ? '게시하기' : '취소하기'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}