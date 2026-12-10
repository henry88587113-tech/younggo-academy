import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Search, Building2, Eye, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge, ContractBadge } from '@/components/hq/AcademyBadges';
import AcademySiteButton from '@/components/hq/AcademySiteButton';
import { useAcademySiteConfigMap } from '@/lib/academySiteStatus';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';

const STATUS_OPTIONS = ['ALL', 'ACTIVE', 'SUSPENDED', 'TEST', 'TERMINATED'];
const CONTRACT_OPTIONS = ['ALL', 'TRIAL', 'ACTIVE', 'OVERDUE', 'TERMINATED'];

export default function AcademyList() {
  const { selectedAcademy, selectAcademy } = useSelectedAcademy();
  const { map: siteConfigMap } = useAcademySiteConfigMap();
  const [academies, setAcademies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [contractFilter, setContractFilter] = useState('ALL');

  useEffect(() => {
    base44.entities.Academy.list('-created_date', 500)
      .then((data) => setAcademies(data || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return academies.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (contractFilter !== 'ALL' && a.contract_status !== contractFilter) return false;
      if (q) {
        const name = (a.academy_name || '').toLowerCase();
        const code = (a.academy_code || '').toLowerCase();
        if (!name.includes(q) && !code.includes(q)) return false;
      }
      return true;
    });
  }, [academies, search, statusFilter, contractFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">학원관리</h1>
          <p className="text-sm text-slate-500 mt-0.5">전체 학원 목록 조회 및 관리</p>
        </div>
        <Button asChild>
          <Link to="/hq/academies/new">
            <Plus className="w-4 h-4 mr-1.5" />
            학원 생성
          </Link>
        </Button>
      </div>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="학원명 또는 학원코드 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="상태" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === 'ALL' ? '전체 상태' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={contractFilter} onValueChange={setContractFilter}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="계약 상태" />
              </SelectTrigger>
              <SelectContent>
                {CONTRACT_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === 'ALL' ? '전체 계약' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-medium">학원코드</th>
                  <th className="px-5 py-3 font-medium">학원명</th>
                  <th className="px-5 py-3 font-medium">운영 상태</th>
                  <th className="px-5 py-3 font-medium">계약 상태</th>
                  <th className="px-5 py-3 font-medium">생성일</th>
                  <th className="px-5 py-3 font-medium">홈페이지</th>
                  <th className="px-5 py-3 font-medium text-right">관리</th>
                  <th className="px-5 py-3 font-medium text-right">선택</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                      불러오는 중...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                      <Building2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      조회된 학원이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filtered.map((a) => {
                    const isSelected = selectedAcademy?.id === a.id;
                    return (
                    <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3 font-mono text-slate-600">{a.academy_code}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                            style={{ backgroundColor: a.primary_color || '#2563EB' }}
                          >
                            <span className="text-white text-[10px] font-semibold">
                              {(a.academy_name || '?').charAt(0)}
                            </span>
                          </div>
                          <span className="font-medium text-slate-900 whitespace-nowrap">{a.academy_name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3"><StatusBadge value={a.status} /></td>
                      <td className="px-5 py-3"><ContractBadge value={a.contract_status} /></td>
                      <td className="px-5 py-3 text-slate-500">
                        {a.created_date
                          ? new Date(a.created_date).toLocaleDateString('ko-KR')
                          : '-'}
                      </td>
                      <td className="px-5 py-3">
                        <AcademySiteButton
                          code={a.academy_code}
                          published={siteConfigMap[a.id]?.published ?? null}
                          label="홈페이지"
                          variant="ghost"
                        />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`/hq/academies/${a.id}`}>
                            <Eye className="w-4 h-4 mr-1" />
                            상세
                          </Link>
                        </Button>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <Check className="w-3.5 h-3.5" />
                            선택됨
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => selectAcademy({
                              id: a.id,
                              academy_code: a.academy_code,
                              academy_name: a.academy_name,
                              primary_color: a.primary_color,
                            })}
                          >
                            선택
                          </Button>
                        )}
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

      {!loading && (
        <p className="text-xs text-slate-400">총 {filtered.length}개 학원</p>
      )}
    </div>
  );
}