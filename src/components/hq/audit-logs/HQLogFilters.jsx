import React from 'react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Filter, Search } from 'lucide-react';
import {
  AUDIT_ACTION_OPTIONS,
  AUDIT_TARGET_OPTIONS,
} from '@/lib/hqLogs';

const DATE_FILTERS = [
  { value: 'ALL', label: '전체 기간' },
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
];

export default function HQLogFilters({
  academies,
  dateFilter,
  actionFilter,
  academyFilter,
  targetTypeFilter,
  search,
  onChange,
}) {
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Filter className="w-4 h-4 text-slate-400" />
      <Select value={dateFilter} onValueChange={(v) => onChange({ dateFilter: v })}>
        <SelectTrigger className="w-[140px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DATE_FILTERS.map((f) => (
            <SelectItem key={f.value} value={f.value}>
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={actionFilter} onValueChange={(v) => onChange({ actionFilter: v })}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="전체 작업" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">전체 작업</SelectItem>
          {AUDIT_ACTION_OPTIONS.map((a) => (
            <SelectItem key={a.value} value={a.value}>
              {a.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={academyFilter} onValueChange={(v) => onChange({ academyFilter: v })}>
        <SelectTrigger className="w-[180px]">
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

      <Select value={targetTypeFilter} onValueChange={(v) => onChange({ targetTypeFilter: v })}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="전체 대상" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">전체 대상</SelectItem>
          {AUDIT_TARGET_OPTIONS.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="relative flex-1 min-w-[200px] max-w-xs">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="관리자, 대상, 학원명 검색"
          value={search}
          onChange={(e) => onChange({ search: e.target.value })}
          className="pl-8"
        />
      </div>
    </div>
  );
}