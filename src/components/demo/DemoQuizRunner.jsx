import React, { useState } from 'react';
import { CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * DemoQuizRunner - DEMO 게임 공용 객관식 러너.
 * 운영 GAME ENGINE과 무관한 독립 쇼룸 컴포넌트.
 */
export default function DemoQuizRunner({ game, onFinish }) {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);

  const q = game.questions[idx];
  const isLast = idx === game.questions.length - 1;

  const handleSelect = (i) => {
    if (answered) return;
    setSelected(i);
    setAnswered(true);
    if (i === q.answer) setScore((s) => s + 1);
  };

  const handleNext = () => {
    if (isLast) {
      onFinish({ score, total: game.questions.length, correct: score });
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
      setAnswered(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-mono text-slate-400">{game.id}</span>
        <span className="text-sm text-slate-500">
          {idx + 1} / {game.questions.length}
        </span>
      </div>

      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-indigo-600 transition-all"
          style={{ width: `${((idx + (answered ? 1 : 0)) / game.questions.length) * 100}%` }}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7">
        <h2 className="text-xl font-semibold text-slate-900 mb-6">{q.question}</h2>

        <div className="space-y-3">
          {q.options.map((opt, i) => {
            const isCorrect = i === q.answer;
            const isSelected = i === selected;
            return (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                disabled={answered}
                className={cn(
                  'w-full text-left px-4 py-3.5 rounded-xl border-2 font-medium transition-all flex items-center justify-between',
                  !answered && 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-700',
                  answered && isCorrect && 'border-emerald-500 bg-emerald-50 text-emerald-700',
                  answered && isSelected && !isCorrect && 'border-red-500 bg-red-50 text-red-700',
                  answered && !isCorrect && !isSelected && 'border-slate-200 text-slate-400'
                )}
              >
                <span>{opt}</span>
                {answered && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                {answered && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-600" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mt-6 flex justify-end">
            <Button onClick={handleNext} className="bg-indigo-600 hover:bg-indigo-700">
              {isLast ? '결과 보기' : '다음 문제'}
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}