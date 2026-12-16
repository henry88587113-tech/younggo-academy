import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle2, XCircle, RotateCcw, Trophy, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { learning_startSession, learning_submitAnswer, learning_finishSession } from '@/lib/studentLearning';
import { pickWordMeaningQuestions } from '@/lib/gameQuestionFilter';
import PostGameReview from '@/components/student/PostGameReview';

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

/**
 * StudentGamePlay006
 * 학생용 GAME-006 플레이 컴포넌트.
 * 기존 academy용 GamePlay006과 동일한 UI/UX를 유지하되,
 * 모든 정답 판정/점수 계산/학습이력 기록을 서버에 위임한다.
 *
 * 흐름:
 *   세션 시작(learning_startSession) → 문제 표시 → 답 제출(learning_submitAnswer)
 *   → 서버 정답 판정 → 피드백 → 다음 문제 → ... → 종료(learning_finishGameSession)
 *   → 서버 GameResult 반환 → 결과 화면
 *
 * 다시 하기: 새 세션 생성 (기존 세션 재사용 안 함).
 */
export default function StudentGamePlay006() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('init'); // init | playing | finished | error
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [serverResult, setServerResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [gameResult, setGameResult] = useState(null);
  const [reviewList, setReviewList] = useState([]);
  const questionStartTimeRef = useRef(null);

  // 세션 시작
  useEffect(() => {
    startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startSession() {
    setPhase('init');
    setError(null);
    setSession(null);
    setQuestions([]);
    setIdx(0);
    setSelected(null);
    setServerResult(null);
    setGameResult(null);
    setReviewList([]);

    const res = await learning_startSession({ game_code: GAME_CODE });
    if (!res.success) {
      setError({ code: res.error_code, message: res.error_message });
      setPhase('error');
      return;
    }
    if (!res.data.questions || res.data.questions.length === 0) {
      setError({ code: 'NO-QUESTIONS', message: '활성화된 문제가 없습니다.' });
      setPhase('error');
      return;
    }
    setSession(res.data.session);
    // '단어 뜻 객관식' 게임이므로 독해 지문 문항은 빼고 단어 뜻 문항만 낸다(뮤즈 검수 FAIL).
    setQuestions(shuffle(pickWordMeaningQuestions(res.data.questions)));
    setPhase('playing');
    questionStartTimeRef.current = Date.now();
  }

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

  const handleSelect = async (opt) => {
    if (selected || submitting) return;
    setSubmitting(true);
    const responseTime = questionStartTimeRef.current ? Date.now() - questionStartTimeRef.current : 0;
    const res = await learning_submitAnswer({
      session_id: session.id,
      question_id: current.id,
      selected_answer: opt.text,
      response_time_ms: responseTime,
    });
    setSubmitting(false);
    if (!res.success) {
      setError({ code: res.error_code, message: res.error_message });
      setPhase('error');
      return;
    }
    setSelected(opt);
    setServerResult({
      is_correct: res.data.is_correct,
      correct_answer: res.data.correct_answer,
    });
    setReviewList((prev) => {
      if (prev.some((r) => r.key === current.id)) return prev;
      return [
        ...prev,
        {
          key: current.id,
          question_text: current.question_text,
          student_answer: opt.text,
          correct_answer: res.data.correct_answer,
          is_correct: res.data.is_correct,
          explanation: current.explanation,
        },
      ];
    });
  };

  const handleNext = async () => {
    if (idx + 1 >= questions.length) {
      // 게임 종료
      setSubmitting(true);
      const res = await learning_finishSession({ session_id: session.id });
      setSubmitting(false);
      if (!res.success) {
        setError({ code: res.error_code, message: res.error_message });
        setPhase('error');
        return;
      }
      setGameResult(res.data.game_result);
      setPhase('finished');
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
      setServerResult(null);
      questionStartTimeRef.current = Date.now();
    }
  };

  if (phase === 'init') {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <AlertCircle className="w-12 h-12 mx-auto text-red-400" />
        <h2 className="text-xl font-bold text-slate-900">게임을 시작할 수 없습니다</h2>
        <p className="text-sm text-slate-500">{error?.message || '알 수 없는 오류'}</p>
        {error?.code && <p className="text-xs text-slate-400 font-mono">{error.code}</p>}
        <Button variant="outline" onClick={() => navigate('/student/games')}>
          게임 목록으로
        </Button>
      </div>
    );
  }

  if (phase === 'finished') {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <Trophy className="w-14 h-14 mx-auto text-amber-400" />
        <h2 className="text-2xl font-bold">게임 종료!</h2>
        {gameResult && (
          <>
            <p className="text-lg text-slate-600">
              맞힌 문제{' '}
              <span className="font-bold text-indigo-600">{gameResult.correct_count}</span> /{' '}
              {gameResult.total_questions}
            </p>
            <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto pt-2">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-400">정확도</p>
                <p className="text-lg font-bold text-slate-900">{gameResult.accuracy_percent}%</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-400">학습시간</p>
                <p className="text-lg font-bold text-slate-900">{gameResult.duration_seconds}초</p>
              </div>
            </div>
          </>
        )}
        <div className="flex justify-center gap-2 pt-2">
          <Button variant="outline" onClick={() => navigate('/student/games')}>
            게임 목록
          </Button>
          <Button onClick={startSession}>
            <RotateCcw className="w-4 h-4" /> 다시 하기
          </Button>
        </div>

        <PostGameReview reviewList={reviewList} />
      </div>
    );
  }

  // playing
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{GAME_NAME}</h1>
          <p className="text-xs text-slate-400 font-mono">{GAME_CODE}</p>
        </div>
        <div className="text-sm text-slate-500">
          문제 {idx + 1} / {questions.length}
        </div>
      </div>

      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-3xl font-bold text-slate-900">{current.question_text}</p>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((opt) => {
          const isCorrect = selected && opt.text === serverResult?.correct_answer;
          const isWrong = selected && opt.key === selected.key && !serverResult?.is_correct;
          return (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt)}
              disabled={!!selected || submitting}
              className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all
                ${!selected && !submitting ? 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50' : ''}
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

      {submitting && (
        <div className="flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
        </div>
      )}

      {selected && serverResult && (
        <div className="space-y-3">
          {current.explanation && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-500 mb-1">해설</p>
              <p className="text-sm text-slate-700">{current.explanation}</p>
            </div>
          )}
          <div className="flex justify-end">
            <Button onClick={handleNext} disabled={submitting}>
              {idx + 1 >= questions.length ? '결과 보기' : '다음 문제'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}