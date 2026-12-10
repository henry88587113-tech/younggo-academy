import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gamepad2 } from 'lucide-react';
import { DEMO_GAMES } from '@/components/demo/DemoData';
import DemoGameCard from '@/components/demo/DemoGameCard';
import DemoGame01 from '@/components/demo/DemoGame01';
import DemoGame02 from '@/components/demo/DemoGame02';
import DemoResult from '@/components/demo/DemoResult';
import { Button } from '@/components/ui/button';

export default function DemoHome() {
  const [view, setView] = useState('list'); // list | play | result
  const [gameIndex, setGameIndex] = useState(null);
  const [result, setResult] = useState(null);

  const startGame = (game) => {
    const i = DEMO_GAMES.findIndex((g) => g.id === game.id);
    setGameIndex(i);
    setView('play');
  };

  const finishGame = (r) => {
    setResult(r);
    setView('result');
  };

  const playAgain = () => {
    setResult(null);
    setView('play');
  };

  const backToList = () => {
    setView('list');
    setGameIndex(null);
    setResult(null);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      <div className="mb-8">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-slate-500">
          <Link to="/">
            <ArrowLeft className="w-4 h-4 mr-1" />
            메인으로
          </Link>
        </Button>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">게임 체험</h1>
            <p className="text-sm text-slate-500">로그인 없이 샘플 영어게임을 플레이해보세요.</p>
          </div>
        </div>
      </div>

      {view === 'list' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {DEMO_GAMES.map((g) => (
            <DemoGameCard key={g.id} game={g} onStart={startGame} />
          ))}
        </div>
      )}

      {view === 'play' && gameIndex === 0 && <DemoGame01 onFinish={finishGame} />}
      {view === 'play' && gameIndex === 1 && <DemoGame02 onFinish={finishGame} />}

      {view === 'result' && result && (
        <DemoResult result={result} onPlayAgain={playAgain} onBackToList={backToList} />
      )}
    </div>
  );
}