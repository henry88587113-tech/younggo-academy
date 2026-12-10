import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle2, XCircle, RotateCcw, Trophy, AlertCircle, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { learning_startSession, learning_submitAnswer, learning_finishSession } from '@/lib/studentLearning';
import PostGameReview from '@/components/student/PostGameReview';

const GAME_CODE = 'GAME-004';
const GAME_NAME = '문장 어순 배열';

/**
 * StudentGamePlay004
 * 학생용 GAME-004 문장 어순 배열 게임.
 * 섞인 토큰 카드를 클릭하여 올바른 순서로 문장을 배열.
 * 모든 정답 판정/점수 계산/학습이력 기록은 서버에 위임.
 *
 * 흐름:
 *   세션 시작 → 문제 표시(셔플된 tokens) → 토큰 클릭으로 배열
 *   → 제출 → 서버 정답 판정 → 피드백 → 다음 문제 → ... → 종료 → 결과 화면
 */
export default function StudentGamePlay004() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('init');
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [candidateTokens, setCandidateTokens] = useState([]);
  const [answerTokens, setAnswerTokens] = useState([]);
  const [serverResult, setServerResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [gameResult, setGameResult] = useState(null);
  const [reviewList, setReviewList] = useState([]);
  const questionStartTimeRef = useRef(null);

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
    setCandidateTokens([]);
    setAnswerTokens([]);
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
    setQuestions(res.data.questions);
    setPhase('playing');
    loadQuestionTokens(res.data.questions[0]);
    questionStartTimeRef.current = Date.now();
  }

  function loadQuestionTokens(q) {
    const tokens = q?.extra_data?.tokens || [];
    const tagged = tokens.map((text, i) => ({ id: `${q.id}-${i}`, text }));
    setCandidateTokens(tagged);
    setAnswerTokens([]);
  }

  const current = questions[idx];

  function handleAddToken(token) {
    if (serverResult || submitting) return;
    setCandidateTokens((prev) => prev.filter((t) => t.id !== token.id));
    setAnswerTokens((prev) => [...prev, token]);
  }

  function handleRemoveToken(token) {
    if (serverResult || submitting) return;
    setAnswerTokens((prev) => prev.filter((t) => t.id !== token.id));
    setCandidateTokens((prev) => [...prev, token]);
  }

  function handleReset() {
    if (serverResult || submitting) return;
    setCandidateTokens((prev) => [...prev, ...answerTokens]);
    setAnswerTokens([]);
  }

  async function handleSubmit() {
    if (serverResult || submitting || answerTokens.length === 0) return;
    if (candidateTokens.length > 0) return; // 모든 토큰을 사용해야 함
    setSubmitting(true);
    const responseTime = questionStartTimeRef.current ? Date.now() - questionStartTimeRef.current : 0;
    const selectedAnswer = answerTokens.map((t) => t.text).join(' ');
    const res = await learning_submitAnswer({
      session_id: session.id,
      question_id: current.id,
      selected_answer: selectedAnswer,
      response_time_ms: responseTime,
    });
    setSubmitting(false);
    if (!res.success) {
      setError({ code: res.error_code, message: res.error_message });
      setPhase('error');
      return;
    }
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
          student_answer: selectedAnswer,
          correct_answer: res.data.correct_answer,
          is_correct: res.data.is_correct,
          explanation: current.explanation,
        },
      ];
    });
  }

  async function handleNext() {
    if (idx + 1 >= questions.length) {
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
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      setServerResult(null);
      loadQuestionTokens(questions[nextIdx]);
      questionStartTimeRef.current = Date.now();
    }
  }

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
  const allPlaced = candidateTokens.length === 0 && answerTokens.length > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
          <div>
            <h1 className="text-xl font-bold">{GAME_NAME}</h1>
            <p className="text-xs text-slate-400 font-mono">{GAME_CODE}</p>
          </div>
        </div>
        <div className="text-sm text-slate-500">
          문제 {idx + 1} / {questions.length}
        </div>
      </div>

      {/* 진행률 바 */}
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all duration-300"
          style={{ width: `${((idx + (serverResult ? 1 : 0)) / questions.length) * 100}%` }}
        />
      </div>

      <Card>
        <CardContent className="p-8 text-center space-y-2">
          <p className="text-sm text-slate-400">다음 문장을 올바른 순서로 배열하세요</p>
          <p className="text-2xl font-bold text-slate-900">{current.question_text}</p>
        </CardContent>
      </Card>

      {/* 답안 영역 */}
      <div>
        <p className="text-xs font-semibold text-slate-500 mb-2">답안</p>
        <div className="min-h-[60px] p-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
          {answerTokens.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-3">아래 단어를 순서대로 클릭하세요</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {answerTokens.map((token, i) => (
                <button
                  key={token.id}
                  onClick={() => handleRemoveToken(token)}
                  disabled={!!serverResult || submitting}
                  className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold shadow-sm hover:bg-indigo-700 transition-colors disabled:opacity-70"
                >
                  {token.text}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 후보 영역 */}
      {!serverResult && (
        <div>
          <p className="text-xs font-semibold text-slate-500 mb-2">단어</p>
          <div className="flex flex-wrap gap-2">
            {candidateTokens.map((token) => (
              <button
                key={token.id}
                onClick={() => handleAddToken(token)}
                disabled={submitting}
                className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-sm font-semibold text-slate-700 shadow-sm hover:border-indigo-400 hover:text-indigo-600 transition-colors"
              >
                {token.text}
              </button>
            ))}
          </div>
        </div>
      )}

      {!serverResult ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleReset}
            disabled={submitting || answerTokens.length === 0}
          >
            초기화
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmit}
            disabled={submitting || !allPlaced}
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : '정답 제출'}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`p-5 rounded-xl border-2 text-center space-y-2 ${
              serverResult.is_correct
                ? 'border-green-500 bg-green-50'
                : 'border-red-500 bg-red-50'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              {serverResult.is_correct ? (
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              ) : (
                <XCircle className="w-6 h-6 text-red-600" />
              )}
              <span className={`text-lg font-bold ${serverResult.is_correct ? 'text-green-700' : 'text-red-700'}`}>
                {serverResult.is_correct ? '정답!' : '오답'}
              </span>
            </div>
            <div className="text-sm text-slate-600 space-y-1">
              <p>
                제출: <span className="font-mono font-semibold">{answerTokens.map((t) => t.text).join(' ')}</span>
              </p>
              {!serverResult.is_correct && (
                <p>
                  정답: <span className="font-mono font-semibold text-green-700">{serverResult.correct_answer}</span>
                </p>
              )}
            </div>
          </div>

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