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
import { ranking_getMyRank, ranking_getEscapeMyRank } from '@/lib/ranking';
import { useStudentPlay } from '@/contexts/StudentPlayContext';
import { ESCAPE_COURSES, formatEscapeKorean } from '@/lib/escapeMaze';
import { ESCAPE_COURSE_ALL, escapeCourseTitle } from '@/lib/escapeRanking';

const PERIODS = [
  { value: 'DAILY', label: '오늘' },
  { value: 'WEEKLY', label: '주간' },
  { value: 'MONTHLY', label: '월간' },
  { value: 'ALL_TIME', label: '전체' },
];

const SCOPES = [
  { value: 'ACADEMY', label: '학원 전체', icon: Users },
  { value: 'CLASS', label: '내 반', icon: Layers },
  // 🔑 방탈랭킹 — 방탈출 완주 기록만 모은 전용 랭킹 (일반 게임 누적 랭킹과 분리)
  { value: 'ESCAPE', label: '🔑 방탈랭킹' },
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
  const [escapeCourse, setEscapeCourse] = useState(ESCAPE_COURSE_ALL);
  const [rawData, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isEscape = scope === 'ESCAPE';
  const reqKey = `${scope}|${period}|${escapeCourse}`;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    // 탭·필터를 바꾸면 이전 탭의 데이터(다른 필드 모양)를 그리다 죽지 않게 비워 둔다
    setData(null);
    try {
      let res;
      if (scope === 'ESCAPE') {
        // 🔑 방탈랭킹 — 방탈출 전용 기록(EscapeRecord)만 집계 (학원 전체 기준 · 코스별)
        res = await ranking_getEscapeMyRank({ period, course: escapeCourse, scope: 'ACADEMY' });
      } else {
        res = await ranking_getMyRank({ period, scope });
      }
      if (res?.success) {
        // 응답이 지금 탭·필터의 것일 때만 그린다 — 탭을 바꾼 직후 이전 탭 데이터(다른 필드 모양)로 죽지 않게
        setData({ ...res.data, __key: reqKey });
      } else {
        setError(res?.error_message || '랭킹 조회에 실패했습니다.');
      }
    } catch (e) {
      setError(e?.message || '랭킹 조회에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [period, scope, escapeCourse, reqKey]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const data = rawData && rawData.__key === reqKey ? rawData : null;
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
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {SCOPES.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.value}
                    data-testid={`ranking-scope-${s.value}`}
                    onClick={() => setScope(s.value)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      scope === s.value
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {Icon ? <Icon className="w-4 h-4" /> : null}
                    {s.label}
                  </button>
                );
              })}
            </div>

            {/* 🔑 방탈랭킹 코스 selector */}
            {isEscape && (
              <Select value={escapeCourse} onValueChange={setEscapeCourse}>
                <SelectTrigger className="w-36" data-testid="ranking-escape-course">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ESCAPE_COURSE_ALL}>전체 코스</SelectItem>
                  {ESCAPE_COURSES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.id} 코스
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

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
          <CardContent className="pt-6" data-testid="ranking-my-card">
            <div className="flex items-center justify-between gap-3 flex-wrap">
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
                  <p className="text-xs text-slate-500">{isEscape ? '나의 방탈 순위' : '나의 순위'}</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {myRank}위{' '}
                    <span className="text-sm font-normal text-slate-400">
                      / {totalParticipants}명
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {isEscape
                      ? `🔑 방탈출 랭킹 · ${escapeCourseTitle(escapeCourse)}`
                      : scope === 'CLASS' ? `내 반 (${class_name || '-'})` : '학원 전체'}
                  </p>
                </div>
              </div>
              {isEscape ? (
                <div className="text-right">
                  <p className="text-xs text-slate-500">최단 탈출 시간</p>
                  <p className="text-2xl font-bold text-indigo-700 inline-flex items-center gap-1">
                    <Clock className="w-5 h-5" />
                    {formatEscapeKorean(myEntry.best_ms)}
                  </p>
                  <div className="flex gap-3 mt-2 text-xs justify-end">
                    <span className="text-slate-500">
                      최고 점수{' '}
                      <span className="font-semibold text-slate-800">
                        {Number(myEntry.best_score || 0).toLocaleString()}점
                      </span>
                    </span>
                    <span className="text-slate-500">
                      탈출{' '}
                      <span className="font-semibold text-slate-800">{myEntry.escape_count}회</span>
                    </span>
                  </div>
                </div>
              ) : (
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
              )}
            </div>
          </CardContent>
        </Card>
      ) : data && !data.has_data ? (
        <Card>
          <CardContent className="py-12 text-center" data-testid={isEscape ? 'escape-ranking-empty' : undefined}>
            <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">
              {data.message || '랭킹 데이터가 없습니다.'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isEscape
                ? '방탈출을 완료하면 방탈랭킹에 내 최단 탈출 기록이 남습니다.'
                : '게임을 플레이하면 랭킹에 참여할 수 있습니다.'}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* Leaderboard */}
      {!error && leaderboard.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between gap-2">
              <span>
                {isEscape
                  ? `🔑 방탈출 Top 20 · ${escapeCourseTitle(escapeCourse)}`
                  : 'Top 20'}
              </span>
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
            ) : isEscape ? (
              <>
                <p className="mb-3 rounded-lg bg-indigo-50 px-3 py-2 text-[11.5px] font-medium text-indigo-700">
                  방탈출 완주 기록만 모은 전용 랭킹입니다 · <b>최단 탈출 시간이 빠른 순</b>
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" data-testid="escape-ranking-table">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="text-center py-2 px-3 font-medium">순위</th>
                        <th className="text-left py-2 px-3 font-medium">학생</th>
                        <th className="text-left py-2 px-3 font-medium hidden sm:table-cell">반</th>
                        <th className="text-right py-2 px-3 font-medium">최단 탈출 시간</th>
                        <th className="text-right py-2 px-3 font-medium">최고 점수</th>
                        <th className="text-right py-2 px-3 font-medium">탈출 횟수</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row) => {
                        const badge = rankBadge(row.rank);
                        return (
                          <tr
                            key={row.student_id}
                            data-testid="escape-ranking-row"
                            data-student-id={row.student_id}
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
                              <span className="inline-flex items-center gap-1 font-bold text-indigo-700 tabular-nums">
                                <Clock className="w-3.5 h-3.5" />
                                {formatEscapeKorean(row.best_ms)}
                              </span>
                            </td>
                            <td className="text-right py-3 px-3 font-semibold text-slate-900 tabular-nums">
                              {Number(row.best_score || 0).toLocaleString()}점
                            </td>
                            <td className="text-right py-3 px-3 text-slate-600 tabular-nums">
                              {row.escape_count}회
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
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
