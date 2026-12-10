import React from 'react';
import { Gamepad2, RefreshCw, Trophy, Zap, Check, X, RotateCw } from 'lucide-react';

const ROUNDS = [
  { word: 'apple → 사과', correct: true },
  { word: 'book → 책', correct: true },
  { word: 'school → 학교', correct: false },
];

const POINTS = [
  { icon: RefreshCw, title: '반복 문제 풀이', desc: '게임을 통해 같은 문제를 자연스럽게 반복' },
  { icon: Gamepad2, title: '게임형 참여 유도', desc: '학생이 재미있게 학습에 참여' },
  { icon: Trophy, title: '랭킹 / 점수로 동기 부여', desc: '점수와 랭킹으로 학습 의욕 자극' },
];

function GameLoop() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-5 lg:p-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
          <Gamepad2 className="w-4 h-4 text-white" />
        </div>
        <h3 className="font-bold text-slate-800 text-sm">게임 학습 루프</h3>
      </div>
      <div className="space-y-2">
        {ROUNDS.map((round, i) => (
          <div key={i} className="flex items-center gap-3 bg-slate-50 rounded-lg p-3">
            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
              <span className="text-xs font-bold text-slate-500">{i + 1}</span>
            </div>
            <span className="text-sm font-medium text-slate-700 flex-1">{round.word}</span>
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full ${round.correct ? 'bg-green-50' : 'bg-red-50'}`}>
              {round.correct ? <Check className="w-3.5 h-3.5 text-green-500" /> : <X className="w-3.5 h-3.5 text-red-500" />}
              <span className={`text-xs font-medium ${round.correct ? 'text-green-600' : 'text-red-600'}`}>{round.correct ? '정답' : '오답'}</span>
            </div>
          </div>
        ))}
        <div className="flex items-center gap-3 bg-violet-50 rounded-lg p-3 border border-violet-100">
          <RefreshCw className="w-4 h-4 text-violet-500" />
          <span className="text-sm font-medium text-violet-700 flex-1">다시 도전</span>
          <span className="text-xs text-violet-400">반복 학습</span>
        </div>
      </div>
      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-500" />
          <span className="text-sm font-bold text-slate-700">Score 320</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-violet-500" />
          <span className="text-sm font-bold text-slate-700">Combo x5</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <RotateCw className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-400">3회 반복</span>
        </div>
      </div>
    </div>
  );
}

export default function FeatureGameLearning() {
  return (
    <section className="bg-violet-50 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            반복 암기를
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">게임 플레이로</span> 바꿉니다
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            학생에게 같은 문제지를 반복해서 풀게 하는 대신,
            <br className="hidden sm:block" />
            게임을 플레이하며 자연스럽게 반복 학습하도록 유도합니다.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <GameLoop />
          <div>
            <h3 className="text-lg font-bold text-slate-900 mb-3">게임을 통한 자연스러운 반복 학습</h3>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">
              학생이 게임을 플레이하는 동안 자연스럽게 같은 문제를 반복하게 되며,
              점수와 랭킹으로 학습 동기를 유지합니다.
            </p>
            <div className="space-y-4">
              {POINTS.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.title} className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-violet-600" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm mb-0.5">{p.title}</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}