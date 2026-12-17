import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Play, Loader2, Sparkles, Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { gameCatalog_list, gameConfig_list, question_list, question_stats, gameConfig_setEnabled } from '@/lib/academyQuestions';
import QuestionManageDialog from '@/components/academy/games/QuestionManageDialog';
import AiTutorPanel from '@/components/tutor/AiTutorPanel';
import useAiTutorSetting from '@/hooks/useAiTutorSetting';
import { setAiTutorEnabled } from '@/lib/aiTutor';
import { useCurrentAcademy } from '@/contexts/CurrentAcademyContext';
import UsageGuideButton from '@/components/help/UsageGuide';
import { LEVEL_TAGS, LEVEL_META } from '@/data/questionBank/levels.js';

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
  const { academy_id, academy_name, primary_color } = useCurrentAcademy();
  const aiTutorEnabled = useAiTutorSetting(academy_id);
  const [tutorPreviewOpen, setTutorPreviewOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [counts, setCounts] = useState({ byGame: {}, byGameLevel: {}, active_total: 0 });
  const [manageGame, setManageGame] = useState(null);
  const [toggling, setToggling] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [gRes, cRes, sRes, qRes] = await Promise.all([
      gameCatalog_list(),
      gameConfig_list(),
      question_stats(),
      question_list({ page_size: 500 }),
    ]);
    let gamesList = [];
    let configsList = [];
    if (gRes.success) gamesList = gRes.data.games;
    if (cRes.success) configsList = cRes.data.configs;
    setGames(gamesList);
    setConfigs(configsList);
    if (sRes?.success) {
      setCounts({
        byGame: sRes.data.byGame || {},
        byGameLevel: sRes.data.byGameLevel || {},
        active_total: sRes.data.active_total || 0,
      });
    } else if (qRes?.success) {
      // 통계 함수를 못 쓰는 환경(구버전) 폴백
      const c = {};
      const gl = {};
      (qRes.data.questions || []).forEach((q) => {
        c[q.game_code] = (c[q.game_code] || 0) + 1;
        if (!gl[q.game_code]) gl[q.game_code] = {};
        gl[q.game_code][q.level_tag] = (gl[q.game_code][q.level_tag] || 0) + 1;
      });
      setCounts({ byGame: c, byGameLevel: gl, active_total: qRes.data.total || 0 });
    }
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">게임관리</h1>
          <p className="text-sm text-slate-500 mt-1">
            게임 카탈로그, 학원별 사용 설정, 문제 관리, 프리미엄 기능 · 현재 사용 중인 문제 <b className="text-slate-700">{counts.active_total.toLocaleString()}개</b>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <UsageGuideButton guideId="games" testId="games-usage-guide" />
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate('/academy/theme')} data-testid="go-game-theme">
            🎨 게임 UI 테마
          </Button>
        </div>
      </div>

      {/* 학원이 올린 문제로 게임·방탈출 출제 (2026-12-16) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3" data-testid="academy-games-upload-banner">
        <div className="min-w-0">
          <p className="text-sm font-bold text-emerald-900">우리 학원 문제로 게임·방탈출 출제</p>
          <p className="mt-0.5 text-xs leading-relaxed text-emerald-800/70">
            엑셀·CSV·붙여넣기로 문제를 올리면 18종 학습게임과 미로 방탈출에서 <b>‘우리 학원 업로드 문제’</b>로 바로 나옵니다.
          </p>
        </div>
        <Button size="sm" className="shrink-0 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => navigate('/academy/question-upload')}>
          <BookOpen className="h-4 w-4" /> 문제 업로드
        </Button>
      </div>

      {/* 수업 대결방 — 오늘 배운 단원/레벨로 1클릭, 16:9 실시간 중계화면 (2026-12-17) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 px-4 py-3" data-testid="academy-games-battle-banner">
        <div className="min-w-0">
          <p className="text-sm font-bold text-indigo-900">오늘 배운 단원으로 수업 대결방</p>
          <p className="mt-0.5 text-xs leading-relaxed text-indigo-900/70">
            단원(한국어) 또는 레벨(영어)을 고르고 1클릭 → <b>학생 입장 링크·QR</b>과 <b>Zoom 공유용 16:9 중계화면</b>이 함께 열립니다.
          </p>
        </div>
        <Button size="sm" className="shrink-0 gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700" onClick={() => navigate('/academy/battle')} data-testid="go-class-battle">
          🎮 수업 대결방 열기
        </Button>
      </div>

      {/* 프리미엄 기능: AI 아바타 튜터 ON/OFF + 미리보기 */}
      <div
        className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-violet-50 p-5"
        data-testid="academy-ai-tutor-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xl text-white">🎙️</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-base font-bold text-slate-900">프리미엄 기능: AI 아바타 튜터</h2>
                <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100">프리미엄</Badge>
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">기본 포함</Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                3D 아바타 Ava와 영어 회화 + 문법 즉시 교정. 켜면 <b>학생 메뉴</b>와 <b>학원 공개 사이트 체험</b>에 바로 나타납니다.
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600">
                <Sparkles className="h-3 w-3" />
                {aiTutorEnabled ? '지금 학생에게 공개 중' : '꺼짐 — 학생 메뉴·공개 사이트 체험에서 숨겨집니다'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch
                checked={aiTutorEnabled}
                onCheckedChange={(v) => {
                  setAiTutorEnabled(academy_id, v);
                  toast({ title: v ? 'AI 아바타 튜터 ON' : 'AI 아바타 튜터 OFF', description: v ? '학생 메뉴와 학원 홈페이지 체험에 표시됩니다.' : '학생·방문자 화면에서 숨겨집니다.' });
                }}
                aria-label="AI 아바타 튜터 사용 여부"
              />
              <span className="text-xs font-semibold text-slate-600">{aiTutorEnabled ? 'ON' : 'OFF'}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => setTutorPreviewOpen(true)}>
              <Mic className="h-3.5 w-3.5" /> 미리보기
            </Button>
          </div>
        </div>
      </div>

      {Object.entries(categories).map(([cat, catGames]) => (
        <div key={cat}>
          <h2 className="text-sm font-semibold text-slate-500 mb-3">
            {CATEGORY_LABELS[cat] || cat}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catGames.map((game) => {
              const enabled = isEnabled(game);
              const qCount = counts.byGame[game.game_code] || 0;
              const levelCounts = counts.byGameLevel[game.game_code] || {};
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
                      {LEVEL_TAGS.map((tag) => (
                        <span
                          key={tag}
                          title={`${LEVEL_META[tag].label} ${levelCounts[tag] || 0}문제`}
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            levelCounts[tag] ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-slate-300'
                          }`}
                        >
                          {tag} {levelCounts[tag] || 0}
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

      <Dialog open={tutorPreviewOpen} onOpenChange={setTutorPreviewOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-4 sm:max-w-5xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="text-lg">🎙️</span>
              {academy_name || '학원'} · AI 아바타 튜터 미리보기
            </DialogTitle>
          </DialogHeader>
          <AiTutorPanel variant="preview" academyName={academy_name} primaryColor={primary_color || '#2563EB'} />
        </DialogContent>
      </Dialog>
    </div>
  );
}