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
import { useToast } from '@/components/ui/use-toast';
import { Plus, Search, CalendarDays, List, Users, UserPlus, X } from 'lucide-react';
import * as people from '@/lib/academyPeople';
import ClassFormDialog from '@/components/academy/people/ClassFormDialog';
import ClassTimetableBoard from '@/components/academy/ClassTimetableBoard';
import { ClassStatusBadge } from '@/components/academy/people/PeopleBadges';
import { scheduleLabel } from '@/lib/academyTimetable';

const CLASS_STATUSES = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

export default function AcademyClasses() {
  const { toast } = useToast();
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [view, setView] = useState('timetable'); // timetable | list

  // 반 상세 — 학생 배정
  const [manageClass, setManageClass] = useState(null);
  const [assignPick, setAssignPick] = useState('none');
  const [assignBusy, setAssignBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [cRes, tRes, sRes] = await Promise.all([
      people.class_list(),
      people.teacher_list(),
      people.student_list(),
    ]);
    if (cRes.success) setClasses(cRes.data.classes);
    if (tRes.success) setTeachers(tRes.data.teachers);
    if (sRes.success) setStudents(sRes.data.students);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const teacherMap = {};
  teachers.forEach((t) => {
    teacherMap[t.id] = t;
  });

  const studentCount = (classId) => students.filter((s) => s.class_id === classId && s.status === 'ACTIVE').length;

  const filtered = classes.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${c.class_name} ${c.class_code || ''} ${teacherMap[c.teacher_id]?.teacher_name || ''} ${scheduleLabel(c)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleSubmit = async (form) => {
    const res = editing
      ? await people.class_update({ id: editing.id, ...form })
      : await people.class_create(form);
    if (res.success) {
      toast({
        title: editing ? '반 수정 완료' : '반 생성 완료',
        description: scheduleLabel(form) ? `시간표: ${scheduleLabel(form)}` : undefined,
      });
      setDialogOpen(false);
      setEditing(null);
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || '실패' });
    }
  };

  const handleStatus = async (c, status) => {
    const res = await people.class_changeStatus({ id: c.id, status });
    if (res.success) {
      toast({ title: '상태 변경 완료' });
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  const openEdit = (c) => {
    setEditing(c);
    setDialogOpen(true);
  };

  const openManage = (c) => {
    setManageClass(c);
    setAssignPick('none');
  };

  const currentManage = manageClass ? classes.find((c) => c.id === manageClass.id) || manageClass : null;
  const classStudents = useMemo(
    () => (currentManage ? students.filter((s) => s.class_id === currentManage.id) : []),
    [currentManage, students]
  );
  const assignable = useMemo(() => {
    if (!currentManage) return [];
    return students
      .filter((s) => s.status === 'ACTIVE' && s.class_id !== currentManage.id)
      .slice()
      .sort((a, b) => String(a.student_name || '').localeCompare(String(b.student_name || ''), 'ko'));
  }, [currentManage, students]);

  const assignStudent = async (studentId, classId) => {
    if (assignBusy || !studentId) return;
    setAssignBusy(true);
    const res = await people.student_assignClass({ id: studentId, class_id: classId });
    setAssignBusy(false);
    if (res.success) {
      toast({ title: classId ? '학생을 반에 배정했습니다.' : '학생을 반에서 뺐습니다.' });
      setAssignPick('none');
      await load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || '배정하지 못했습니다.' });
    }
  };

  const addPickedStudent = async () => {
    if (!currentManage || assignPick === 'none') return;
    await assignStudent(assignPick, currentManage.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">반관리 · 주간 시간표</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            반(요일·시간·강사)을 만들고, 한눈에 보는 주간 시간표로 학생을 배정합니다.
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }} data-testid="class-create-btn" className="shrink-0 self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          반 생성
        </Button>
      </div>

      {/* 보기 전환 */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm" data-testid="classes-view-tabs">
        <button
          type="button"
          onClick={() => setView('timetable')}
          data-testid="classes-tab-timetable"
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
            view === 'timetable' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          주간 시간표
        </button>
        <button
          type="button"
          onClick={() => setView('list')}
          data-testid="classes-tab-list"
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
            view === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <List className="w-4 h-4" />
          반 목록
        </button>
      </div>

      {view === 'timetable' ? (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4">
            {loading ? (
              <p className="py-10 text-center text-sm text-slate-400">불러오는 중…</p>
            ) : (
              <ClassTimetableBoard
                classes={classes}
                teachers={teachers}
                students={students}
                onEdit={openEdit}
                onManage={openManage}
              />
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
                <Input
                  className="pl-8"
                  placeholder="반명 / 코드 / 강사 / 요일 검색"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">전체 상태</SelectItem>
                  {CLASS_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                    <th className="py-2 px-2 font-medium">반코드</th>
                    <th className="py-2 px-2 font-medium">반명</th>
                    <th className="py-2 px-2 font-medium">수업 시간표</th>
                    <th className="py-2 px-2 font-medium">담당 강사</th>
                    <th className="py-2 px-2 font-medium">학생 수</th>
                    <th className="py-2 px-2 font-medium">상태</th>
                    <th className="py-2 px-2 font-medium">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        불러오는 중...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        반이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c) => (
                      <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="py-2 px-2 font-mono text-xs text-slate-500">
                          {c.class_code || '-'}
                        </td>
                        <td className="py-2 px-2 font-medium text-slate-900">{c.class_name}</td>
                        <td className="py-2 px-2 text-slate-600 text-[12.5px] whitespace-nowrap">
                          {scheduleLabel(c) || <span className="text-amber-600">시간 미설정</span>}
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {c.teacher_id ? teacherMap[c.teacher_id]?.teacher_name || '미상' : '미배정'}
                        </td>
                        <td className="py-2 px-2 text-slate-600">{studentCount(c.id)}</td>
                        <td className="py-2 px-2">
                          <ClassStatusBadge value={c.status} />
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openManage(c)}>
                              <Users className="w-3.5 h-3.5" />
                              학생
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                              수정
                            </Button>
                            <Select value={c.status} onValueChange={(v) => handleStatus(c, v)}>
                              <SelectTrigger className="h-7 w-[104px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {CLASS_STATUSES.map((st) => (
                                  <SelectItem key={st} value={st}>
                                    {st}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <ClassFormDialog
        open={dialogOpen}
        onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditing(null); }}
        initial={editing}
        teachers={teachers}
        onSubmit={handleSubmit}
      />

      {/* 반 상세 — 시간표 · 학생 배정 */}
      <Dialog open={!!currentManage} onOpenChange={(v) => { if (!v) setManageClass(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="truncate">{currentManage?.class_name}</span>
            </DialogTitle>
          </DialogHeader>
          {currentManage && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm space-y-1">
                <p className="text-slate-700">
                  <span className="text-slate-400 text-xs mr-1.5">수업</span>
                  <b>{scheduleLabel(currentManage) || '시간 미설정'}</b>
                  {currentManage.room ? ` · ${currentManage.room}` : ''}
                </p>
                <p className="text-slate-700">
                  <span className="text-slate-400 text-xs mr-1.5">강사</span>
                  <b>{currentManage.teacher_id ? teacherMap[currentManage.teacher_id]?.teacher_name || '미상' : '미배정'}</b>
                  <span className="text-slate-400 text-xs ml-3 mr-1.5">학생</span>
                  <b>{classStudents.length}명</b>
                </p>
              </div>
              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={() => { const c = currentManage; setManageClass(null); openEdit(c); }} data-testid="class-manage-edit">
                  반 정보 · 시간표 수정
                </Button>
              </div>

              {/* 학생 배정 */}
              <div className="space-y-2">
                <p className="text-[13px] font-bold text-slate-700">반 학생 ({classStudents.length}명)</p>
                {classStudents.length === 0 ? (
                  <p className="text-[12.5px] text-slate-400">아직 배정된 학생이 없어요.</p>
                ) : (
                  <ul className="space-y-1.5" data-testid="class-student-list">
                    {classStudents.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm">
                        <span className="min-w-0 truncate">
                          <b className="text-slate-900">{s.student_name}</b>
                          <span className="ml-1.5 text-[11px] text-slate-400 font-mono">{s.student_number || ''}</span>
                          {s.status !== 'ACTIVE' && <span className="ml-1.5 text-[11px] text-amber-600">{s.status}</span>}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-slate-400 hover:text-rose-600"
                          disabled={assignBusy}
                          onClick={() => assignStudent(s.id, null)}
                          data-testid={`class-unassign-${s.id}`}
                          aria-label="반에서 빼기"
                        >
                          <X className="w-3.5 h-3.5" />
                          빼기
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2">
                <p className="text-[13px] font-bold text-indigo-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  학생 배정하기
                </p>
                {assignable.length === 0 ? (
                  <p className="text-[12px] text-indigo-800/70">배정할 수 있는 다른 학생이 없어요. [학생관리]에서 먼저 학생을 만들어 주세요.</p>
                ) : (
                  <div className="flex gap-2">
                    <Select value={assignPick} onValueChange={setAssignPick}>
                      <SelectTrigger className="bg-white flex-1" data-testid="class-assign-select">
                        <SelectValue placeholder="학생을 골라 주세요" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">학생을 골라 주세요</SelectItem>
                        {assignable.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.student_name}{s.student_number ? ` (${s.student_number})` : ''}
                            {s.class_id ? ' · 다른 반' : ' · 반 미배정'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={addPickedStudent}
                      disabled={assignPick === 'none' || assignBusy}
                      data-testid="class-assign-btn"
                      className="shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                      배정
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setManageClass(null)}>닫기</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
