import React, { useState, useEffect, useCallback } from 'react';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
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
import { Plus, Search, History, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as people from '@/lib/academyPeople';
import StudentFormDialog from '@/components/academy/people/StudentFormDialog';
import StudentBulkImportDialog from '@/components/academy/people/StudentBulkImportDialog';
import LinkAccountDialog from '@/components/academy/people/LinkAccountDialog';
import { StudentStatusBadge, AccountLinkBadge } from '@/components/academy/people/PeopleBadges';
import { Link2 } from 'lucide-react';

const STUDENT_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED'];

export default function AcademyStudents() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkingStudent, setLinkingStudent] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [sRes, cRes] = await Promise.all([people.student_list(), people.class_list()]);
    if (sRes.success) setStudents(sRes.data.students);
    if (cRes.success) setClasses(cRes.data.classes);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const classMap = {};
  classes.forEach((c) => {
    classMap[c.id] = c;
  });

  const filtered = students.filter((s) => {
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (classFilter !== 'ALL' && s.class_id !== classFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${s.student_name} ${s.student_number} ${s.nickname || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const handleEdit = (s) => {
    setEditing(s);
    setDialogOpen(true);
  };

  const handleSubmit = async (form) => {
    const res = editing
      ? await people.student_update({ id: editing.id, ...form })
      : await people.student_create(form);
    if (res.success) {
      toast({ title: editing ? '학생 수정 완료' : '학생 생성 완료' });
      setDialogOpen(false);
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message || '실패' });
    }
  };

  const handleStatus = async (s, status) => {
    const res = await people.student_changeStatus({ id: s.id, status });
    if (res.success) {
      toast({ title: '상태 변경 완료' });
      load();
    } else {
      toast({ variant: 'destructive', title: res.error_message });
    }
  };

  const handleLinkOpen = (s) => {
    setLinkingStudent(s);
    setLinkDialogOpen(true);
  };

  const handleLink = async ({ profile_id, user_email }) => {
    return people.student_linkAccount({ student_id: profile_id, user_email });
  };

  const handleLinked = () => {
    toast({ title: '계정 연결 완료' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">학생관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 학생 목록 조회 및 관리</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="w-4 h-4" />
            학생 대량등록
          </Button>
          <Button onClick={handleCreate}>
            <Plus className="w-4 h-4" />
            학생 생성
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
                placeholder="이름 / 번호 / 닉네임 검색"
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
                {STUDENT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">전체 반</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.class_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                  <th className="py-2 px-2 font-medium">학생번호</th>
                  <th className="py-2 px-2 font-medium">이름</th>
                  <th className="py-2 px-2 font-medium">닉네임</th>
                  <th className="py-2 px-2 font-medium">반</th>
                  <th className="py-2 px-2 font-medium">레벨</th>
                  <th className="py-2 px-2 font-medium">상태</th>
                  <th className="py-2 px-2 font-medium">계정</th>
                  <th className="py-2 px-2 font-medium">가입일</th>
                  <th className="py-2 px-2 font-medium">학습이력</th>
                  <th className="py-2 px-2 font-medium">관리</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    불러오는 중...
                  </td>
                </tr>
                ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    학생이 없습니다.
                  </td>
                </tr>
                ) : (
                  filtered.map((s) => (
                    <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50">
                      <td className="py-2 px-2 font-mono text-xs text-slate-500">
                        {s.student_number || '-'}
                      </td>
                      <td className="py-2 px-2 font-medium text-slate-900">{s.student_name}</td>
                      <td className="py-2 px-2 text-slate-500">{s.nickname || '-'}</td>
                      <td className="py-2 px-2 text-slate-600">
                        {s.class_id ? classMap[s.class_id]?.class_name || '미상' : '미배정'}
                      </td>
                      <td className="py-2 px-2 text-slate-600">{s.level || '-'}</td>
                      <td className="py-2 px-2">
                        <StudentStatusBadge value={s.status} />
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1.5">
                          <AccountLinkBadge linked={!!s.user_id} email={s.linked_email} />
                          {!s.user_id && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleLinkOpen(s)}
                            >
                              <Link2 className="w-3 h-3" />
                              연결
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-xs text-slate-400">
                        {s.joined_at ? new Date(s.joined_at).toLocaleDateString() : '-'}
                      </td>
                      <td className="py-2 px-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/academy/students/${s.id}/history`)}
                        >
                          <History className="w-3.5 h-3.5" />
                          이력
                        </Button>
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" onClick={() => handleEdit(s)}>
                            수정
                          </Button>
                          <Select value={s.status} onValueChange={(v) => handleStatus(s, v)}>
                            <SelectTrigger className="h-7 w-[110px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STUDENT_STATUSES.map((st) => (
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

      <StudentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        classes={classes}
        onSubmit={handleSubmit}
      />

      <LinkAccountDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        profile={linkingStudent ? {
          id: linkingStudent.id,
          student_name: linkingStudent.student_name,
          user_id: linkingStudent.user_id,
          linked_email: linkingStudent.linked_email,
        } : null}
        role="STUDENT"
        onLink={handleLink}
        onLinked={handleLinked}
      />

      <StudentBulkImportDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        onImported={load}
      />
    </div>
  );
}