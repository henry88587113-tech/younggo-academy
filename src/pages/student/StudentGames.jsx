import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Lock, CheckCircle2, Loader2, Play, BookOpen, ArrowRight, Hexagon, DoorOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { student_listGames } from '@/lib/studentLearning';
import { gameNumberLabel } from '@/lib/gameMeta';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { trackOfAcademy, TRACK } from '@/lib/trackGuard';

/**
 * StudentGames
 * 학생 포털 게임 목록 페이지.
 * AcademyGameConfig 기준으로 사용 가능한 게임(18종)을 표시하고,
 * 게임을 고르면 레벨(초등/중등/고등/수능) 선택 화면으로 이동한다.
 */
export default function StudentGames() {
  const navigate = useNavigate();
  const { academy_code } = useStudentPlay();
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState([]);

  /** 한국어 트랙 학원 학생은 영어 게임 목록 대신 한국어 게임 화면으로 보낸다(영어 문항 0건). */
  const koreanTrack = trackOfAcademy({ academy_code }) === TRACK.KO;

  useEffect(() => {
    if (koreanTrack) navigate('/student/korean-games', { replace: true });
  }, [koreanTrack, navigate]);

  useEffect(() => {
    if (koreanTrack) return undefined;
    (async () => {
      const res = await student_listGames();
      if (res.success) {
        setGames(res.data.games);
      }
      setLoading(false);
    })();
    return undefined;
  }, [koreanTrack]);

  if (koreanTrack) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">게임</h1>
        <p className="text-sm text-slate-500 mt-1">
          게임을 고르고 <b className="text-slate-700">초등 · 중등 · 고등 · 수능</b> 또는 <b className="text-slate-700">초등 교재용 · 수능시험 교재용</b>을 선택해 플레이하세요
        </p>
      </div>

      {/* 벌집 알파벳 1:1 대결 */}
      <button
        type="button"
        onClick={() => navigate('/student/honeycomb')}
        data-testid="student-honeycomb-banner"
        className="w-full rounded-2xl p-4 text-left text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(120deg, #0b1020 0%, #1e3a8a 60%, #6d28d9 100%)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Hexagon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">벌집 알파벳 1:1 대결 <span className="ml-1 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px]">NEW</span></p>
              <p className="truncate text-[11px] text-white/70">A~Z 순서 찾기 · 그림 단어 완성 · 학원 친구와 대결</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/70" />
        </div>
      </button>

      {/* 미로 방탈출 영어 퀴즈 */}
      <button
        type="button"
        onClick={() => navigate('/student/escape')}
        data-testid="student-escape-banner"
        className="w-full rounded-2xl p-4 text-left text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(120deg, #1a1207 0%, #3f2a08 55%, #b45309 100%)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <DoorOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">미로 방탈출 영어 퀴즈 <span className="ml-1 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px]">NEW</span></p>
              <p className="truncate text-[11px] text-white/70">잠긴 문 = 영어 문제 · 혼자·1:1·학원 30명 동시 레이스</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/70" />
        </div>
      </button>

      {/* 읽기 쉐도잉 */}
      <button
        type="button"
        onClick={() => navigate('/student/reading')}
        data-testid="student-reading-banner"
        className="w-full rounded-2xl p-4 text-left text-white shadow-sm transition hover:shadow-md"
        style={{ background: 'linear-gradient(120deg, #1b1240 0%, #3b1e78 60%, #5b21b6 100%)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">읽기 쉐도잉 <span className="ml-1 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px]">NEW</span></p>
              <p className="truncate text-[11px] text-white/70">가사처럼 흐르는 문장을 한 줄씩 따라 읽고 발음까지 확인해요</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-white/70" />
        </div>
      </button>

      {games.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-slate-500">사용 가능한 게임이 없습니다.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <Card key={game.game_code} className={!game.playable ? 'opacity-60' : 'hover:shadow-md transition-shadow'}>
              <CardContent className="p-6 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <Gamepad2 className="w-6 h-6 text-indigo-600" />
                  </div>
                  {game.playable ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : (
                    <Lock className="w-5 h-5 text-slate-300" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">{game.game_name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{gameNumberLabel(game.game_code)}</p>
                </div>
                <p className="text-sm text-slate-500 line-clamp-2">{game.description || ''}</p>
                {game.playable && (
                  <div className="flex flex-wrap gap-1">
                    {LEVEL_TAGS.map((tag) => (
                      <span key={tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {game.playable ? (
                  <Button className="w-full" onClick={() => navigate(`/student/games/${game.game_code}`)}>
                    <Play className="w-4 h-4 mr-1" /> 게임 시작
                  </Button>
                ) : (
                  <Button variant="outline" className="w-full" disabled>
                    사용 불가
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
