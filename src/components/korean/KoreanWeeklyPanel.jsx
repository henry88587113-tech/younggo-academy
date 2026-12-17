import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Flame, CalendarCheck, ArrowRight } from 'lucide-react';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanWeeklyPanel — 주 3회 예습·복습 + 주간 학습시간(60분) 달성표
 *
 * 성헌님 지시(2026-12-17): "주 3회를 했는지, 그래프로 1시간씩 풀었는지 안 풀었으면 빨간불".
 *  · 월~일 7칸: 하루 10분 이상 학습하면 그날 달성(✔)
 *  · 막대 그래프: 하루 학습 시간(분), 점선 = 주간 목표 60분 기준선
 *  · 주 3회 또는 60분을 못 채우면 🔴 빨간불 (학생 화면 경고 배너 / 원장 화면 필터)
 */
const DAY_LABELS = {
  ko: ['월', '화', '수', '목', '금', '토', '일'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  ja: ['月', '火', '水', '木', '金', '土', '日'],
  vi: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
  id: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
  zh: ['一', '二', '三', '四', '五', '六', '日'],
};
export default function KoreanWeeklyPanel({
  weekly,
  accent = '#B4232A',
  compact = false,
  onStart,
  title = '이번 주 예습·복습',
  className = '',
}) {
  const { t, lang } = useKLang();
  if (!weekly) return null;
  const { days, achievedDays, totalMinutes, goalDays, goalMinutes, metDays, metMinutes, red, maxMinutes } = weekly;
  const dayLabel = (d, i) => ((DAY_LABELS[lang] || DAY_LABELS.en)[i] || (lang === 'ko' ? d.label : (d.label_en || d.label)));

  return (
    <section className={cn('rounded-2xl border bg-white p-4 shadow-sm sm:p-5', red ? 'border-rose-200' : 'border-emerald-200', className)} data-testid="korean-week-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.16em] text-slate-400">WEEKLY ROUTINE · MON–SUN</p>
          <h3 className="mt-0.5 text-base font-bold text-slate-900">{t(title)}</h3>
          <p className="mt-0.5 text-[12px] text-slate-500">{t('주 3회 예습·복습 · 주간 60분 — 하루 10분부터 그날 달성으로 칩니다.')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              metDays ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}
            data-testid="korean-week-days"
          >
            <CalendarCheck className="h-3 w-3" /> {t('주 3회 {a}/{b}', { a: achievedDays, b: goalDays })}
          </span>
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              metMinutes ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}
            data-testid="korean-week-minutes"
          >
            <Clock className="h-3 w-3" /> {t('{a}/{b}분', { a: totalMinutes, b: goalMinutes })}
          </span>
          <span
            className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              red ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white')}
            data-testid="korean-week-status"
            data-red={red ? 'true' : 'false'}
          >
            {red ? <><AlertTriangle className="h-3 w-3" /> {t('🔴 미달성')}</> : <><CheckCircle2 className="h-3 w-3" /> {t('🟢 달성')}</>}
          </span>
        </div>
      </div>

      {/* 요일 칸 */}
      <div className="mt-3 grid grid-cols-7 gap-1.5" data-testid="korean-week-daychips">
        {days.map((d, i) => (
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
            <p className="text-[11px] font-bold text-slate-500">{dayLabel(d, i)}</p>
            <p className={cn('mt-0.5 text-sm font-bold', d.achieved ? 'text-emerald-700' : d.minutes > 0 ? 'text-amber-600' : 'text-slate-300')}>
              {d.minutes > 0 ? t('{n}분', { n: d.minutes }) : '·'}
            </p>
            <p className="mt-0.5 text-[10px]">{d.achieved ? '✔' : d.isToday ? t('오늘') : ''}</p>
          </div>
        ))}
      </div>

      {/* 막대 그래프 */}
      {!compact ? (
        <div className="mt-4">
          <div className="relative h-28 rounded-xl bg-slate-50 px-2 pb-5 pt-2" data-testid="korean-week-chart">
            {/* 목표 60분 기준선 */}
            <div className="flex h-full items-end gap-2">
              {days.map((d, i) => {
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
                    <span className={cn('text-[10px] font-semibold', d.isToday ? 'text-slate-900' : 'text-slate-400')}>{dayLabel(d, i)}</span>
                  </div>
                );
              })}
            </div>
            <div
              className="pointer-events-none absolute right-2 text-[9px] font-bold text-rose-500"
              data-testid="korean-week-goal-line"
              style={{ bottom: `${18 + (goalMinutes / maxMinutes) * 76}px` }}
            >
              {t('목표 {n}분', { n: goalMinutes })}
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
            🔴 {t('이번 주가 아직 부족해요')} — {t('주 3회 중 {a}회', { a: achievedDays })} · {t('{b}분 중 {a}분', { a: totalMinutes, b: goalMinutes })}.{' '}
            {/* 실제 달성 규칙(주 3회 + 60분을 모두)과 같은 말만 한다 — '단원 하나 읽으면 풀린다'는 안내는 사실과 달라 지운다 */}
            {metDays && !metMinutes
              ? t('주 3회는 채웠어요. 남은 {a}분을 더 채우면 빨간불이 꺼집니다.', { a: Math.max(0, goalMinutes - totalMinutes) })
              : !metDays && metMinutes
                ? t('60분은 채웠어요. 하루 10분 이상 남은 {a}회를 더 하면 빨간불이 꺼집니다.', { a: Math.max(0, goalDays - achievedDays) })
                : t('오늘 10분만 학습해도 오늘 하루가 달성으로 잡힙니다. 주 3회·60분을 모두 채우면 빨간불이 꺼집니다.')}
          </p>
          {onStart ? (
            <button
              type="button"
              onClick={onStart}
              data-testid="korean-red-banner-cta"
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              <Flame className="h-3.5 w-3.5" /> {t('오늘 예습 시작')} <ArrowRight className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
