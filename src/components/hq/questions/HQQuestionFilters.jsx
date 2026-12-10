import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';

export default function HQQuestionFilters({ filters, setFilters, academies, games }) {
  const set = (k, v) => setFilters((p) => ({ ...p, [k]: v }));
  return (
    <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-7">
      <div>
        <Label className="text-xs">owner_type</Label>
        <Select value={filters.owner_type || 'ALL'} onValueChange={(v) => set('owner_type', v === 'ALL' ? '' : v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            <SelectItem value="GLOBAL">GLOBAL (본사 공통)</SelectItem>
            <SelectItem value="ACADEMY">ACADEMY (학원)</SelectItem>
            <SelectItem value="TEST">TEST</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">학원</Label>
        <Select value={filters.academy_id || 'ALL'} onValueChange={(v) => set('academy_id', v === 'ALL' ? '' : v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            {academies.map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.academy_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">게임</Label>
        <Select value={filters.game_code || 'ALL'} onValueChange={(v) => set('game_code', v === 'ALL' ? '' : v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            {games.map((g) => (
              <SelectItem key={g.game_code} value={g.game_code}>{g.game_code}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">상태</Label>
        <Select value={filters.status || 'ALL'} onValueChange={(v) => set('status', v === 'ALL' ? '' : v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            <SelectItem value="ACTIVE">ACTIVE</SelectItem>
            <SelectItem value="INACTIVE">INACTIVE</SelectItem>
            <SelectItem value="ARCHIVED">ARCHIVED</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">레벨·교재</Label>
        <Select value={filters.level_tag || 'ALL'} onValueChange={(v) => set('level_tag', v === 'ALL' ? '' : v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체</SelectItem>
            {LEVEL_TAGS.map((tag) => (
              <SelectItem key={tag} value={tag}>{LEVEL_META[tag]?.label || tag}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">문제 타입</Label>
        <Input
          value={filters.question_type || ''}
          onChange={(e) => set('question_type', e.target.value)}
          placeholder="예: MULTIPLE_CHOICE"
        />
      </div>
      <div>
        <Label className="text-xs">검색</Label>
        <div className="relative">
          <Search className="absolute left-2 top-2.5 w-4 h-4 text-slate-400" />
          <Input
            value={filters.search || ''}
            onChange={(e) => set('search', e.target.value)}
            placeholder="문제/정답"
            className="pl-8"
          />
        </div>
      </div>
    </div>
  );
}