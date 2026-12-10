import React, { useEffect, useState } from 'react';
import { hq_getDashboardOverview } from '@/lib/hqDashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Gamepad2, Trophy, TrendingUp, Loader2, AlertCircle } from 'lucide-react';

/**
 * AcademyOperationalSummary
 * 특정 학원의 운영 현황 + 학습 요약을 hq_getDashboardOverview 재사용으로 표시.
 * 새 집계 로직 구현 금지 — 기존 backend 함수만 사용.
 */
export default function AcademyOperationalSummary({ academyId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const res = await hq_getDashboardOverview({ academy_id: academyId });
      if (cancelled) return;
      if (res.success) {
        setData(res.data);
      } else {
        setError(res.error_message || '운영 현황을 불러올 수 없습니다.');
        setData(null);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [academyId]);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200">
        <CardContent className="p-4 flex items-center gap-2 text-sm text-red-500">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const stats = [
    { icon: Users, label: '학생 수', value: data.counts.students, tone: 'slate' },
    { icon: Gamepad2, label: '활성 게임 설정', value: data.counts.active_game_configs, tone: 'indigo' },
    { icon: Trophy, label: '총 학습 결과', value: data.counts.total_game_results, tone: 'blue' },
    { icon: TrendingUp, label: '최근 7일 플레이', value: data.learning_7d.plays, tone: 'purple' },
  ];

  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <div className="space-y-4">
      {/* 운영 현황 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="border-slate-200 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">{s.label}</p>
                    <p className="text-xl font-semibold text-slate-900 mt-0.5">{s.value}</p>
                  </div>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tones[s.tone]}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 학습 요약 */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-500" />
            최근 7일 학습 현황
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="text-sm text-slate-500">참여 학생 수</span>
            <span className="text-sm font-semibold text-slate-900">
              {data.learning_7d.participating_students}명
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="text-sm text-slate-500">평균 정답률</span>
            <span className="text-sm font-semibold text-slate-900">
              {data.learning_7d.plays > 0 ? `${data.learning_7d.avg_accuracy}%` : '-'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-sm text-slate-500">가장 많이 플레이된 게임</span>
            <span className="text-sm font-semibold text-slate-900 text-right">
              {data.learning_7d.top_game
                ? `${data.learning_7d.top_game.game_name} (${data.learning_7d.top_game.plays}회)`
                : '-'}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}