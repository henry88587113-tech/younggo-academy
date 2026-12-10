import React, { useState, useEffect, useCallback } from 'react';
import { Trophy, Crown, Medal, Clock, Target, Users, Layers } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ranking_getMyRank } from '@/lib/ranking';
import { useStudentPlay } from '@/contexts/StudentPlayContext';

const PERIODS = [
  { value: 'DAILY', label: '오늘' },
  { value: 'WEEKLY', label: '주간' },
  { value: 'MONTHLY', label: '월간' },
  { value: 'ALL_TIME', label: '전체' },
];

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '0분';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}초`;
  if (s === 0) return `${m}분`;
  return `${m}분 ${s}초`;
}

function accuracyColor(acc) {
  if (acc >= 80) return 'text-green-600';
  if (acc >= 60) return 'text-blue-600';
  if (acc >= 40) return 'text-amber-600';
  return 'text-red-600';
}

function rankBadge(rank) {
  if (rank === 1) return { icon: Crown, className: 'text-yellow-500' };
  if (rank === 2) return { icon: Medal, className: 'text-gray-400' };
  if (rank === 3) return { icon: Medal, className: 'text-amber-700' };
  return null;
}

export default function StudentRanking() {
  const { class_name } = useStudentPlay();
  const [period, setPeriod] = useState('WEEKLY');
  const [scope, setScope] = useState('ACADEMY');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ranking_getMyRank({ period, scope });
      if (res?.success) {
        setData(res.data);
      } else {
        setError(res?.error_message || '랭킹 조회에 실패했습니다.');
      }
    } catch (e) {
      setError(e?.message || '랭킹 조회에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [period, scope]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const leaderboard = data?.leaderboard || [];
  const myEntry = data?.my_entry;
  const myRank = data?.my_rank;
  const totalParticipants = data?.total_participants || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-500" />
          랭킹
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          학원 내부 랭킹 (읽기 전용)
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setScope('ACADEMY')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  scope === 'ACADEMY'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Users className="w-4 h-4" />
                학원 전체
              </button>
              <button
                onClick={() => setScope('CLASS')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  scope === 'CLASS'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Layers className="w-4 h-4" />
                내 반
              </button>
            </div>

            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* My Rank Card */}
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-red-500">
            {error}
          </CardContent>
        </Card>
      ) : myEntry ? (
        <Card className="border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center">
                  {myRank <= 3 ? (
                    (() => {
                      const badge = rankBadge(myRank);
                      return <badge.icon className={`w-8 h-8 ${badge.className}`} />;
                    })()
                  ) : (
                    <span className="text-2xl font-bold text-slate-700">{myRank}</span>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">나의 순위</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {myRank}위{' '}
                    <span className="text-sm font-normal text-slate-400">
                      / {totalParticipants}명
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {scope === 'CLASS' ? `내 반 (${class_name || '-'})` : '학원 전체'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">랭킹 점수</p>
                <p className="text-2xl font-bold text-amber-600">
                  {myEntry.ranking_score.toLocaleString()}
                </p>
                <div className="flex gap-3 mt-2 text-xs">
                  <span className="text-slate-500">
                    정확도{' '}
                    <span className={`font-semibold ${accuracyColor(myEntry.overall_accuracy)}`}>
                      {myEntry.overall_accuracy}%
                    </span>
                  </span>
                  <span className="text-slate-500">
                    플레이{' '}
                    <span className="font-semibold text-slate-700">{myEntry.total_plays}회</span>
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : data && !data.has_data ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">
              {data.message || '랭킹 데이터가 없습니다.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              게임을 플레이하면 랭킹에 참여할 수 있습니다.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* Leaderboard */}
      {!error && leaderboard.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Top 20</span>
              <span className="text-sm font-normal text-slate-500">
                참여 {totalParticipants}명
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="text-center py-2 px-3 font-medium">순위</th>
                      <th className="text-left py-2 px-3 font-medium">학생</th>
                      <th className="text-left py-2 px-3 font-medium hidden sm:table-cell">반</th>
                      <th className="text-right py-2 px-3 font-medium">랭킹점수</th>
                      <th className="text-right py-2 px-3 font-medium hidden md:table-cell">정확도</th>
                      <th className="text-right py-2 px-3 font-medium hidden md:table-cell">플레이</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => {
                      const badge = rankBadge(row.rank);
                      return (
                        <tr
                          key={row.student_id}
                          className={`border-b border-slate-100 ${
                            row.is_me ? 'bg-amber-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="text-center py-3 px-3">
                            {badge ? (
                              <badge.icon className={`w-5 h-5 mx-auto ${badge.className}`} />
                            ) : (
                              <span className="font-semibold text-slate-700">{row.rank}</span>
                            )}
                          </td>
                          <td className="text-left py-3 px-3">
                            <div className="font-medium text-slate-900">
                              {row.student_name}
                              {row.is_me && (
                                <span className="ml-2 text-xs text-amber-600 font-semibold">
                                  (나)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {row.student_number}
                              {row.nickname ? ` · ${row.nickname}` : ''}
                            </div>
                          </td>
                          <td className="text-left py-3 px-3 hidden sm:table-cell text-slate-600">
                            {row.class_name}
                          </td>
                          <td className="text-right py-3 px-3">
                            <span className="font-bold text-slate-900">
                              {row.ranking_score.toLocaleString()}
                            </span>
                          </td>
                          <td className={`text-right py-3 px-3 hidden md:table-cell font-medium ${accuracyColor(row.overall_accuracy)}`}>
                            {row.overall_accuracy}%
                          </td>
                          <td className="text-right py-3 px-3 hidden md:table-cell text-slate-600">
                            {row.total_plays}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}