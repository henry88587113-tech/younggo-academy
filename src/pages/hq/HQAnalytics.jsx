import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, BarChart3 } from 'lucide-react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { base44 } from '@/api/base44Client';
import { useSelectedAcademy } from '@/contexts/SelectedAcademyContext';
import { hq_getAnalyticsOverview } from '@/lib/hqAnalytics';
import { gameCatalog_list } from '@/lib/academyLearning';
import HQAnalyticsSummary from '@/components/hq/analytics/HQAnalyticsSummary';
import HQAcademyTable from '@/components/hq/analytics/HQAcademyTable';
import HQGameBreakdownTable from '@/components/hq/analytics/HQGameBreakdownTable';
import HQDailyTrendChart from '@/components/hq/analytics/HQDailyTrendChart';

const DATE_FILTERS = [
  { value: 'ALL', label: '전체 기간' },
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
];

/**
 * HQAnalytics
 * /hq/analytics
 * HQ 관리자용 전체 학원 학습통계 (READ ONLY).
 * 서버에서 resolveHQ 검증 후 전체 tenant 통계 집계 (N+1 방지).
 */
export default function HQAnalytics() {
  const { selectedAcademy } = useSelectedAcademy();

  const [academyFilter, setAcademyFilter] = useState(selectedAcademy?.id || 'ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [academies, setAcademies] = useState([]);
  const [games, setGames] = useState([]);

  // Load academy list for filter dropdown
  useEffect(() => {
    base44.entities.Academy.list('-created_date', 500)
      .then((data) => setAcademies(data || []))
      .catch(() => {});
  }, []);

  // Load game catalog for filter
  useEffect(() => {
    (async () => {
      const res = await gameCatalog_list();
      if (res.success) setGames(res.data.games || []);
    })();
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await hq_getAnalyticsOverview({
      academy_id: academyFilter !== 'ALL' ? academyFilter : null,
      date_filter: dateFilter,
      game_code: gameFilter !== 'ALL' ? gameFilter : null,
    });
    if (res.success) {
      setOverview(res.data);
    } else {
      setError(res.error_message || '통계를 불러올 수 없습니다.');
      setOverview(null);
    }
    setLoading(false);
  }, [academyFilter, dateFilter, gameFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">통계</h1>
        <p className="text-sm text-slate-500 mt-0.5">전체 학원의 학습 현황을 조회합니다.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={academyFilter} onValueChange={setAcademyFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="전체 학원" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체 학원</SelectItem>
            {academies.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.academy_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={dateFilter} onValueChange={setDateFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={gameFilter} onValueChange={setGameFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="전체 게임" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체 게임</SelectItem>
            {games.map((g) => (
              <SelectItem key={g.game_code} value={g.game_code}>
                {g.game_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Loading / Error / Empty / Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <Card className="border-red-200">
          <CardContent className="p-6 text-center">
            <p className="text-red-500 text-sm">{error}</p>
          </CardContent>
        </Card>
      ) : !overview?.has_data ? (
        <Card className="border-slate-200">
          <CardContent className="p-12 text-center space-y-3">
            <BarChart3 className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-slate-500 font-medium">아직 학습 데이터가 없습니다.</p>
            <p className="text-xs text-slate-400">기간이나 필터를 변경해 보세요.</p>
          </CardContent>
        </Card>
      ) : overview ? (
        <>
          {/* Summary Cards */}
          <HQAnalyticsSummary summary={overview.summary} />

          {/* Academy Table + Game Breakdown */}
          <div className="grid lg:grid-cols-2 gap-4">
            <HQAcademyTable academySummary={overview.academy_summary} />
            <HQGameBreakdownTable gameBreakdown={overview.game_breakdown} />
          </div>

          {/* Daily Trend */}
          <HQDailyTrendChart dailyTrend={overview.daily_trend} />
        </>
      ) : null}
    </div>
  );
}