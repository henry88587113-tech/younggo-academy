import { useState, useEffect } from 'react';
import { student_listGames } from '@/lib/studentLearning';
import { gameCatalog_list } from '@/lib/academyLearning';

/**
 * useGameNames
 * GameCatalog에서 game_code → game_name 매핑을 로드하는 공용 훅.
 * Academy Admin은 gameCatalog_list, Student는 student_listAvailableGames를 사용.
 * 기존 검증된 wrapper(student_listGames, gameCatalog_list)를 재사용한다.
 * 조회 실패 시 game_code를 그대로 반환한다 (fallback).
 */
export function useGameNames() {
  const [nameMap, setNameMap] = useState({});

  useEffect(() => {
    (async () => {
      let games = [];
      // Academy Admin API
      const catRes = await gameCatalog_list();
      if (catRes?.success) {
        games = catRes?.data?.games || [];
      }
      // Student API fallback
      if (!games.length) {
        const stuRes = await student_listGames();
        if (stuRes?.success) {
          games = stuRes?.data?.games || [];
        }
      }
      const map = {};
      for (const g of games) {
        if (g.game_code) map[g.game_code] = g.game_name;
      }
      setNameMap(map);
    })();
  }, []);

  const getGameName = (gameCode) => nameMap[gameCode] || gameCode || '';
  return { getGameName, nameMap };
}