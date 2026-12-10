import React from 'react';
import { Gamepad2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DemoGameCard({ game, onStart }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      <div className={`h-28 bg-gradient-to-br ${game.accent} flex items-center justify-center`}>
        <Gamepad2 className="w-10 h-10 text-white/90" />
      </div>
      <div className="p-6 flex flex-col flex-1">
        <p className="text-xs font-mono text-slate-400 mb-1">{game.id}</p>
        <h3 className="text-lg font-semibold text-slate-900">{game.title}</h3>
        <p className="mt-1.5 text-sm text-slate-500 leading-relaxed flex-1">{game.description}</p>
        <p className="mt-3 text-xs text-slate-400">{game.questions.length}문제</p>
        <Button onClick={() => onStart(game)} className="mt-4 bg-indigo-600 hover:bg-indigo-700">
          시작하기
          <ArrowRight className="w-4 h-4 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}