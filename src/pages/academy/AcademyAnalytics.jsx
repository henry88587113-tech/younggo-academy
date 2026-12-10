import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, BarChart3 } from 'lucide-react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import {
  analytics_getAcademyOverview,
  analytics_getStudentActivity,
} from '@/lib/academyAnalytics';
import { gameCatalog_list } from '@/lib/academyLearning';
import AnalyticsSummary from '@/components/academy/analytics/AnalyticsSummary';
import ClassSummaryTable from '@/components/academy/analytics/ClassSummaryTable';
import GameBreakdownTable from '@/components/academy/analytics/GameBreakdownTable';
import DailyTrendChart from '@/components/academy/analytics/DailyTrendChart';
import StudentActivityTable from '@/components/academy/analytics/StudentActivityTable';

const DATE_FILTERS = [
  { value: 'ALL', label: '전체 기간' },
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
];
const STUDENT_PAGE_SIZE = 20;

/**
 * AcademyAnalytics
 * /academy/analytics
 * 학원 관리자용 학습통계 (READ ONLY).
 * 서버에서 academy 단위로 집계 후 반환 (N+1 방지).
 */
export default function AcademyAnalytics() {
  const navigate = useNavigate();

  const [dateFilter, setDateFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');

  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState(null);

  const [students, setStudents] = useState([]);
  const [studentPagination, setStudentPagination] = useState({ page: 1, total: 0, total_pages: 0 });
  const [studentLoading, setStudentLoading] = useState(true);
  const [studentError, setStudentError] = useState(null);
  const [studentPage, setStudentPage] = useState(1);

  const [games, setGames] = useState([]);

  // Load game catalog for filter
  useEffect(() => {
    (async () => {
      const res = await gameCatalog_list();
      if (res.success) setGames(res.data.games || []);
    })();
  }, []);

  // Load overview
  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    const res = await analytics_getAcademyOverview({
      date_filter: dateFilter,
      class_id: classFilter === 'ALL' ? null : classFilter,
      game_code: gameFilter === 'ALL' ? null : gameFilter,
    });
    if (res.success) {
      setOverview(res.data);
    } else {
      setOverviewError(res.error_message || '통계를 불러올 수 없습니다.');
    }
    setOverviewLoading(false);
  }, [dateFilter, classFilter, gameFilter]);

  // Load student activity
  const loadStudents = useCallback(async () => {
    setStudentLoading(true);
    setStudentError(null);
    const res = await analytics_getStudentActivity({
      date_filter: dateFilter,
      class_id: classFilter === 'ALL' ? null : classFilter,
      game_code: gameFilter === 'ALL' ? null : gameFilter,
      page: studentPage,
      page_size: STUDENT_PAGE_SIZE,
    });
    if (res.success) {
      setStudents(res.data.students);
      setStudentPagination(res.data.pagination);
    } else {
      setStudentError(res.error_message || '학생 활동을 불러올 수 없습니다.');
    }
    setStudentLoading(false);
  }, [dateFilter, classFilter, gameFilter, studentPage]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Reset student page when filters change
  const handleFilterChange = (setter) => (v) => {
    setter(v);
    setStudentPage(1);
  };

  // Build class filter options from overview class_summary
  const classOptions = overview?.class_summary
    ?.filter((c) => c.class_id !== null)
    .map((c) => ({ value: c.class_id, label: c.class_name })) || [];

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900">학습통계</h1>
        <p className="text-sm text-slate-500 mt-0.5">학원 학습 현황 통계 (읽기 전용)</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={dateFilter} onValueChange={handleFilterChange(setDateFilter)}>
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

        <Select value={classFilter} onValueChange={handleFilterChange(setClassFilter)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체 반</SelectItem>
            {classOptions.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={gameFilter} onValueChange={handleFilterChange(setGameFilter)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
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

      {/* Overview Loading / Error */}
      {overviewLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : overviewError ? (
        <Card className="border-red-200">
          <CardContent className="p-6 text-center">
            <p className="text-red-500 text-sm">{overviewError}</p>
          </CardContent>
        </Card>
      ) : !overview?.has_data ? (
        <Card className="border-slate-200">
          <CardContent className="p-12 text-center space-y-3">
            <BarChart3 className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-slate-500 font-medium">선택한 기간에 학습 기록이 없습니다.</p>
            <p className="text-xs text-slate-400">기간이나 필터를 변경해 보세요.</p>
          </CardContent>
        </Card>
      ) : overview ? (
        <>
          {/* Summary Cards */}
          <AnalyticsSummary summary={overview.summary} />

          {/* Class Summary + Game Breakdown */}
          <div className="grid lg:grid-cols-2 gap-4">
            <ClassSummaryTable
              classSummary={overview.class_summary}
              onClassClick={(classId) =>
                navigate(`/academy/analytics/classes/${classId}`)
              }
            />
            <GameBreakdownTable gameBreakdown={overview.game_breakdown} />
          </div>

          {/* Daily Trend */}
          <DailyTrendChart dailyTrend={overview.daily_trend} />

          {/* Student Activity */}
          <StudentActivityTable
            students={students}
            pagination={studentPagination}
            loading={studentLoading}
            error={studentError}
            onPageChange={setStudentPage}
          />
        </>
      ) : null}
    </div>
  );
}