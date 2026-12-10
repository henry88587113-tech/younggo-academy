import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, History, Eye } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { StudentStatusBadge } from '@/components/academy/people/PeopleBadges';
import {
  learning_getStudentHistory,
  gameCatalog_list,
} from '@/lib/academyLearning';
import StudentHistorySummary from '@/components/academy/StudentHistorySummary';
import StudentSessionDetailDialog from '@/components/academy/StudentSessionDetailDialog';
import { useGameNames } from '@/lib/gameNames';

const DATE_FILTERS = [
  { value: 'ALL', label: '전체 기간' },
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
];
const PAGE_SIZE = 20;

/**
 * StudentHistory (Academy Admin)
 * /academy/students/:studentId/history
 * 자기 학원 학생의 학습이력 조회 (READ ONLY).
 */
export default function StudentHistory() {
  const { studentId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 0 });
  const [error, setError] = useState(null);

  const [games, setGames] = useState([]);
  const [dateFilter, setDateFilter] = useState('ALL');
  const [gameFilter, setGameFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedSession, setSelectedSession] = useState(null);
  const { nameMap } = useGameNames();

  // Load game catalog for filter
  useEffect(() => {
    (async () => {
      const res = await gameCatalog_list();
      if (res.success) setGames(res.data.games || []);
    })();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await learning_getStudentHistory({
      student_id: studentId,
      page,
      page_size: PAGE_SIZE,
      date_filter: dateFilter,
      game_code: gameFilter === 'ALL' ? null : gameFilter,
    });
    if (res.success) {
      setStudent(res.data.student);
      setSummary(res.data.summary);
      setHistory(res.data.history);
      setPagination(res.data.pagination);
    } else {
      setError(res.error_message || '이력을 불러올 수 없습니다.');
    }
    setLoading(false);
  }, [studentId, page, dateFilter, gameFilter]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset page when filters change
  const handleDateChange = (v) => {
    setDateFilter(v);
    setPage(1);
  };
  const handleGameChange = (v) => {
    setGameFilter(v);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Back + Title */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/academy/students')}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">학생 학습이력</h1>
          <p className="text-sm text-slate-500 mt-0.5">학원 학생 학습 기록 조회 (읽기 전용)</p>
        </div>
      </div>

      {/* Student Profile Header */}
      {student && (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <p className="text-xs text-slate-400">이름</p>
                <p className="text-sm font-semibold text-slate-900">{student.student_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">학생번호</p>
                <p className="text-sm font-mono text-slate-600">{student.student_number || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">닉네임</p>
                <p className="text-sm text-slate-600">{student.nickname || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">반</p>
                <p className="text-sm text-slate-600">{student.class_name || '미배정'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">레벨</p>
                <p className="text-sm text-slate-600">{student.level || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">상태</p>
                <StudentStatusBadge value={student.status} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      {summary && <StudentHistorySummary summary={summary} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select value={dateFilter} onValueChange={handleDateChange}>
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
        <Select value={gameFilter} onValueChange={handleGameChange}>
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

      {/* History List */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : error ? (
            <p className="text-red-500 text-sm text-center py-8">{error}</p>
          ) : history.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <History className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-slate-500">아직 학습 기록이 없습니다.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                      <th className="py-2 px-2 font-medium">날짜</th>
                      <th className="py-2 px-2 font-medium">게임</th>
                      <th className="py-2 px-2 font-medium">점수</th>
                      <th className="py-2 px-2 font-medium">정답</th>
                      <th className="py-2 px-2 font-medium">오답</th>
                      <th className="py-2 px-2 font-medium">전체</th>
                      <th className="py-2 px-2 font-medium">정확도</th>
                      <th className="py-2 px-2 font-medium">학습시간</th>
                      <th className="py-2 px-2 font-medium">상세</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r) => (
                      <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50">
                        <td className="py-2 px-2 text-xs text-slate-500">
                          {r.completed_at
                            ? new Date(r.completed_at).toLocaleString('ko-KR')
                            : r.created_date
                            ? new Date(r.created_date).toLocaleString('ko-KR')
                            : '-'}
                        </td>
                        <td className="py-2 px-2">
                          <div className="font-medium text-slate-900">{nameMap[r.game_code] || r.game_name}</div>
                          <div className="text-xs text-slate-400 font-mono">{r.game_code}</div>
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-900">{r.score}</td>
                        <td className="py-2 px-2 text-green-600">{r.correct_count}</td>
                        <td className="py-2 px-2 text-red-500">{r.wrong_count}</td>
                        <td className="py-2 px-2 text-slate-600">{r.total_questions}</td>
                        <td className="py-2 px-2">
                          <AccuracyBadge value={r.accuracy_percent} />
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {formatDuration(r.duration_seconds)}
                        </td>
                        <td className="py-2 px-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedSession(r.session_id)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            보기
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.total_pages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-400">
                    총 {pagination.total}건 · {pagination.page}/{pagination.total_pages}페이지
                  </p>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      이전
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pagination.page >= pagination.total_pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      다음
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {selectedSession && (
        <StudentSessionDetailDialog
          sessionId={selectedSession}
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  );
}

function AccuracyBadge({ value }) {
  const color =
    value >= 80
      ? 'text-green-600 bg-green-50'
      : value >= 50
      ? 'text-amber-600 bg-amber-50'
      : 'text-red-600 bg-red-50';
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {value}%
    </span>
  );
}

function formatDuration(seconds) {
  if (!seconds || seconds === 0) return '-';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}분 ${s}초`;
  return `${s}초`;
}