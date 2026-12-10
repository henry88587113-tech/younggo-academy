import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle2, XCircle, RotateCcw, Trophy, AlertCircle, Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { learning_startSession, learning_submitAnswer, learning_finishSession } from '@/lib/studentLearning';
import PostGameReview from '@/components/student/PostGameReview';

const GAME_CODE = 'GAME-001';
const GAME_NAME = '영어 단어 타이핑';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * StudentGamePlay001
 * 학생용 GAME-001 단어 타이핑 게임.
 * 문제(한글 뜻)를 보고 영어 단어를 직접 타이핑하여 정답을 제출.
 * 모든 정답 판정/점수 계산/학습이력 기록은 서버에 위임.
 *
 * 흐름:
 *   세션 시작 → 문제 표시 → 타이핑 입력 → 제출(Enter/버튼)
 *   → 서버 정답 판정 → 피드백 → 다음 문제 → ... → 종료 → 결과 화면
 */
export default function StudentGamePlay001() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('init'); // init | playing | finished | error
  const [error, setError] = useState(null);
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [serverResult, setServerResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [gameResult, setGameResult] = useState(null);
  const [reviewList, setReviewList] = useState([]);
  const questionStartTimeRef = useRef(null);
  const inputRef = useRef(null);

  // 세션 시작
  useEffect(() => {
    startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 문제 전환 시 입력창 포커스
  useEffect(() => {
    if (phase === 'playing' && !serverResult && inputRef.current) {
      inputRef.current.focus();
    }
  }, [idx, phase, serverResult]);

  async function startSession() {
    setPhase('init');
    setError(null);
    setSession(null);
    setQuestions([]);
    setIdx(0);
    setTyped('');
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
    setQuestions(shuffle(res.data.questions));
    setPhase('playing');
    questionStartTimeRef.current = Date.now();
  }

  const current = questions[idx];

  async function handleSubmit() {
    if (serverResult || submitting || !typed.trim()) return;
    setSubmitting(true);
    const responseTime = questionStartTimeRef.current ? Date.now() - questionStartTimeRef.current : 0;
    const res = await learning_submitAnswer({
      session_id: session.id,
      question_id: current.id,
      selected_answer: typed,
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
          student_answer: typed,
          correct_answer: res.data.correct_answer,
          is_correct: res.data.is_correct,
          explanation: current.explanation,
        },
      ];
    });
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !serverResult && !submitting) {
      e.preventDefault();
      handleSubmit();
    }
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
      setIdx((i) => i + 1);
      setTyped('');
      setServerResult(null);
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
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Keyboard className="w-5 h-5 text-indigo-600" />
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
          <p className="text-sm text-slate-400">다음 영어 단어를 입력하세요</p>
          <p className="text-4xl font-bold text-slate-900">{current.question_text}</p>
        </CardContent>
      </Card>

      {!serverResult ? (
        <div className="space-y-3">
          <Input
            ref={inputRef}
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={submitting}
            placeholder="영어 단어를 입력하세요"
            className="text-center text-lg h-12"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
          />
          <Button
            className="w-full h-12"
            onClick={handleSubmit}
            disabled={submitting || !typed.trim()}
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
                입력: <span className="font-mono font-semibold">{typed}</span>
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