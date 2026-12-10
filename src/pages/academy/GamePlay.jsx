import React from 'react';
import { useParams } from 'react-router-dom';
import GamePlay006 from '@/components/academy/games/GamePlay006';

export default function GamePlay() {
  const { gameCode } = useParams();

  if (gameCode === 'GAME-006') {
    return <GamePlay006 />;
  }

  return (
    <div className="text-center py-20 space-y-3">
      <p className="text-slate-500">이 게임은 아직 준비 중입니다.</p>
      <p className="text-xs text-slate-400 font-mono">{gameCode}</p>
      <p className="text-xs text-slate-400">
        V1에서는 GAME-006(단어 뜻 객관식) 참조 게임만 실행 가능합니다.
      </p>
    </div>
  );
}