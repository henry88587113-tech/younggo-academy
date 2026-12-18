import React, { useState, useEffect, useCallback } from 'react';
import { Trophy, Crown, Medal, Clock, Target, Gamepad2, Users, Layers } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { base44 } from '@/api/base44Client';
import {
  ranking_getAcademyLeaderboard,
  ranking_getClassLeaderboard,
  ranking_getGameLeaderboard,
  ranking_getEscapeLeaderboard,
} from '@/lib/ranking';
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
  { value: 'CLASS', label: '반별', icon: Layers },
  { value: 'GAME', label: '게임별', icon: Gamepad2 },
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

function formatLastAt(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}.${dd} ${hh}:${mi}`;
}

export default function AcademyRanking() {
  const [period, setPeriod] = useState('WEEKLY');
  const [scope, setScope] = useState('ACADEMY');
  const [classId, setClassId] = useState('');
  const [gameCode, setGameCode] = useState('');
  const [escapeCourse, setEscapeCourse] = useState(ESCAPE_COURSE_ALL);
  const [classes, setClasses] = useState([]);
  const [games, setGames] = useState([]);
  const [rawData, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const reqKey = `${scope}|${period}|${escapeCourse}|${classId}|${gameCode}`;

  useEffect(() => {
    (async () => {
      try {
        const [classRes, gameRes] = await Promise.all([
          base44.functions.invoke('class_listMyAcademy', {}),
          base44.functions.invoke('gameCatalog_list', {}),
        ]);
        setClasses(classRes?.data?.classes || []);
        setGames(gameRes?.data?.games || []);
      } catch (e) {
        /* ignore */
      }
    })();
  }, []);

  const fetchData = useCallback(async () => {
    if (scope === 'CLASS' && !classId) {
      setData(null);
      return;
    }
    if (scope === 'GAME' && !gameCode) {
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    // 탭·필터를 바꾸면 이전 탭의 데이터(다른 필드 모양)를 그리다 죽지 않게 비워 둔다
    setData(null);
    try {
      let res;
      if (scope === 'ACADEMY') {
        res = await ranking_getAcademyLeaderboard({ period });
      } else if (scope === 'CLASS') {
        res = await ranking_getClassLeaderboard({ period, class_id: classId });
      } else if (scope === 'GAME') {
        res = await ranking_getGameLeaderboard({ period, game_code: gameCode });
      } else {
        // 🔑 방탈랭킹 — 방탈출 전용 기록(EscapeRecord)만 집계
        res = await ranking_getEscapeLeaderboard({ period, course: escapeCourse });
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
  }, [period, scope, classId, gameCode, escapeCourse, reqKey]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const data = rawData && rawData.__key === reqKey ? rawData : null;
  const leaderboard = data?.leaderboard || [];
  const needSelector = scope === 'CLASS' || scope === 'GAME';
  const isEscape = scope === 'ESCAPE';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-500" />
          랭킹
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          학원 내부 학생 랭킹 (읽기 전용)
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Scope tabs */}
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

            {/* Class selector */}
            {scope === 'CLASS' && (
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="반 선택" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.class_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Game selector */}
            {scope === 'GAME' && (
              <Select value={gameCode} onValueChange={setGameCode}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="게임 선택" />
                </SelectTrigger>
                <SelectContent>
                  {games.map((g) => (
                    <SelectItem key={g.game_code} value={g.game_code}>
                      {g.game_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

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

            {/* Period */}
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

      {/* Leaderboard */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between gap-2">
            <span>
              {scope === 'ACADEMY' && '학원 전체 랭킹'}
              {scope === 'CLASS' && (data?.class_info?.class_name || '반별 랭킹')}
              {scope === 'GAME' && (data?.game_info?.game_name || '게임별 랭킹')}
              {isEscape && `🔑 방탈출 랭킹 · ${escapeCourseTitle(escapeCourse)}`}
            </span>
            {data && (
              <span className="text-sm font-normal text-slate-500">
                참여 {data.total_count ?? data.total_participants ?? 0}명
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="py-12 text-center text-sm text-red-500">{error}</div>
          ) : isEscape ? (
            <>
              <p className="mb-3 rounded-lg bg-indigo-50 px-3 py-2 text-[11.5px] font-medium text-indigo-700">
                방탈출 완주 기록만 모은 전용 랭킹입니다 · <b>최단 탈출 시간이 빠른 순</b> · 일반 게임 누적 랭킹과 따로 집계됩니다
              </p>
              {leaderboard.length === 0 ? (
                <div className="py-16 text-center" data-testid="escape-ranking-empty">
                  <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm text-slate-500">방탈출 완주 기록이 없습니다.</p>
                  <p className="text-xs text-slate-400 mt-1">
                    선택한 기간·코스에 방탈출을 완료한 학생이 없습니다.
                  </p>
                </div>
              ) : (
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
                        <th className="text-right py-2 px-3 font-medium hidden lg:table-cell">마지막 탈출</th>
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
                            className="border-b border-slate-100 hover:bg-slate-50"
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
                            <td className="text-right py-3 px-3 hidden lg:table-cell text-xs text-slate-500 tabular-nums">
                              {formatLastAt(row.last_completed_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : !needSelector || (scope === 'CLASS' && classId) || (scope === 'GAME' && gameCode) ? (
            leaderboard.length === 0 ? (
              <div className="py-16 text-center">
                <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-sm text-slate-500">랭킹 데이터가 없습니다.</p>
                <p className="text-xs text-slate-400 mt-1">
                  선택한 기간에 학습 기록이 있는 학생이 없습니다.
                </p>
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
                      <th className="text-right py-2 px-3 font-medium hidden lg:table-cell">학습시간</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => {
                      const badge = rankBadge(row.rank);
                      return (
                        <tr
                          key={row.student_id}
                          className="border-b border-slate-100 hover:bg-slate-50"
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
                          <td className="text-right py-3 px-3 hidden lg:table-cell text-slate-600">
                            {formatDuration(row.total_learning_time)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm text-slate-500">
                {scope === 'CLASS' ? '반을 선택해주세요.' : '게임을 선택해주세요.'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
