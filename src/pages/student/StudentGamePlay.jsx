import React from 'react';
import { useParams } from 'react-router-dom';
import StudentGamePlay006 from '@/components/student/StudentGamePlay006';
import StudentGamePlay001 from '@/components/student/StudentGamePlay001';
import StudentGamePlay004 from '@/components/student/StudentGamePlay004';
import StudentGamePlay009 from '@/components/student/StudentGamePlay009';

export default function StudentGamePlay() {
  const { gameCode } = useParams();

  if (gameCode === 'GAME-006') {
    return <StudentGamePlay006 />;
  }

  if (gameCode === 'GAME-001') {
    return <StudentGamePlay001 />;
  }

  if (gameCode === 'GAME-004') {
    return <StudentGamePlay004 />;
  }

  if (gameCode === 'GAME-009') {
    return <StudentGamePlay009 />;
  }

  return (
    <div className="text-center py-20 space-y-3">
      <p className="text-slate-500">이 게임은 아직 준비 중입니다.</p>
      <p className="text-xs text-slate-400 font-mono">{gameCode}</p>
    </div>
  );
}