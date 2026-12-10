import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Play, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { gameCatalog_list, gameConfig_list, question_list, gameConfig_setEnabled } from '@/lib/academyQuestions';
import QuestionManageDialog from '@/components/academy/games/QuestionManageDialog';

const CATEGORY_LABELS = {
  VOCABULARY: '어휘',
  GRAMMAR: '문법',
  SENTENCE: '문장',
  LISTENING: '듣기',
  SPEAKING: '회화',
  VISUAL: '시각',
};

const PRIORITY_STYLES = {
  P1: 'bg-indigo-100 text-indigo-700',
  P2: 'bg-amber-100 text-amber-700',
  P3: 'bg-slate-100 text-slate-600',
};

export default function AcademyGames() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [counts, setCounts] = useState({});
  const [manageGame, setManageGame] = useState(null);
  const [toggling, setToggling] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [gRes, cRes, qRes] = await Promise.all([
      gameCatalog_list(),
      gameConfig_list(),
      question_list({}),
    ]);
    let gamesList = [];
    let configsList = [];
    let questions = [];
    if (gRes.success) gamesList = gRes.data.games;
    if (cRes.success) configsList = cRes.data.configs;
    if (qRes.success) questions = qRes.data.questions;
    setGames(gamesList);
    setConfigs(configsList);
    const c = {};
    questions.forEach((q) => {
      c[q.game_code] = (c[q.game_code] || 0) + 1;
    });
    setCounts(c);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const configMap = {};
  configs.forEach((c) => {
    configMap[c.game_code] = c.enabled;
  });

  const isEnabled = (game) => {
    if (game.game_code in configMap) return configMap[game.game_code];
    return game.priority === 'P1';
  };

  const handleToggle = async (game, enabled) => {
    setToggling(game.game_code);
    const res = await gameConfig_setEnabled({ game_code: game.game_code, enabled });
    if (res.success) {
      setConfigs((prev) => {
        const exists = prev.find((c) => c.game_code === game.game_code);
        if (exists) return prev.map((c) => (c.game_code === game.game_code ? { ...c, enabled } : c));
        return [...prev, { game_code: game.game_code, enabled }];
      });
      toast({ title: enabled ? '게임 활성화' : '게임 비활성화' });
    } else {
      toast({ title: '실패', description: res.error_message, variant: 'destructive' });
    }
    setToggling(null);
  };

  const categories = {};
  games.forEach((g) => {
    if (!categories[g.category]) categories[g.category] = [];
    categories[g.category].push(g);
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">게임관리</h1>
        <p className="text-sm text-slate-500 mt-1">게임 카탈로그, 학원별 사용 설정, 문제 관리</p>
      </div>

      {Object.entries(categories).map(([cat, catGames]) => (
        <div key={cat}>
          <h2 className="text-sm font-semibold text-slate-500 mb-3">
            {CATEGORY_LABELS[cat] || cat}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catGames.map((game) => {
              const enabled = isEnabled(game);
              const qCount = counts[game.game_code] || 0;
              return (
                <Card key={game.game_code} className="flex flex-col">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-base">{game.game_name}</CardTitle>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">{game.game_code}</p>
                      </div>
                      <Badge className={PRIORITY_STYLES[game.priority] || PRIORITY_STYLES.P3}>
                        {game.priority}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col gap-3">
                    <p className="text-xs text-slate-500 line-clamp-2 flex-1">
                      {game.description || '-'}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono">{game.question_type}</span>
                      <span>·</span>
                      <span>문제 {qCount}개</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {['초등', '중등', '고등', '수능'].map((tag) => (
                        <span key={tag} className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={enabled}
                          onCheckedChange={(v) => handleToggle(game, v)}
                          disabled={toggling === game.game_code}
                        />
                        <span className="text-xs text-slate-500">{enabled ? '사용' : '미사용'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setManageGame(game)}>
                          <BookOpen className="w-3.5 h-3.5" /> 문제
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          disabled={!enabled || qCount === 0}
                          onClick={() => navigate(`/academy/games/play/${game.game_code}`)}
                        >
                          <Play className="w-3.5 h-3.5" /> 실행
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      <QuestionManageDialog game={manageGame} onClose={() => setManageGame(null)} onChanged={load} />
    </div>
  );
}