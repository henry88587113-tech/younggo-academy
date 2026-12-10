import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, AlertCircle, Gamepad2, CalendarCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { getStudentTodayAttendance } from '@/lib/studentLearning';

/**
 * StudentTodayLearning
 * 오늘의 필수 학습 + 출석 진행 상태를 표시하는 Student Home embed 컴포넌트.
 * 모든 데이터는 attendance_getStudentToday 응답을 그대로 사용하며,
 * Frontend에서 GameResult / Question / AttendanceRecord를 직접 조회하지 않는다.
 */

const STATUS_LABEL = {
  PENDING: '학습 전',
  IN_PROGRESS: '학습 중',
  PRESENT_AUTO: '출석 완료',
  PRESENT_MANUAL: '출석 인정',
  EXCUSED: '공결',
  ABSENT: '결석',
  NO_REQUIREMENT: '오늘 필수 학습 없음',
};

const STATUS_BADGE_CLASS = {
  PENDING: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-600',
  PRESENT_AUTO: 'bg-emerald-50 text-emerald-600',
  PRESENT_MANUAL: 'bg-violet-50 text-violet-600',
  EXCUSED: 'bg-amber-50 text-amber-600',
  ABSENT: 'bg-rose-50 text-rose-600',
  NO_REQUIREMENT: 'bg-slate-100 text-slate-500',
};

function formatDueAt(dueAt) {
  if (!dueAt) return null;
  try {
    const d = new Date(dueAt);
    if (isNaN(d.getTime())) return null;
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `마감 ${hh}:${mm}`;
  } catch (e) {
    return null;
  }
}

export default function StudentTodayLearning() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      const res = await getStudentTodayAttendance();
      if (cancelled) return;
      if (res && res.success === false) {
        setError(true);
      } else if (res && res.ok) {
        setData(res);
      } else {
        setError(true);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // --- Loading skeleton ---
  if (loading) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-28 bg-slate-100 rounded animate-pulse" />
            <div className="h-6 w-20 bg-slate-100 rounded-full animate-pulse" />
          </div>
          <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
          <div className="space-y-2 pt-2">
            <div className="h-16 w-full bg-slate-50 rounded-lg animate-pulse" />
            <div className="h-16 w-full bg-slate-50 rounded-lg animate-pulse" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // --- Error state ---
  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">
                오늘의 학습을 불러오지 못했어요.
              </p>
              <p className="text-xs text-slate-400 mt-1">잠시 후 다시 확인해주세요.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const attendance = data?.attendance || {};
  const assignments = Array.isArray(data?.assignments) ? data.assignments : [];
  const outcome = attendance.outcome;
  const status = attendance.status || (outcome === 'NO_REQUIREMENT' ? 'NO_REQUIREMENT' : 'PENDING');
  const required = attendance.required_item_count ?? 0;
  const completed = attendance.completed_item_count ?? 0;
  const statusLabel = STATUS_LABEL[status] || status;
  const statusBadgeClass = STATUS_BADGE_CLASS[status] || 'bg-slate-100 text-slate-600';
  const progressPct = required > 0 ? Math.min(100, Math.round((completed / required) * 100)) : 0;

  // --- NO_REQUIREMENT ---
  if (outcome === 'NO_REQUIREMENT' || status === 'NO_REQUIREMENT') {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">오늘의 학습</h2>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusBadgeClass}`}>
                  {statusLabel}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                오늘은 필수 학습이 없어요. 원하는 게임으로 자유롭게 복습해보세요.
              </p>
            </div>
          </div>
          <Link
            to="/student/games"
            className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            <Gamepad2 className="w-4 h-4" />
            게임 둘러보기
          </Link>
        </CardContent>
      </Card>
    );
  }

  // --- EVALUATED ---
  return (
    <Card>
      <CardContent className="p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">오늘의 학습</h2>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusBadgeClass}`}>
              {statusLabel}
            </span>
          </div>
          <div className="text-xs text-slate-400">{data?.date}</div>
        </div>

        {/* Progress summary */}
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <p className="text-sm text-slate-500">필수 학습</p>
            <p className="text-sm font-semibold text-slate-900">
              {completed} / {required} 완료
            </p>
          </div>
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Assignments */}
        {assignments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center">
            <p className="text-sm text-slate-400">표시할 과제가 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {assignments.map((a) => {
              const items = Array.isArray(a.items) ? a.items : [];
              const dueLabel = formatDueAt(a.due_at);
              return (
                <div key={a.id} className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50">
                    <p className="text-sm font-semibold text-slate-800 truncate">
                      {a.title || '오늘의 학습'}
                    </p>
                    {dueLabel && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 shrink-0">
                        <Clock className="w-3 h-3" />
                        {dueLabel}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {items.map((item, idx) => {
                      const gameName = item.game_name || item.game_code || '학습';
                      const itemRequired = item.required_count ?? 0;
                      const itemCompleted = item.completed_count ?? 0;
                      const isDone = item.completed === true;
                      const hasAccuracy =
                        item.min_accuracy_percent !== null &&
                        item.min_accuracy_percent !== undefined;
                      return (
                        <div
                          key={(item.game_code || '') + idx}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-800 truncate">
                              {gameName}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-slate-500">
                                {itemCompleted} / {itemRequired}
                              </span>
                              {hasAccuracy && (
                                <span className="text-xs text-slate-400">
                                  정확도 {item.min_accuracy_percent}% 이상
                                </span>
                              )}
                            </div>
                          </div>
                          {isDone ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 shrink-0">
                              <Check className="w-4 h-4" />
                              완료
                            </span>
                          ) : (
                            <Link
                              to={`/student/games/${item.game_code}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 shrink-0"
                            >
                              학습하기
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}