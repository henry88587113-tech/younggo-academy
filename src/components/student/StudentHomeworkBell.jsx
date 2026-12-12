import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Gamepad2, Clock, ChevronRight, Loader2, CheckCircle2, Megaphone } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  getStudentHomeworkAlerts,
  ackHomeworkReminders,
  statusMeta,
  formatDueAt,
  formatOverdue,
} from '@/lib/homeworkAlerts';
import { cn } from '@/lib/utils';

/**
 * StudentHomeworkBell
 * 학생 포털 상단 알림 종.
 *  - 게임 숙제 이력을 분석한 "미완료 게임 숙제 N건" 알림
 *  - 클릭 시 그 게임 숙제의 게임으로 바로 이동 (#/student/games/{game_code})
 *  - 원장/관리자가 등록한 선생님 알림(HomeworkReminder)도 함께 표시
 */
export default function StudentHomeworkBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const res = await getStudentHomeworkAlerts();
    if (res && res.ok) {
      setData(res.data);
      setError(false);
    } else {
      setError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await load();
      if (!active) return;
    })();
    return () => {
      active = false;
    };
  }, [load]);

  // 60초마다 갱신 (원장님이 알림을 등록하면 곧바로 보이도록)
  useEffect(() => {
    const timer = setInterval(() => {
      load();
    }, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const summary = data?.summary || { total: 0, overdue: 0, due_soon: 0, in_progress: 0 };
  const reminders = data?.reminders || [];
  const unreadReminders = reminders.filter((r) => !r.read).length;
  const badge = (summary.total || 0) + unreadReminders;

  async function onOpenChange(next) {
    setOpen(next);
    if (next) {
      load();
      if (unreadReminders > 0) {
        const res = await ackHomeworkReminders();
        if (res && res.ok) {
          setData((prev) =>
            prev ? { ...prev, reminders: (prev.reminders || []).map((r) => ({ ...r, read: true })) } : prev
          );
        }
      }
    }
  }

  function goToGame(assignment) {
    const first = (assignment.games || []).find((g) => !g.completed) || (assignment.games || [])[0];
    setOpen(false);
    if (first?.game_code) navigate(`/student/games/${first.game_code}`);
    else navigate('/student/games');
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="student-homework-bell"
          aria-label={summary.total > 0 ? `미완료 게임 숙제 ${summary.total}건` : '숙제 알림'}
          className="relative flex items-center justify-center w-9 h-9 rounded-md hover:bg-slate-100 transition-colors"
        >
          <Bell className="w-5 h-5 text-slate-600" />
          {badge > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-indigo-600" />
            게임 숙제 알림
          </p>
          <p className="text-xs text-slate-500 mt-0.5" data-testid="student-homework-headline">
            {loading
              ? '숙제 이력을 확인하고 있어요…'
              : summary.total > 0
              ? `미완료 게임 숙제 ${summary.total}건이 있습니다`
              : '미완료 게임 숙제가 없습니다'}
          </p>
          {!loading && summary.total > 0 && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {summary.overdue > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  지연 {summary.overdue}건
                </span>
              )}
              {summary.due_soon > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  오늘 마감 {summary.due_soon}건
                </span>
              )}
              {summary.in_progress > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  진행중 {summary.in_progress}건
                </span>
              )}
            </div>
          )}
        </div>

        <div className="max-h-[360px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          ) : error ? (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">
              알림을 불러오지 못했어요. 잠시 후 다시 확인해주세요.
            </p>
          ) : (data?.assignments || []).length === 0 && reminders.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
              <p className="text-xs text-slate-500">오늘 할 게임 숙제를 모두 마쳤어요!</p>
              <p className="text-[11px] text-slate-400 mt-0.5">원하는 게임으로 자유롭게 복습해보세요.</p>
            </div>
          ) : (
            <>
              {reminders.length > 0 && (
                <div className="border-b border-amber-100 bg-amber-50/50">
                  <p className="px-4 pt-2.5 text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                    <Megaphone className="w-3 h-3" />
                    선생님 알림
                  </p>
                  {reminders.slice(0, 2).map((r) => (
                    <div key={r.id} className="px-4 py-2">
                      <p className="text-xs font-medium text-slate-800">{r.title}</p>
                      <p
                        className={
                          'text-[11.5px] text-slate-600 whitespace-pre-line leading-relaxed ' +
                          (expanded[r.id] ? '' : 'line-clamp-3')
                        }
                      >
                        {r.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                        className="text-[10.5px] font-medium text-indigo-600 hover:text-indigo-700 mt-0.5"
                      >
                        {expanded[r.id] ? '접기' : '더 보기'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(data?.assignments || []).map((a) => {
                const meta = statusMeta(a.status);
                const games = (a.games || []).filter((g) => !g.completed);
                return (
                  <button
                    key={a.assignment_id}
                    type="button"
                    onClick={() => goToGame(a)}
                    className="w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border', meta.tone)}>
                        {meta.label}
                      </span>
                      <p className="text-sm font-medium text-slate-800 truncate flex-1">{a.title}</p>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    </div>
                    <p className="text-[11.5px] text-slate-500 mt-1 truncate">
                      {games.map((g) => g.game_name).join(' · ') || '게임 학습'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      마감 {formatDueAt(a.due_at)}
                      {a.status === 'OVERDUE' && a.overdue_days > 0 && (
                        <span className="text-rose-600 font-medium ml-1">{formatOverdue(a.overdue_days)}</span>
                      )}
                    </p>
                  </button>
                );
              })}

            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setOpen(false);
            navigate('/student/games');
          }}
          className="w-full px-4 py-2.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 border-t border-slate-100"
        >
          게임 숙제 전체 보기
        </button>
      </PopoverContent>
    </Popover>
  );
}
