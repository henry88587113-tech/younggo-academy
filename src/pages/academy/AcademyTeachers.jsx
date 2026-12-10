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
import { Plus, Search, Upload } from 'lucide-react';
import * as people from '@/lib/academyPeople';
import TeacherFormDialog from '@/components/academy/people/TeacherFormDialog';
import TeacherBulkImportDialog from '@/components/academy/people/TeacherBulkImportDialog';
import LinkAccountDialog from '@/components/academy/people/LinkAccountDialog';
import { TeacherStatusBadge, AccountLinkBadge } from '@/components/academy/people/PeopleBadges';
import { Link2 } from 'lucide-react';

const TEACHER_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

export default function AcademyTeachers() {
  const { toast } = useToast();
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkingTeacher, setLinkingTeacher] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [tRes, cRes] = await Promise.all([people.teacher_list(), people.class_list()]);
    if (tRes.success) setTeachers(tRes.data.teachers);
    if (cRes.success) setClasses(cRes.data.classes);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assignedClassNames = (teacherId) =>
    classes.filter((c) => c.teacher_id === teacherId).map((c) => c.class_name);

  const filtered = teachers.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${t.teacher_name} ${t.teacher_code || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleSubmit = async (form) => {
    const res = editing
      ? await people.teacher_update({ id: editing.id, ...form })
      : await people.teacher_create(form);
    if (res.success) {
      toast({ title: editing ? '강사 수정 완료' : '강사 생성 완료' });
      setDialogOpen(false);
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || '실패' });
    }
  };

  const handleStatus = async (t, status) => {
    const res = await people.teacher_changeStatus({ id: t.id, status });
    if (res.success) {
      toast({ title: '상태 변경 완료' });
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  const handleLinkOpen = (t) => {
    setLinkingTeacher(t);
    setLinkDialogOpen(true);
  };

  const handleLink = async ({ profile_id, user_email }) => {
    return people.teacher_linkAccount({ teacher_id: profile_id, user_email });
  };

  const handleLinked = () => {
    toast({ title: '계정 연결 완료' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">강사관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 강사 목록 조회 및 관리</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="w-4 h-4" />
            강사 대량등록
          </Button>
          <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="w-4 h-4" />
            강사 생성
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
              <Input
                className="pl-8"
                placeholder="이름 / 코드 검색"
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
                {TEACHER_STATUSES.map((s) => (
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
                  <th className="py-2 px-2 font-medium">강사코드</th>
                  <th className="py-2 px-2 font-medium">이름</th>
                  <th className="py-2 px-2 font-medium">상태</th>
                  <th className="py-2 px-2 font-medium">계정</th>
                  <th className="py-2 px-2 font-medium">담당 반</th>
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
                      강사가 없습니다.
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => {
                    const assigned = assignedClassNames(t.id);
                    return (
                      <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="py-2 px-2 font-mono text-xs text-slate-500">
                          {t.teacher_code || '-'}
                        </td>
                        <td className="py-2 px-2 font-medium text-slate-900">{t.teacher_name}</td>
                        <td className="py-2 px-2">
                          <TeacherStatusBadge value={t.status} />
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1.5">
                            <AccountLinkBadge linked={!!t.user_id} email={t.linked_email} />
                            {!t.user_id && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                onClick={() => handleLinkOpen(t)}
                              >
                                <Link2 className="w-3 h-3" />
                                연결
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {assigned.length > 0 ? assigned.join(', ') : '미배정'}
                        </td>
                        <td className="py-2 px-2 text-xs text-slate-400">
                          {t.created_date ? new Date(t.created_date).toLocaleDateString() : '-'}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => { setEditing(t); setDialogOpen(true); }}
                            >
                              수정
                            </Button>
                            <Select value={t.status} onValueChange={(v) => handleStatus(t, v)}>
                              <SelectTrigger className="h-7 w-[110px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TEACHER_STATUSES.map((st) => (
                                  <SelectItem key={st} value={st}>
                                    {st}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <TeacherFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        onSubmit={handleSubmit}
      />

      <LinkAccountDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        profile={linkingTeacher ? {
          id: linkingTeacher.id,
          teacher_name: linkingTeacher.teacher_name,
          user_id: linkingTeacher.user_id,
          linked_email: linkingTeacher.linked_email,
        } : null}
        role="TEACHER"
        onLink={handleLink}
        onLinked={handleLinked}
      />

      <TeacherBulkImportDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        onImported={load}
      />
    </div>
  );
}