import React from 'react';
import { FileSpreadsheet, Gamepad2, ArrowRight, Upload, Check, Trophy, Zap } from 'lucide-react';

const QUESTIONS = [
  { q: 'apple', a: '사과' },
  { q: 'book', a: '책' },
  { q: 'school', a: '학교' },
];

const OPTIONS = [
  { text: '사과', correct: true },
  { text: '바나나', correct: false },
  { text: '포도', correct: false },
  { text: '수박', correct: false },
];

function ProblemPanel() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-5 lg:p-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
          <FileSpreadsheet className="w-4 h-4 text-blue-600" />
        </div>
        <h3 className="font-bold text-slate-800 text-sm">학원 문제 데이터</h3>
        <span className="ml-auto text-[10px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">CSV</span>
      </div>
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-2 bg-slate-50 px-3 py-2">
          <span className="text-[10px] font-semibold text-slate-400">question</span>
          <span className="text-[10px] font-semibold text-slate-400">answer</span>
        </div>
        {QUESTIONS.map((row) => (
          <div key={row.q} className="grid grid-cols-2 px-3 py-2 border-t border-slate-100">
            <span className="text-sm text-slate-700 font-medium">{row.q}</span>
            <span className="text-sm text-slate-500">{row.a}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 mt-3 text-xs text-slate-400">
        <Upload className="w-3 h-3" />
        <span>CSV 파일로 일괄 등록 가능</span>
      </div>
    </div>
  );
}

function GameMockup() {
  return (
    <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-2xl border border-violet-200 shadow-lg p-5 lg:p-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
          <Gamepad2 className="w-4 h-4 text-white" />
        </div>
        <h3 className="font-bold text-slate-800 text-sm">단어 게임</h3>
        <span className="ml-auto text-[10px] font-medium text-violet-600 bg-violet-100 px-2 py-0.5 rounded-full">학습 중</span>
      </div>
      <div className="bg-white rounded-lg p-4 mb-3">
        <p className="text-xs text-slate-400 mb-1">문제</p>
        <p className="text-lg font-bold text-slate-800">Apple의 뜻은?</p>
      </div>
      <div className="space-y-2">
        {OPTIONS.map((opt, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 rounded-lg px-3 py-2.5 border ${opt.correct ? 'bg-green-50 border-green-300' : 'bg-white border-slate-200'}`}
          >
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${opt.correct ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
              {i + 1}
            </span>
            <span className={`text-sm font-medium ${opt.correct ? 'text-green-700' : 'text-slate-600'}`}>{opt.text}</span>
            {opt.correct && <Check className="w-4 h-4 text-green-500 ml-auto" />}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-violet-100">
        <div className="flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-xs font-semibold text-slate-600">Score 120</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-violet-500" />
          <span className="text-xs font-semibold text-slate-600">Combo x3</span>
        </div>
      </div>
    </div>
  );
}

function ArrowTransform() {
  return (
    <div className="flex flex-col items-center justify-center py-4 lg:py-0">
      <div className="lg:hidden flex flex-col items-center gap-1">
        <div className="w-px h-6 bg-gradient-to-b from-blue-300 to-violet-400" />
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-md">
          <ArrowRight className="w-5 h-5 text-white rotate-90" />
        </div>
        <div className="w-px h-6 bg-gradient-to-b from-violet-400 to-transparent" />
      </div>
      <div className="hidden lg:flex items-center gap-2">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg">
          <ArrowRight className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
}

export default function FeatureProblemToGame() {
  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl lg:text-3xl xl:text-4xl font-bold tracking-tight text-slate-900 mb-4">
            우리 학원에서 가르치는 문제를
            <br />
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">그대로 게임 학습에 활용</span>합니다
          </h2>
          <p className="text-sm lg:text-base text-slate-500 leading-relaxed">
            PLAYON은 정해진 문제만 사용하는 게임이 아닙니다.
            <br className="hidden sm:block" />
            학원에서 실제로 사용하는 문제를 등록하여 학생 게임 학습에 활용할 수 있습니다.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 lg:gap-6 items-center">
          <ProblemPanel />
          <ArrowTransform />
          <GameMockup />
        </div>
      </div>
    </section>
  );
}