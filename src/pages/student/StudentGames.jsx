import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Lock, CheckCircle2, Loader2, Play } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { student_listGames } from '@/lib/studentLearning';
import { LEVEL_TAGS } from '@/data/questionBank/levels.js';

/**
 * StudentGames
 * 학생 포털 게임 목록 페이지.
 * AcademyGameConfig 기준으로 사용 가능한 게임(8종)을 표시하고,
 * 게임을 고르면 레벨(초등/중등/고등/수능) 선택 화면으로 이동한다.
 */
export default function StudentGames() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState([]);

  useEffect(() => {
    (async () => {
      const res = await student_listGames();
      if (res.success) {
        setGames(res.data.games);
      }
      setLoading(false);
    })();
  }, []);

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
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{game.game_code}</p>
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
