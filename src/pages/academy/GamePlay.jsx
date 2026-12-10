import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { question_list } from '@/lib/academyQuestions';
import { LEVEL_GROUPS, LEVEL_META, levelGameCounts } from '@/data/questionBank';
import GameRunner from '@/components/game/GameRunner';
import { GAME_META } from '@/lib/gameMeta';

const LEVEL_LABEL = { 초급: '초등', 중급: '중등', 고급: '고등' };

/**
 * GamePlay (원장님 미리보기)
 * 학원 관리자 게임관리에서 8종 게임을 레벨별로 미리 플레이한다.
 * 원장님 계정에는 학습 세션을 만들지 않고, 문제의 정답으로 즉시 채점한다.
 */
export default function GamePlay() {
  const { gameCode } = useParams();
  const navigate = useNavigate();
  const [level, setLevel] = useState('');
  const [questions, setQuestions] = useState([]);
  const gameName = GAME_META[gameCode]?.game_name || gameCode;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  const load = useCallback(async () => {
    if (!level) return;
    setLoading(true);
    setError(null);
    const res = await question_list({ game_code: gameCode, status: 'ACTIVE', level_tag: level, page_size: 40 });
    if (!res?.success) {
      setError(res?.error_message || '문제를 불러오지 못했습니다.');
      setLoading(false);
      return;
    }
    // 원장님 미리보기는 정답이 필요하므로 서버가 돌려준 문제를 그대로 사용한다.
    const list = (res.data.questions || []).filter((q) => q.id);
    setQuestions(list.slice(0, 10));
    setLoading(false);
  }, [gameCode, level]);

  useEffect(() => {
    load();
  }, [load, nonce]);

  const onAnswer = useCallback(async (question, answer) => {
    const normalize = (v, type) => {
      const s = String(v || '').trim();
      if (type === 'WORD_TYPING' || type === 'SPELLING') return s.toLowerCase().replace(/[.,!?]+$/g, '');
      if (type === 'SENTENCE_ORDER' || type === 'SENTENCE_BUILD') {
        return s.replace(/[.,!?]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
      }
      if (type === 'GRAMMAR_FILL') return s.replace(/\s+/g, ' ').toLowerCase();
      return s.replace(/\s+/g, ' ');
    };
    const isCorrect = normalize(answer, question.question_type) === normalize(question.answer, question.question_type);
    return { is_correct: isCorrect, correct_answer: question.answer, explanation: question.explanation };
  }, []);

  if (!level) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('/academy/games')}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임관리
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">게임 미리보기</h1>
          <p className="text-sm text-slate-500 mt-1">
            <span className="font-mono text-xs">{gameCode}</span> · 레벨을 고르면 학생 화면과 같은 게임이 시작됩니다.
          </p>
        </div>
        <div className="space-y-5">
          {LEVEL_GROUPS.map((group) => (
            <div key={group.key} className="space-y-2.5">
              <p className="text-xs font-bold text-slate-500">{group.title}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {group.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLevel(tag)}
                    className="text-left rounded-2xl border-2 border-slate-200 bg-white p-5 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-slate-900">{tag}</span>
                      <span className="text-[10px] font-semibold text-indigo-600">
                        {levelGameCounts()[tag]?.[gameCode] || 0}문제
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{LEVEL_META[tag].desc}</p>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error || questions.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <AlertCircle className="w-12 h-12 mx-auto text-red-400" />
        <h2 className="text-xl font-bold text-slate-900">플레이할 문제가 없습니다</h2>
        <p className="text-sm text-slate-500">{error || `${level} 레벨 문제가 아직 없습니다.`}</p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/academy/games')}>게임관리로</Button>
          <Button onClick={() => setLevel('')}>레벨 다시 고르기</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/academy/games')}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임관리
        </button>
        <button type="button" onClick={() => setLevel('')} className="text-xs font-medium text-indigo-600">
          레벨 변경
        </button>
      </div>
      <GameRunner
        key={`${level}-${nonce}`}
        gameCode={gameCode}
        gameName={gameName}
        level={level}
        questions={questions}
        onAnswer={onAnswer}
        onExit={() => navigate('/academy/games')}
        exitLabel="게임관리"
        onRestart={() => setNonce((n) => n + 1)}
      />
    </div>
  );
}
