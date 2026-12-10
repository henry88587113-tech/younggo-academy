import React from 'react';
import { Loader2, Gamepad2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

/**
 * 엔진 지원 게임 (StudentGamePlay router 기준)
 * GAME-001, GAME-004, GAME-006, GAME-009만 실제 학생 플레이 엔진 존재.
 */
const ENGINE_READY_GAMES = new Set(['GAME-001', 'GAME-004', 'GAME-006', 'GAME-009']);

const CATEGORY_LABELS = {
  VOCABULARY: '어휘',
  GRAMMAR: '문법',
  SENTENCE: '문장',
  LISTENING: '듣기',
  SPEAKING: '회화',
  VISUAL: '시각',
};

const PRIORITY_STYLES = {
  P1: 'bg-indigo-100 text-indigo-700',
  P2: 'bg-amber-100 text-amber-700',
  P3: 'bg-slate-100 text-slate-600',
};

/**
 * HQ Game Config Matrix Table.
 * 학원별로 그룹화하여 각 게임의 활성화 상태를 표시.
 * Switch 토글로 enabled 변경 (한 학원+한 게임 단위).
 */
export default function HQGameConfigTable({
  academies,
  games,
  configMap,
  toggling,
  onToggle,
}) {
  if (academies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Gamepad2 className="w-10 h-10 text-slate-300 mb-3" />
        <p className="text-sm font-medium text-slate-500">등록된 학원이 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-left font-semibold text-slate-600 min-w-[200px]">
              학원
            </th>
            {games.map((g) => (
              <th key={g.game_code} className="px-3 py-3 text-center font-semibold text-slate-600 min-w-[120px]">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-xs">{g.game_name}</span>
                  <span className="font-mono text-[10px] text-slate-400">{g.game_code}</span>
                  <div className="flex items-center gap-1">
                    <Badge className={`${PRIORITY_STYLES[g.priority] || PRIORITY_STYLES.P3} text-[10px] px-1.5 py-0`}>
                      {g.priority}
                    </Badge>
                    {ENGINE_READY_GAMES.has(g.game_code) ? (
                      <span className="text-[10px] text-emerald-600 font-medium">엔진준비</span>
                    ) : (
                      <span className="text-[10px] text-slate-400">엔진미연결</span>
                    )}
                  </div>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {academies.map((academy) => (
            <tr key={academy.academy_id} className="border-b border-slate-100 hover:bg-slate-50/50">
              <td className="sticky left-0 z-10 bg-white px-4 py-3">
                <div className="flex flex-col">
                  <span className="font-medium text-slate-800">{academy.academy_name}</span>
                  <span className="text-xs text-slate-400 font-mono">{academy.academy_code}</span>
                  {academy.academy_status === 'TEST' && (
                    <Badge className="bg-slate-100 text-slate-500 text-[10px] px-1.5 py-0 w-fit mt-1">TEST</Badge>
                  )}
                </div>
              </td>
              {games.map((g) => {
                const key = `${academy.academy_id}:${g.game_code}`;
                const config = configMap[key];
                // 기본 정책: config 없으면 P1 게임은 enabled, 나머지는 disabled
                const enabled = config ? config.enabled : g.priority === 'P1';
                const isToggling = toggling === key;
                return (
                  <td key={key} className="px-3 py-3 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Switch
                        checked={enabled}
                        disabled={isToggling}
                        onCheckedChange={(v) => onToggle(academy, g, v)}
                      />
                      {isToggling && <Loader2 className="w-3 h-3 animate-spin text-slate-400" />}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export { ENGINE_READY_GAMES, CATEGORY_LABELS, PRIORITY_STYLES };