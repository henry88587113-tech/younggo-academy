import React, { useState, useEffect, useCallback } from 'react';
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
import { useToast } from '@/components/ui/use-toast';
import { Plus, Search } from 'lucide-react';
import * as people from '@/lib/academyPeople';
import ClassFormDialog from '@/components/academy/people/ClassFormDialog';
import { ClassStatusBadge } from '@/components/academy/people/PeopleBadges';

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

  const studentCount = (classId) => students.filter((s) => s.class_id === classId).length;

  const filtered = classes.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${c.class_name} ${c.class_code || ''} ${teacherMap[c.teacher_id]?.teacher_name || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleSubmit = async (form) => {
    const res = editing
      ? await people.class_update({ id: editing.id, ...form })
      : await people.class_create(form);
    if (res.success) {
      toast({ title: editing ? '반 수정 완료' : '반 생성 완료' });
      setDialogOpen(false);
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">반관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 반 목록 조회 및 관리</p>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="w-4 h-4" />
          반 생성
        </Button>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
              <Input
                className="pl-8"
                placeholder="반명 / 코드 / 강사 검색"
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
                  <th className="py-2 px-2 font-medium">담당 강사</th>
                  <th className="py-2 px-2 font-medium">학생 수</th>
                  <th className="py-2 px-2 font-medium">상태</th>
                  <th className="py-2 px-2 font-medium">생성일</th>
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
                      <td className="py-2 px-2 text-slate-600">
                        {c.teacher_id ? teacherMap[c.teacher_id]?.teacher_name || '미상' : '미배정'}
                      </td>
                      <td className="py-2 px-2 text-slate-600">{studentCount(c.id)}</td>
                      <td className="py-2 px-2">
                        <ClassStatusBadge value={c.status} />
                      </td>
                      <td className="py-2 px-2 text-xs text-slate-400">
                        {c.created_date ? new Date(c.created_date).toLocaleDateString() : '-'}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setEditing(c); setDialogOpen(true); }}
                          >
                            수정
                          </Button>
                          <Select value={c.status} onValueChange={(v) => handleStatus(c, v)}>
                            <SelectTrigger className="h-7 w-[110px] text-xs">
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

      <ClassFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        teachers={teachers}
        onSubmit={handleSubmit}
      />
    </div>
  );
}