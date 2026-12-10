import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Search, Users, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { hq_listStudents } from '@/lib/hqStudents';
import { StudentStatusBadge, AccountLinkBadge } from '@/components/academy/people/PeopleBadges';
import HQStudentDetailDialog from '@/components/hq/HQStudentDetailDialog';

const STUDENT_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED'];
const PAGE_SIZE = 50;

export default function HQStudents() {
  const { selectedAcademy } = useSelectedAcademy();

  const [students, setStudents] = useState([]);
  const [academies, setAcademies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [academyFilter, setAcademyFilter] = useState(selectedAcademy?.id || 'ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [linkFilter, setLinkFilter] = useState('ALL');

  // Pagination
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Detail dialog
  const [detailStudent, setDetailStudent] = useState(null);

  // Load academies for filter dropdown
  useEffect(() => {
    base44.entities.Academy.list('-created_date', 500)
      .then((data) => setAcademies(data || []))
      .catch(() => {});
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [academyFilter, statusFilter, linkFilter]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_listStudents({
      page,
      page_size: PAGE_SIZE,
      search,
      academy_id: academyFilter !== 'ALL' ? academyFilter : null,
      status: statusFilter !== 'ALL' ? statusFilter : null,
      link_status: linkFilter !== 'ALL' ? linkFilter : null,
    });
    if (res.success) {
      setStudents(res.data.students);
      setHasMore(res.data.has_more);
      setTotalFiltered(res.data.total_filtered);
    } else {
      setError(res.error_message || '학생 조회에 실패했습니다.');
      setStudents([]);
      setHasMore(false);
      setTotalFiltered(0);
    }
    setLoading(false);
  }, [page, search, academyFilter, statusFilter, linkFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">학생관리</h1>
        <p className="text-sm text-slate-500 mt-0.5">전체 학원의 학생을 조회합니다.</p>
      </div>

      {/* Filter bar */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="학생 이름 / 학원명 / 학원코드 검색"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={academyFilter} onValueChange={setAcademyFilter}>
              <SelectTrigger className="w-full lg:w-52">
                <SelectValue placeholder="전체 학원" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">전체 학원</SelectItem>
                {academies.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.academy_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-36">
                <SelectValue placeholder="전체 상태" />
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
            <Select value={linkFilter} onValueChange={setLinkFilter}>
              <SelectTrigger className="w-full lg:w-36">
                <SelectValue placeholder="계정 연결" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">전체 계정</SelectItem>
                <SelectItem value="LINKED">연결됨</SelectItem>
                <SelectItem value="UNLINKED">미연결</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Summary */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-1.5 text-slate-600">
          <Users className="w-4 h-4 text-slate-400" />
          <span>필터 결과 <span className="font-semibold text-slate-900">{totalFiltered}</span>명</span>
        </div>
        {loading && <span className="text-slate-400 text-xs">불러오는 중...</span>}
        {error && <span className="text-red-500 text-xs">{error}</span>}
      </div>

      {/* Table */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-medium">학생</th>
                  <th className="px-5 py-3 font-medium">학원</th>
                  <th className="px-5 py-3 font-medium">레벨</th>
                  <th className="px-5 py-3 font-medium">반</th>
                  <th className="px-5 py-3 font-medium">상태</th>
                  <th className="px-5 py-3 font-medium">계정</th>
                  <th className="px-5 py-3 font-medium">생성일</th>
                  <th className="px-5 py-3 font-medium text-right">보기</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-slate-200 border-t-slate-400 rounded-full animate-spin mx-auto mb-2" />
                      불러오는 중...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                      <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      조건에 맞는 학생이 없습니다.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.student_id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-900">{s.student_name || '-'}</span>
                          {s.student_number && (
                            <span className="text-xs text-slate-400 font-mono">{s.student_number}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col">
                          <span className="text-slate-700">{s.academy_name || '-'}</span>
                          {s.academy_code && (
                            <span className="text-xs text-slate-400 font-mono">{s.academy_code}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{s.level || '-'}</td>
                      <td className="px-5 py-3 text-slate-600">{s.class_name || '미배정'}</td>
                      <td className="px-5 py-3"><StudentStatusBadge value={s.status} /></td>
                      <td className="px-5 py-3">
                        <AccountLinkBadge linked={!!s.user_id} email={s.linked_email} />
                      </td>
                      <td className="px-5 py-3 text-slate-500">
                        {s.created_date
                          ? new Date(s.created_date).toLocaleDateString('ko-KR')
                          : '-'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDetailStudent(s)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {!loading && !error && students.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-400">
            {page}페이지 (페이지당 {PAGE_SIZE}명)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
              이전
            </Button>
            <span className="text-sm text-slate-600 px-2">{page}</span>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasMore}
              onClick={() => setPage((p) => p + 1)}
            >
              다음
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <HQStudentDetailDialog
        student={detailStudent}
        open={!!detailStudent}
        onOpenChange={(open) => !open && setDetailStudent(null)}
      />
    </div>
  );
}