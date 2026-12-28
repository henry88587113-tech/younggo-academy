import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Languages, ShieldCheck, Play, Loader2, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import GameRunner from '@/components/game/GameRunner';
import { isAnswerAccepted } from '@/lib/answerCheck';
import { useStudentPlayOptional } from '@/contexts/StudentPlayContext';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';
import { recordGameResult } from '@/lib/koreanStudy';
import BgmToggle from '@/components/public/BgmToggle';

/** 한국어 문제은행은 따로 떨어진 파일이라 처음 열 때만 내려받는다(영어 학생은 이 파일을 받지 않는다). */
const KOREAN_BANK_MODULE = () => import('@/data/koreanBank/index.js');
const KOREAN_GAME_MODULE = () => import('@/lib/koreanGameBank.js');

/**
 * StudentKoreanGames — 한국어 트랙 학생의 게임 화면 (#/student/korean-games)
 *
 * · 말문클릭(korean-click-flow)에서 검수해 옮긴 한국어 문제 597문항으로만 플레이한다. (track: 'ko')
 * · 채점·출제 모두 브라우저에서 계산 → Firestore 읽기·쓰기 0회, 비용 0원.
 * · 영어 가맹점(en)이 이 주소로 들어오면 한국어 문제를 한 건도 내지 않고 영어 게임으로 돌려보낸다.
 */
export default function StudentKoreanGames({ embed = false, academyCode = '', academyName = '', studentName = '' }) {
  const navigate = useNavigate();
  // 학생 포털(#/student/korean-games)에서는 로그인 학생 정보를, 공개 페이지(#/a/{code}/korean-games)에서는 넘겨받은 학원 정보를 쓴다.
  const studentPlay = useStudentPlayOptional();
  const academy_code = studentPlay?.academy_code || academyCode;
  const academy_name = studentPlay?.academy_name || academyName;
  const student_name = studentPlay?.student_name || studentName;
  const track = trackOfAcademy({ academy_code });

  const [bank, setBank] = useState(null);
  const [games, setGames] = useState(null);
  const [levels, setLevels] = useState([]);
  const [gameMod, setGameMod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState('');
  const [playing, setPlaying] = useState(null); // { game, questions, round }

  useEffect(() => {
    let alive = true;
    (async () => {
      const [bankMod, runnerMod] = await Promise.all([KOREAN_BANK_MODULE(), KOREAN_GAME_MODULE()]);
      if (!alive) return;
      setBank(bankMod.koreanBankStats());
      setGames(bankMod.KOREAN_GAMES);
      setLevels(bankMod.KOREAN_LEVELS);
      setLevel(bankMod.KOREAN_LEVELS[0].id);
      setGameMod(runnerMod);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  /** 게임 카드에 보여 줄 이 레벨의 문항 수 */
  const counts = useMemo(() => {
    if (!games || !level || !gameMod) return {};
    return gameMod.koreanGameCounts(level);
  }, [games, level, gameMod]);

  const levelCounts = useMemo(() => {
    if (!bank) return {};
    return bank.byLevel || {};
  }, [bank]);

  const start = useCallback(async (game) => {
    const { buildKoreanGameQuestions, shuffleOptions } = await KOREAN_GAME_MODULE();
    const questions = buildKoreanGameQuestions(game.code, { level, count: 10 })
      .map((q, i) => shuffleOptions(q, (Date.now() % 1000) + i));
    if (!questions.length) return;
    setPlaying({ game, questions, round: Date.now() });
  }, [level]);

  const onAnswer = useCallback(async (question, answer) => {
    const correct = isAnswerAccepted(answer, {
      answer: question.answer,
      acceptedAnswers: question.extra_data?.accepted_answers || [],
      questionType: question.question_type,
    });
    return { is_correct: correct, correct_answer: question.answer, explanation: question.explanation };
  }, []);

  const onFinish = useCallback((summary) => {
    if (!playing) return;
    try {
      recordGameResult(academy_code || 'koreanclick', {
        stageId: String(playing.game.code).toLowerCase(),
        score: summary.accuracy,
        minutes: Math.max(1, Math.round((summary.duration || 60) / 60)),
      });
    } catch (e) { /* 기록을 못 해도 게임은 끝난다 */ }
  }, [playing, academy_code]);

  /* 영어 가맹점이 주소로 직접 들어온 경우 — 한국어 문항을 한 건도 내지 않는다 */
  if (track !== TRACK.KO) {
    return (
      <div className="mx-auto max-w-md space-y-4 py-16 text-center">
        <Languages className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="text-xl font-bold text-slate-900">한국어 트랙 학원 전용 화면이에요</h1>
        <p className="text-sm text-slate-500">
          이 학원은 영어 트랙이라 한국어 문제를 내지 않아요. 영어 게임으로 이동해 주세요.
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/student/home')}>홈으로</Button>
          <Button onClick={() => navigate('/student/games')}>영어 게임</Button>
        </div>
      </div>
    );
  }

  if (loading || !games) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (playing) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPlaying(null)}
            className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" /> 한국어 게임 목록
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> 검수된 한국어 문항 · {level}
          </span>
        </div>
        <GameRunner
          key={`${playing.game.code}-${playing.round}`}
          gameCode={playing.game.code}
          gameName={playing.game.name}
          level={level}
          questions={playing.questions}
          onAnswer={onAnswer}
          onFinish={onFinish}
          onExit={() => setPlaying(null)}
          exitLabel="한국어 게임 목록"
          onRestart={() => start(playing.game)}
        />
      </div>
    );
  }

  return (
    <div className={embed ? 'mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6' : 'mx-auto max-w-4xl space-y-5'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={embed ? `/a/${academy_code}/korean` : '/student/home'}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {embed ? '한국어 수업' : '홈'}
        </Link>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500">
            <Languages className="h-3.5 w-3.5" /> {(academy_name || '한국어 학원')}{student_name ? ` · ${student_name}` : ''}
          </span>
          <BgmToggle size="sm" />
        </div>
      </div>

      <div className="rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-5">
        <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700" data-testid="korean-games-badge">
          <ShieldCheck className="h-3.5 w-3.5" /> 코리언클릭 검증 한국어 문항 · 영어와 완전 분리
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">한국어 게임</h1>
        <p className="mt-1 text-sm text-slate-600">
          방탈출 4지선다 · TOPIK 읽기 · 타이핑 · 어순 — <b className="text-slate-800">{bank?.total || 0}문항</b>에서 한 판에 10문제씩 나옵니다.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {levels.map((lv) => (
            <span key={lv.id} className="rounded-full bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
              {lv.label} {levelCounts[lv.id] || 0}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-slate-500">난이도 · 급수</p>
        <div className="grid gap-2 sm:grid-cols-5">
          {levels.map((lv) => {
            const active = level === lv.id;
            return (
              <button
                key={lv.id}
                type="button"
                onClick={() => setLevel(lv.id)}
                data-testid={`korean-level-${lv.id}`}
                className={`rounded-2xl border-2 p-3 text-left transition-colors ${
                  active ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span className="text-lg">{lv.emoji}</span>
                <p className={`mt-0.5 text-[13px] font-bold ${active ? 'text-rose-900' : 'text-slate-800'}`}>{lv.label}</p>
                <p className="text-[10.5px] leading-tight text-slate-500">{lv.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {games.map((game) => (
          <Card key={game.code} className="border-slate-200">
            <CardContent className="flex h-full flex-col gap-2 p-4">
              <span className="text-2xl">{game.emoji}</span>
              <p className="text-sm font-bold text-slate-900">{game.name}</p>
              <p className="flex-1 text-[11.5px] leading-relaxed text-slate-500">
                {game.description}
                <span className="mt-1 block font-semibold text-slate-400">{counts[game.code] || 0}문항 · 이 난이도</span>
              </p>
              <Button onClick={() => start(game)} className="gap-1.5" data-testid={`korean-game-${game.code}`}>
                <Play className="h-4 w-4" /> 시작
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex items-start gap-2 p-4 text-[11.5px] leading-relaxed text-slate-500">
          <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <p>
            한 판마다 문제와 보기 순서가 새로 섞여 나와요. 틀린 문제는 오답노트에 쌓이고, 게임 점수는 한국어 학습 기록에 남습니다.
            문제가 이상하면 게임 화면의 <b>🐛 신고</b> 버튼으로 1초 만에 알려 주세요.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
