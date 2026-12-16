import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle2, XCircle, RotateCcw, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { question_list } from '@/lib/academyQuestions';
import { pickWordMeaningQuestions } from '@/lib/gameQuestionFilter';

const GAME_CODE = 'GAME-006';
const GAME_NAME = '단어 뜻 객관식';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function GamePlay006() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await question_list({ game_code: GAME_CODE, status: 'ACTIVE' });
      if (res.success && res.data.questions.length > 0) {
        // '단어 뜻 객관식' 게임이므로 독해 지문 문항은 빼고 단어 뜻 문항만 낸다(뮤즈 검수 FAIL).
        setQuestions(shuffle(pickWordMeaningQuestions(res.data.questions)));
      }
      setLoading(false);
    })();
  }, []);

  const current = questions[idx];

  const options = useMemo(() => {
    if (!current) return [];
    const opts = [
      { key: 'option_1', text: current.option_1 },
      { key: 'option_2', text: current.option_2 },
      { key: 'option_3', text: current.option_3 },
      { key: 'option_4', text: current.option_4 },
    ].filter((o) => o.text);
    return shuffle(opts);
  }, [current]);

  const handleSelect = (opt) => {
    if (selected) return;
    setSelected(opt);
    if (opt.text === current.answer) setScore((s) => s + 1);
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
    }
  };

  const restart = () => {
    setQuestions(shuffle(questions));
    setIdx(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="text-center py-20 space-y-3">
        <p className="text-slate-500">활성화된 문제가 없습니다.</p>
        <Button variant="outline" onClick={() => navigate('/academy/games')}>
          게임 관리로
        </Button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <Trophy className="w-14 h-14 mx-auto text-amber-400" />
        <h2 className="text-2xl font-bold">게임 종료!</h2>
        <p className="text-lg text-slate-600">
          맞힌 문제 <span className="font-bold text-indigo-600">{score}</span> / {questions.length}
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Button variant="outline" onClick={() => navigate('/academy/games')}>
            게임 관리
          </Button>
          <Button onClick={restart}>
            <RotateCcw className="w-4 h-4" /> 다시 하기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{GAME_NAME}</h1>
          <p className="text-xs text-slate-400 font-mono">{GAME_CODE}</p>
        </div>
        <div className="text-sm text-slate-500">
          문제 {idx + 1} / {questions.length} · 점수 {score}
        </div>
      </div>

      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-3xl font-bold text-slate-900">{current.question_text}</p>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((opt) => {
          const isCorrect = selected && opt.text === current.answer;
          const isWrong = selected && opt.key === selected.key && opt.text !== current.answer;
          return (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt)}
              disabled={!!selected}
              className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all
                ${!selected ? 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50' : ''}
                ${isCorrect ? 'border-green-500 bg-green-50' : ''}
                ${isWrong ? 'border-red-500 bg-red-50' : ''}
                ${selected && !isCorrect && !isWrong ? 'border-slate-200 opacity-50' : ''}`}
            >
              <span className="text-lg font-medium">{opt.text}</span>
              {isCorrect && <CheckCircle2 className="w-5 h-5 text-green-600" />}
              {isWrong && <XCircle className="w-5 h-5 text-red-600" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="space-y-3">
          {current.explanation && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-500 mb-1">해설</p>
              <p className="text-sm text-slate-700">{current.explanation}</p>
            </div>
          )}
          <div className="flex justify-end">
            <Button onClick={handleNext}>
              {idx + 1 >= questions.length ? '결과 보기' : '다음 문제'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}