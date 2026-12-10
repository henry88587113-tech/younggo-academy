import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, BarChart3 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { analytics_getClassDetail } from '@/lib/academyAnalytics';
import { gameCatalog_list } from '@/lib/academyLearning';
import StudentActivityTable from '@/components/academy/analytics/StudentActivityTable';

const DATE_FILTERS = [
  { value: 'ALL', label: '전체 기간' },
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
];

/**
 * ClassAnalyticsDetail
 * /academy/analytics/classes/:classId
 * 반별 상세 통계 (반 정보 + 반 요약 + 학생별 활동).
 * class_id는 서버에서 academy 소속 검증 후 반환.
 */
export default function ClassAnalyticsDetail() {
  const { classId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const [games, setGames] = useState([]);
  const [dateFilter, setDateFilter] = useState('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');

  useEffect(() => {
    (async () => {
      const res = await gameCatalog_list();
      if (res.success) setGames(res.data.games || []);
    })();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await analytics_getClassDetail({
      class_id: classId,
      date_filter: dateFilter,
      game_code: gameFilter === 'ALL' ? null : gameFilter,
    });
    if (res.success) {
      setData(res.data);
    } else {
      setError(res.error_message || '반 통계를 불러올 수 없습니다.');
    }
    setLoading(false);
  }, [classId, dateFilter, gameFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      {/* Back + Title */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/academy/analytics')}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">반별 상세 통계</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 반별 학습 현황 (읽기 전용)</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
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
      ) : !data?.has_data ? (
        <Card className="border-slate-200">
          <CardContent className="p-12 text-center space-y-3">
            <BarChart3 className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-slate-500 font-medium">선택한 기간에 학습 기록이 없습니다.</p>
          </CardContent>
        </Card>
      ) : data ? (
        <>
          {/* Class Info */}
          {data.class_info && (
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <div>
                    <p className="text-xs text-slate-400">반 이름</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {data.class_info.class_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">담당 강사</p>
                    <p className="text-sm text-slate-600">
                      {data.class_info.teacher_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">학생 수</p>
                    <p className="text-sm text-slate-600">{data.class_info.student_count}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">참여 학생</p>
                    <p className="text-sm text-emerald-600">
                      {data.summary.participating_student_count}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Class Summary Cards */}
          {data.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <SummaryCard label="총 플레이" value={data.summary.total_plays} />
              <SummaryCard label="총 문제" value={data.summary.total_questions} />
              <SummaryCard label="총 정답" value={data.summary.total_correct} color="green" />
              <SummaryCard label="총 오답" value={data.summary.total_wrong} color="red" />
              <SummaryCard
                label="정확도"
                value={`${data.summary.overall_accuracy}%`}
                color="blue"
              />
              <SummaryCard
                label="학습시간"
                value={formatDuration(data.summary.total_learning_time)}
                color="amber"
              />
            </div>
          )}

          {/* Student Activity (no pagination, class-scoped) */}
          <StudentActivityTable
            students={data.students}
            pagination={{ page: 1, total: data.students.length, total_pages: 1 }}
            loading={false}
            error={null}
            onPageChange={() => {}}
          />
        </>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value, color }) {
  const colors = {
    green: 'text-green-600 bg-green-50',
    red: 'text-red-600 bg-red-50',
    blue: 'text-blue-600 bg-blue-50',
    amber: 'text-amber-600 bg-amber-50',
    default: 'text-slate-700 bg-slate-50',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`text-lg font-bold mt-0.5 ${colors[color]?.split(' ')[0] || 'text-slate-900'}`}>
        {value}
      </p>
    </div>
  );
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '0분';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분`;
  return `${seconds}초`;
}