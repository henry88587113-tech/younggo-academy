import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, AlertCircle, Sparkles, FolderOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { student_listGames, learning_startSession, learning_submitAnswer, learning_finishSession } from '@/lib/studentLearning';
import { LEVEL_GROUPS, LEVEL_META, LEVEL_TAGS, levelGameCounts } from '@/data/questionBank';
import GameRunner from '@/components/game/GameRunner';
import { isAnswerAccepted } from '@/lib/answerCheck';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { getQuestionSet, listQuestionSets, setItemCount } from '@/lib/questionSets';
import { buildGameQuestions, gameSupportsSet } from '@/lib/questionSetBuild';
import { trackOfAcademy, filterQuestionsByTrack, TRACK } from '@/lib/trackGuard';

const LEVEL_POINTS = {
  초등: ['파닉스', '기초 단어', 'be동사'],
  중등: ['내신 필수 어휘', '시제·수동태', '관계대명사'],
  고등: ['동의어/반의어', '어법 오류', '긴 문장'],
  수능: ['빈칸추론', '문맥독해', '고난도 어휘'],
  '초등 교재용': ['교과 단원', '생활영어', '기초 표현'],
  '수능시험 교재용': ['수능 유형', '어법·구문', '고난도 어휘'],
};

const FALLBACK_GAMES = {
  'GAME-001': { game_name: '영어 단어 타이핑', description: '우리말 단어를 보고 영어 단어를 정확히 입력하는 스피드 타이핑 게임' },
  'GAME-002': { game_name: '단어 스펠링 챌린지', description: '제시된 뜻에 맞는 영어 단어 스펠링을 맞히는 게임' },
  'GAME-003': { game_name: '문법 빈칸 채우기', description: '문장의 빈칸에 알맞은 문법 요소를 넣는 게임' },
  'GAME-004': { game_name: '문장 어순 배열', description: '흐트러진 단어 카드를 눌러 올바른 영어 어순으로 배열하는 게임' },
  'GAME-005': { game_name: '영작 문장 완성', description: '우리말 문장을 보고 영어 문장을 완성하는 게임' },
  'GAME-006': { game_name: '단어 뜻 객관식', description: '영어 단어의 올바른 우리말 뜻을 4지선다로 고르는 게임' },
  'GAME-007': { game_name: '그림 보고 단어 고르기', description: '그림 카드를 보고 알맞은 영어 단어를 고르는 게임' },
  'GAME-009': { game_name: '듣고 정답 선택', description: '영어 음성을 듣고 알맞은 뜻을 고르는 리스닝 게임' },
};

/**
 * StudentGamePlay
 * 학생 게임 플레이 — 먼저 레벨·교재(초등/중등/고등/수능/초등 교재용/수능시험 교재용)를 고르고 18종 게임을 플레이한다.
 * 세션 생성·채점·결과 저장은 모두 서버 함수(learning_*)가 담당한다.
 *
 * 2026-12-16: 문제 소스를 고를 수 있다.
 *   · 기본 문제      — 서버 문제은행(학습 이력에 저장)
 *   · 우리 학원 문제 — 학원이 올린 세트(기기에서 바로 채점, 학습 이력에는 저장하지 않음)
 *   `?set=<세트 id>` 로 들어오면 그 세트로 바로 시작한다. (선생님이 링크로 보내 준 경우)
 */
export default function StudentGamePlay() {
  const { gameCode } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const levelParam = params.get('level');
  const setId = params.get('set');
  const { academy_id, academy_code } = useStudentPlay();
  // 한국어 트랙 학원은 영어 게임을 열지 않는다 — 영어 문항이 한 건도 나가지 않도록 막는다.
  const koreanTrack = trackOfAcademy({ academy_code }) === TRACK.KO;
  const [game, setGame] = useState(FALLBACK_GAMES[gameCode] ? { game_code: gameCode, ...FALLBACK_GAMES[gameCode] } : null);
  const [sets, setSets] = useState([]);
  const [activeSet, setActiveSet] = useState(null);
  const [setLoading, setSetLoading] = useState(false);
  const [setError, setSetError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await student_listGames();
      if (!active || !res?.success) return;
      const found = (res.data.games || []).find((g) => g.game_code === gameCode);
      if (found) setGame(found);
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameCode]);

  /* 한국어 트랙이면 한국어 게임 화면으로 (영어 문항 0건) */
  useEffect(() => {
    if (koreanTrack) navigate('/student/korean-games', { replace: true });
  }, [koreanTrack, navigate]);

  /* 학원이 올린 문제 세트 — 기본 문제 아래에 함께 보여 준다 */
  useEffect(() => {
    if (koreanTrack) return undefined;
    if (!academy_id || !gameSupportsSet(gameCode)) return undefined;
    let alive = true;
    (async () => {
      const rows = await listQuestionSets(academy_id);
      if (!alive) return;
      // 트랙 분리 — 영어 학원 화면에는 한국어(track:'ko') 세트가 목록에도 뜨지 않는다.
      setSets((rows || [])
        .map((set) => ({ ...set, items: filterQuestionsByTrack(set.items || [], TRACK.EN).questions }))
        .filter((set) => (set.items || []).length > 0));
    })();
    return () => { alive = false; };
  }, [academy_id, gameCode, koreanTrack]);

  /* ?set= 세트로 바로 시작 */
  const startWithSet = useCallback((set) => {
    const built = buildGameQuestions(set.items || [], gameCode);
    setActiveSet(set);
    setSetError(built.questions.length ? '' : built.reason);
    return built.questions;
  }, [gameCode]);

  useEffect(() => {
    if (!setId) return undefined;
    let alive = true;
    setSetLoading(true);
    (async () => {
      const set = await getQuestionSet(setId, academy_id);
      if (!alive) return;
      if (!set) setSetError('그 문제 세트를 찾지 못했어요. 선생님께 링크를 다시 받아 주세요.');
      else startWithSet(set);
      setSetLoading(false);
    })();
    return () => { alive = false; };
  }, [setId, academy_id, startWithSet]);

  const setQuestions = useMemo(
    () => (activeSet ? buildGameQuestions(activeSet.items || [], gameCode) : { questions: [] }),
    [activeSet, gameCode]
  );
  const setCards = useMemo(
    () => sets.map((set) => ({ set, usable: buildGameQuestions(set.items || [], gameCode).usable })),
    [sets, gameCode]
  );

  const level = LEVEL_TAGS.includes(levelParam) ? levelParam : null;
  const gameName = game?.game_name || gameCode;

  if (koreanTrack) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (setId) {
    if (setLoading) {
      return (
        <div className="flex justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        </div>
      );
    }
    if (setError || !activeSet || setQuestions.questions.length === 0) {
      return (
        <div className="max-w-md mx-auto text-center py-16 space-y-4">
          <AlertCircle className="w-12 h-12 mx-auto text-red-400" />
          <h2 className="text-xl font-bold text-slate-900">우리 학원 문제로 시작할 수 없어요</h2>
          <p className="text-sm text-slate-500">{setError || '이 게임에 낼 수 있는 문항이 없어요.'}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => navigate('/student/games')}>게임 목록으로</Button>
            <Button onClick={() => setParams({ level: levelParam || '중등' })}>기본 문제로 하기</Button>
          </div>
        </div>
      );
    }
    return (
      <SetPlay
        gameCode={gameCode}
        gameName={gameName}
        level={activeSet.level_tag || '중등'}
        setTitle={activeSet.title}
        questions={setQuestions.questions}
        onExit={() => navigate('/student/games')}
        onBack={() => setParams({})}
      />
    );
  }

  if (!level) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => navigate('/student/games')}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임 목록
        </button>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">{gameName}</h1>
          <p className="text-sm text-slate-500 mt-1">{game?.description || ''}</p>
        </div>

        <div className="space-y-5">
          {setCards.length > 0 && (
            <div className="space-y-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4" data-testid="student-set-picker">
              <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                <FolderOpen className="h-4 w-4" /> 우리 학원 업로드 문제
              </p>
              <p className="text-[11.5px] text-emerald-800/70">선생님이 올린 문제로 바로 풀 수 있어요. (학습 이력에는 저장되지 않아요)</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {setCards.map(({ set, usable }) => (
                  <button
                    key={set.id}
                    type="button"
                    disabled={usable === 0}
                    onClick={() => setParams({ set: set.id })}
                    className="rounded-xl border border-emerald-200 bg-white p-3 text-left transition-colors hover:border-emerald-400 disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">{set.title}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-700">{usable}문항</span>
                    </div>
                    <p className="text-[10.5px] text-slate-500">{set.level_tag} · 전체 {setItemCount(set)}문항</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-sm font-semibold text-slate-700">어떤 레벨·교재로 플레이할까요?</p>
          {LEVEL_GROUPS.map((group) => (
            <div key={group.key} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-slate-500">{group.title}</p>
                <span className="text-[10px] text-slate-400">
                  {group.key === 'textbook' ? '교재 진도에 맞춘 18종 게임' : '학교 학년 수준'}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {group.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setParams({ level: tag })}
                    className="text-left rounded-2xl border-2 border-slate-200 bg-white p-5 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-slate-900">{tag}</span>
                      <span className="text-[10px] font-semibold text-indigo-600">
                        {Math.min(10, levelGameCounts()[tag]?.[gameCode] || 10)}문제
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{LEVEL_META[tag].desc}</p>
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {LEVEL_POINTS[tag].map((p) => (
                        <span key={p} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">{p}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <Card>
          <CardContent className="p-4 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
            <p className="text-xs text-slate-500 leading-relaxed">
              레벨을 고르면 그 수준의 문제가 최대 10개 출제되고, 결과는 학습 이력에 자동 저장됩니다.
              같은 게임도 레벨을 바꾸면 완전히 다른 문제로 이어집니다.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <SessionPlay
      gameCode={gameCode}
      gameName={gameName}
      level={level}
      onChangeLevel={() => setParams({})}
      onExit={() => navigate('/student/games')}
    />
  );
}

function SessionPlay({ gameCode, gameName, level, onChangeLevel, onExit }) {
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [phase, setPhase] = useState('init'); // init | playing | error
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  const start = useCallback(async () => {
    setPhase('init');
    setError(null);
    setSession(null);
    setQuestions([]);
    const res = await learning_startSession({ game_code: gameCode, level, question_count: 10 });
    if (!res?.success) {
      setError({ code: res?.error_code, message: res?.error_message });
      setPhase('error');
      return;
    }
    if (!res.data.questions || res.data.questions.length === 0) {
      setError({ code: 'NO-QUESTIONS', message: `${level} 레벨 문제가 아직 없습니다.` });
      setPhase('error');
      return;
    }
    setSession(res.data.session);
    setQuestions(res.data.questions);
    setPhase('playing');
  }, [gameCode, level]);

  useEffect(() => {
    start();
  }, [start, nonce]);

  const handleRestart = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  const onAnswer = useCallback(async (question, answer, responseTimeMs) => {
    const res = await learning_submitAnswer({
      session_id: session.id,
      question_id: question.id,
      selected_answer: answer,
      response_time_ms: responseTimeMs,
    });
    if (!res?.success) {
      return { error: res?.error_message || '채점에 실패했습니다.' };
    }
    return {
      is_correct: res.data.is_correct,
      correct_answer: res.data.correct_answer,
      explanation: question.explanation,
    };
  }, [session]);

  const onFinish = useCallback(async () => {
    if (!session) return;
    await learning_finishSession({ session_id: session.id });
  }, [session]);

  const badge = useMemo(() => LEVEL_META[level], [level]);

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
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={onExit}>게임 목록으로</Button>
          <Button onClick={onChangeLevel}>레벨 다시 고르기</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임 목록
        </button>
        <button
          type="button"
          onClick={onChangeLevel}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
        >
          레벨 변경 <span className="text-slate-400">({badge?.desc})</span>
        </button>
      </div>

      <GameRunner
        key={session?.id || 'session'}
        gameCode={gameCode}
        gameName={gameName}
        level={level}
        questions={questions}
        onAnswer={onAnswer}
        onFinish={onFinish}
        onExit={onExit}
        exitLabel="게임 목록"
        onRestart={handleRestart}
      />
    </div>
  );
}

/**
 * SetPlay — 학원이 올린 문제로 플레이 (기기에서 바로 채점)
 * 서버 세션을 만들지 않으므로 학습 이력·랭킹에는 남지 않는다. (화면에도 안내)
 */
function SetPlay({ gameCode, gameName, level, setTitle, questions, onExit, onBack }) {
  const onAnswer = useCallback(async (question, answer) => {
    const isCorrect = isAnswerAccepted(answer, {
      answer: question.answer,
      acceptedAnswers: question.extra_data?.accepted_answers || [],
      questionType: question.question_type,
    });
    return { is_correct: isCorrect, correct_answer: question.answer, explanation: question.explanation };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-4 h-4" /> 게임 목록
        </button>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            우리 학원 문제 · {setTitle}
          </span>
          <button type="button" onClick={onBack} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
            기본 문제로 바꾸기
          </button>
        </div>
      </div>

      <GameRunner
        key={`set-${setTitle}-${questions.length}`}
        gameCode={gameCode}
        gameName={gameName}
        level={level}
        questions={questions}
        onAnswer={onAnswer}
        onExit={onExit}
        exitLabel="게임 목록"
        onRestart={onBack}
      />
    </div>
  );
}
