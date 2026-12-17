import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Flame, CalendarCheck, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * KoreanWeeklyPanel — 주 3회 예습·복습 + 주간 학습시간(60분) 달성표
 *
 * 성헌님 지시(2026-12-17): "주 3회를 했는지, 그래프로 1시간씩 풀었는지 안 풀었으면 빨간불".
 *  · 월~일 7칸: 하루 10분 이상 학습하면 그날 달성(✔)
 *  · 막대 그래프: 하루 학습 시간(분), 점선 = 주간 목표 60분 기준선
 *  · 주 3회 또는 60분을 못 채우면 🔴 빨간불 (학생 화면 경고 배너 / 원장 화면 필터)
 */
export default function KoreanWeeklyPanel({
  weekly,
  accent = '#B4232A',
  compact = false,
  onStart,
  title = '이번 주 예습·복습',
  className = '',
}) {
  if (!weekly) return null;
  const { days, achievedDays, totalMinutes, goalDays, goalMinutes, metDays, metMinutes, red, maxMinutes } = weekly;

  return (
    <section className={cn('rounded-2xl border bg-white p-4 shadow-sm sm:p-5', red ? 'border-rose-200' : 'border-emerald-200', className)} data-testid="korean-week-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.16em] text-slate-400">WEEKLY ROUTINE · MON–SUN</p>
          <h3 className="mt-0.5 text-base font-bold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">주 3회 예습·복습 · 주간 60분 — 하루 10분부터 그날 달성으로 칩니다.</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              metDays ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}
            data-testid="korean-week-days"
          >
            <CalendarCheck className="h-3 w-3" /> 주 3회 {achievedDays}/{goalDays}
          </span>
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              metMinutes ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}
            data-testid="korean-week-minutes"
          >
            <Clock className="h-3 w-3" /> {totalMinutes}/{goalMinutes}분
          </span>
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              red ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white')}
            data-testid="korean-week-status"
            data-red={red ? 'true' : 'false'}
          >
            {red ? <><AlertTriangle className="h-3 w-3" /> 🔴 미달성</> : <><CheckCircle2 className="h-3 w-3" /> 🟢 달성</>}
          </span>
        </div>
      </div>

      {/* 요일 칸 */}
      <div className="mt-3 grid grid-cols-7 gap-1.5" data-testid="korean-week-daychips">
        {days.map((d) => (
          <div
            key={d.key}
            data-testid={`korean-day-${d.key}`}
            data-minutes={d.minutes}
            data-achieved={d.achieved ? 'true' : 'false'}
            className={cn(
              'rounded-xl border px-1 py-2 text-center',
              d.isToday ? 'ring-2 ring-offset-1' : '',
              d.achieved ? 'border-emerald-200 bg-emerald-50' : d.isFuture ? 'border-slate-100 bg-slate-50/60' : 'border-slate-200 bg-white',
            )}
            style={d.isToday ? { borderColor: accent, boxShadow: `0 0 0 2px ${accent}22` } : undefined}
          >
            <p className="text-[11px] font-bold text-slate-500">{d.label}</p>
            <p className={cn('mt-0.5 text-sm font-bold', d.achieved ? 'text-emerald-700' : d.minutes > 0 ? 'text-amber-600' : 'text-slate-300')}>
              {d.minutes > 0 ? `${d.minutes}분` : '·'}
            </p>
            <p className="mt-0.5 text-[10px]">{d.achieved ? '✔' : d.isToday ? '오늘' : ''}</p>
          </div>
        ))}
      </div>

      {/* 막대 그래프 */}
      {!compact ? (
        <div className="mt-4">
          <div className="relative h-28 rounded-xl bg-slate-50 px-2 pb-5 pt-2" data-testid="korean-week-chart">
            {/* 목표 60분 기준선 */}
            <div className="flex h-full items-end gap-2">
              {days.map((d) => {
                const h = Math.max(2, Math.round((d.minutes / maxMinutes) * 76));
                return (
                  <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[9px] font-bold text-slate-400">{d.minutes > 0 ? d.minutes : ''}</span>
                    <div
                      data-testid={`korean-week-bar-${d.key}`}
                      data-minutes={d.minutes}
                      className={cn('w-full rounded-t-md transition-all', d.achieved ? 'bg-emerald-500' : d.minutes > 0 ? 'bg-amber-400' : 'bg-slate-200')}
                      style={{ height: `${h}px` }}
                    />
                    <span className={cn('text-[10px] font-semibold', d.isToday ? 'text-slate-900' : 'text-slate-400')}>{d.label}</span>
                  </div>
                );
              })}
            </div>
            <div
              className="pointer-events-none absolute right-2 text-[9px] font-bold text-rose-500"
              data-testid="korean-week-goal-line"
              style={{ bottom: `${18 + (goalMinutes / maxMinutes) * 76}px` }}
            >
              목표 {goalMinutes}분
            </div>
            <div
              className="pointer-events-none absolute inset-x-2 border-t border-dashed border-rose-400/70"
              style={{ bottom: `${18 + (goalMinutes / maxMinutes) * 76}px` }}
            />
          </div>
        </div>
      ) : null}

      {red ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2.5" data-testid="korean-red-banner">
          <p className="text-[14px] font-semibold leading-relaxed text-rose-700">
            🔴 이번 주가 아직 부족해요 — {metDays ? '' : `주 3회 중 ${achievedDays}회`}{!metDays && !metMinutes ? ' · ' : ''}{metMinutes ? '' : `${goalMinutes}분 중 ${totalMinutes}분`}.
            오늘 단원 하나만 읽어도 빨간불이 풀립니다.
          </p>
          {onStart ? (
            <button
              type="button"
              onClick={onStart}
              data-testid="korean-red-banner-cta"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              <Flame className="h-3.5 w-3.5" /> 오늘 예습 시작 <ArrowRight className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
