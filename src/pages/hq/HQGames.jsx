import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Loader2, Gamepad2, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { hq_listGameConfigs, hq_updateAcademyGameConfig } from '@/lib/hqGames';
import HQGameConfigFilters from '@/components/hq/games/HQGameConfigFilters';
import HQGameConfigTable from '@/components/hq/games/HQGameConfigTable';

export default function HQGames() {
  const { toast } = useToast();
  const { selectedAcademy: selectedCtxAcademy } = useSelectedAcademy();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [academies, setAcademies] = useState([]);
  const [games, setGames] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [toggling, setToggling] = useState(null);

  // 필터
  const [selectedAcademy, setSelectedAcademy] = useState(selectedCtxAcademy?.id || 'ALL');
  const [selectedGame, setSelectedGame] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_listGameConfigs();
    if (res.success) {
      setAcademies(res.data.academies || []);
      setGames(res.data.games || []);
      setConfigs(res.data.configs || []);
    } else {
      setError(res.error_message || '데이터를 불러올 수 없습니다.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // config map: "academy_id:game_code" → { enabled }
  const configMap = useMemo(() => {
    const map = {};
    configs.forEach((c) => {
      map[`${c.academy_id}:${c.game_code}`] = c;
    });
    return map;
  }, [configs]);

  // 필터링된 학원 목록
  const filteredAcademies = useMemo(() => {
    let result = academies;
    if (selectedAcademy !== 'ALL') {
      result = result.filter((a) => a.academy_id === selectedAcademy);
    }
    return result;
  }, [academies, selectedAcademy]);

  // 필터링된 게임 목록
  const filteredGames = useMemo(() => {
    let result = games;
    if (selectedGame !== 'ALL') {
      result = result.filter((g) => g.game_code === selectedGame);
    }
    return result;
  }, [games, selectedGame]);

  // 활성상태 필터가 적용된 학원 목록
  // (특정 게임의 활성/비활성 학원만 표시하거나, 전체 게임 기준)
  const visibleAcademies = useMemo(() => {
    if (selectedStatus === 'ALL') return filteredAcademies;

    return filteredAcademies.filter((academy) => {
      // 선택된 게임이 있으면 그 게임 기준, 없으면 모든 게임 중 하나라도 해당 상태면 표시
      const checkGames = selectedGame !== 'ALL' ? filteredGames : games;
      return checkGames.some((g) => {
        const key = `${academy.academy_id}:${g.game_code}`;
        const config = configMap[key];
        const enabled = config ? config.enabled : g.priority === 'P1';
        if (selectedStatus === 'ENABLED') return enabled;
        if (selectedStatus === 'DISABLED') return !enabled;
        return true;
      });
    });
  }, [filteredAcademies, filteredGames, games, selectedStatus, selectedGame, configMap]);

  const handleToggle = async (academy, game, enabled) => {
    const key = `${academy.academy_id}:${game.game_code}`;
    setToggling(key);
    const res = await hq_updateAcademyGameConfig({
      academy_id: academy.academy_id,
      game_code: game.game_code,
      enabled,
    });
    if (res.success) {
      // configMap 업데이트
      setConfigs((prev) => {
        const exists = prev.find(
          (c) => c.academy_id === academy.academy_id && c.game_code === game.game_code
        );
        if (exists) {
          return prev.map((c) =>
            c.academy_id === academy.academy_id && c.game_code === game.game_code
              ? { ...c, enabled }
              : c
          );
        }
        return [...prev, { academy_id: academy.academy_id, game_code: game.game_code, enabled }];
      });
      toast({
        title: enabled ? '게임 활성화' : '게임 비활성화',
        description: `${academy.academy_name} · ${game.game_name}`,
      });
    } else {
      toast({ title: '변경 실패', description: res.error_message, variant: 'destructive' });
    }
    setToggling(null);
  };

  const handleFilterChange = (changes) => {
    if (changes.selectedAcademy !== undefined) setSelectedAcademy(changes.selectedAcademy);
    if (changes.selectedGame !== undefined) setSelectedGame(changes.selectedGame);
    if (changes.selectedStatus !== undefined) setSelectedStatus(changes.selectedStatus);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
        <p className="text-sm font-medium text-slate-600">{error}</p>
      </div>
    );
  }

  const hasFilterResult = visibleAcademies.length > 0 && filteredGames.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">게임관리</h1>
        <p className="text-sm text-slate-500 mt-1">
          전체 학원의 게임 활성화 상태를 중앙에서 관리합니다.
        </p>
      </div>

      <HQGameConfigFilters
        academies={academies}
        games={games}
        selectedAcademy={selectedAcademy}
        selectedGame={selectedGame}
        selectedStatus={selectedStatus}
        onChange={handleFilterChange}
      />

      {games.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Gamepad2 className="w-10 h-10 text-slate-300 mb-3" />
          <p className="text-sm font-medium text-slate-500">게임 설정이 없습니다.</p>
        </div>
      ) : !hasFilterResult ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Gamepad2 className="w-10 h-10 text-slate-300 mb-3" />
          <p className="text-sm font-medium text-slate-500">
            조건에 맞는 게임 설정이 없습니다.
          </p>
        </div>
      ) : (
        <HQGameConfigTable
          academies={visibleAcademies}
          games={filteredGames}
          configMap={configMap}
          toggling={toggling}
          onToggle={handleToggle}
        />
      )}
    </div>
  );
}