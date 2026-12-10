import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle2, XCircle, RotateCcw, Trophy, AlertCircle, Volume2, Headphones } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { learning_startSession, learning_submitAnswer, learning_finishSession } from '@/lib/studentLearning';
import PostGameReview from '@/components/student/PostGameReview';

const GAME_CODE = 'GAME-009';
const GAME_NAME = '듣고 정답 선택';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * StudentGamePlay009
 * 학생용 GAME-009 듣기 객관식 게임.
 * 오디오를 듣고 4지선다 보기 중 정답을 선택.
 * 모든 정답 판정/점수 계산/학습이력 기록은 서버에 위임.
 *
 * 흐름:
 *   세션 시작 → 오디오 재생 → 보기 선택 → 서버 정답 판정
 *   → 피드백 → 다음 문제 → ... → 종료 → 결과 화면
 *
 * autoplay 의존 없음: 학생이 반드시 재생 버튼을 눌러야 플레이.
 * 재생 횟수 제한 없음 (V1).
 */
export default function StudentGamePlay009() {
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
  const [audioError, setAudioError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const questionStartTimeRef = useRef(null);
  const audioRef = useRef(null);

  // 세션 시작
  useEffect(() => {
    startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 문제 전환 시 오디오 상태 초기화
  useEffect(() => {
    setAudioError(false);
    setIsPlaying(false);
    setPlayCount(0);
  }, [idx]);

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
    setAudioError(false);
    setIsPlaying(false);
    setPlayCount(0);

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

  function playAudio() {
    if (!audioRef.current || !current?.audio_url) return;
    setAudioError(false);
    const playPromise = audioRef.current.play();
    if (playPromise) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setPlayCount((c) => c + 1);
        })
        .catch(() => {
          // autoplay 차단 또는 로드 실패
          setIsPlaying(false);
          setAudioError(true);
        });
    }
  }

  function handleAudioEnded() {
    setIsPlaying(false);
  }

  function handleAudioError() {
    setIsPlaying(false);
    setAudioError(true);
  }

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
      {/* 숨겨진 audio 요소 */}
      {current?.audio_url && (
        <audio
          ref={audioRef}
          src={current.audio_url}
          onEnded={handleAudioEnded}
          onError={handleAudioError}
          preload="auto"
        />
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Headphones className="w-5 h-5 text-indigo-600" />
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

      {/* 오디오 플레이어 */}
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <p className="text-sm text-slate-400">{current?.question_text || '다음 음성을 듣고 알맞은 뜻을 고르세요.'}</p>
          <div className="flex flex-col items-center gap-3">
            <button
              onClick={playAudio}
              disabled={isPlaying || audioError || submitting || !!selected}
              className={`w-24 h-24 rounded-full flex items-center justify-center transition-all
                ${audioError
                  ? 'bg-red-50 border-2 border-red-200'
                  : isPlaying
                    ? 'bg-indigo-100 border-2 border-indigo-300'
                    : 'bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200'
                }
                disabled:cursor-not-allowed`}
            >
              {audioError ? (
                <AlertCircle className="w-10 h-10 text-red-500" />
              ) : isPlaying ? (
                <Volume2 className="w-10 h-10 text-indigo-600 animate-pulse" />
              ) : (
                <Volume2 className="w-10 h-10 text-white" />
              )}
            </button>
            <p className="text-sm font-medium text-slate-600">
              {audioError
                ? '오디오를 불러올 수 없습니다'
                : isPlaying
                  ? '재생 중...'
                  : playCount > 0
                    ? `다시 듣기 (${playCount}회 재생)`
                    : '재생 버튼을 눌러 듣기'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4지선다 보기 */}
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((opt) => {
          const isCorrect = selected && opt.text === serverResult?.correct_answer;
          const isWrong = selected && opt.key === selected.key && !serverResult?.is_correct;
          return (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt)}
              disabled={!!selected || submitting}
              className={`flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all min-h-[56px]
                ${!selected && !submitting ? 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50' : ''}
                ${isCorrect ? 'border-green-500 bg-green-50' : ''}
                ${isWrong ? 'border-red-500 bg-red-50' : ''}
                ${selected && !isCorrect && !isWrong ? 'border-slate-200 opacity-50' : ''}`}
            >
              <span className="text-lg font-medium break-words">{opt.text}</span>
              {isCorrect && <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />}
              {isWrong && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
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
          <div
            className={`p-4 rounded-xl border-2 text-center ${
              serverResult.is_correct ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'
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
            {!serverResult.is_correct && (
              <p className="text-sm text-slate-600 mt-2">
                정답: <span className="font-semibold text-green-700">{serverResult.correct_answer}</span>
              </p>
            )}
          </div>

          {current?.explanation && (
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