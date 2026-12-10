import React from 'react';
import { Filter } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * HQ Game Management 필터 바.
 * 학원 / 게임 / 활성상태 3개 필터.
 */
export default function HQGameConfigFilters({
  academies,
  games,
  selectedAcademy,
  selectedGame,
  selectedStatus,
  onChange,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1.5 text-sm text-slate-500">
        <Filter className="w-4 h-4" />
        <span>필터</span>
      </div>

      <Select
        value={selectedAcademy}
        onValueChange={(v) => onChange({ selectedAcademy: v })}
      >
        <SelectTrigger className="w-[200px]">
          <SelectValue placeholder="전체 학원" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">전체 학원</SelectItem>
          {academies.map((a) => (
            <SelectItem key={a.academy_id} value={a.academy_id}>
              {a.academy_name} ({a.academy_code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={selectedGame}
        onValueChange={(v) => onChange({ selectedGame: v })}
      >
        <SelectTrigger className="w-[200px]">
          <SelectValue placeholder="전체 게임" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">전체 게임</SelectItem>
          {games.map((g) => (
            <SelectItem key={g.game_code} value={g.game_code}>
              {g.game_name} ({g.game_code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={selectedStatus}
        onValueChange={(v) => onChange({ selectedStatus: v })}
      >
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="활성 상태" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">전체</SelectItem>
          <SelectItem value="ENABLED">활성</SelectItem>
          <SelectItem value="DISABLED">비활성</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}