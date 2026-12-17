import React, { useMemo } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { KOREAN_LEVELS, koreanCurriculum } from '@/data/koreanWebzine.js';
import { unitProgress } from '@/lib/koreanStudy.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanStepRoadmap — 초보 1~5 · 중급 1~5 열 단계 로드맵
 *
 * 성헌님 확정(2026-12-18)
 *  · 잠금은 없다. 누구나 순서대로 쉽게 따라가되, "지금 내 단계"가 한눈에 보여야 한다.
 *  · 학생 화면(웹진·마이페이지)과 원장 화면이 같은 값을 쓴다 — 진행은 unitProgress 한 곳에서.
 *
 * props
 *   study   학습 기록(loadStudy 결과)
 *   level   배정된 반 ('beginner' | 'intermediate') — 없으면 초급부터
 *   onOpen  단계를 누르면 그 단원 열기 (없으면 누를 수 없는 표시용)
 *   compact 원장·본사 화면용 작은 칩
 */
export default function KoreanStepRoadmap({
  study, level, accent = '#B4232A', onOpen, compact = false, showOtherLevel = true,
}) {
  const { t, lang } = useKLang();
  const curriculum = useMemo(() => koreanCurriculum(), []);

  const rows = useMemo(() => {
    const done = (id) => unitProgress(study, id).done;
    const byLevel = { beginner: [], intermediate: [] };
    for (const step of curriculum) {
      byLevel[step.level].push({ ...step, done: done(step.id) });
    }
    // 지금 내 단계 — 배정된 반의 첫 미완료 단계 → 다 끝났으면 다른 반 첫 미완료
    const own = byLevel[level === 'intermediate' ? 'intermediate' : 'beginner'];
    const next = own.find((s) => !s.done) || byLevel[level === 'intermediate' ? 'beginner' : 'intermediate'].find((s) => !s.done) || null;
    return { byLevel, currentId: next?.id || '', levels: ['beginner', 'intermediate'] };
  }, [curriculum, study, level]);

  const groups = showOtherLevel ? rows.levels : [level === 'intermediate' ? 'intermediate' : 'beginner'];

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1" data-testid="korean-step-roadmap-compact" data-current={rows.currentId}>
        {curriculum.map((step) => {
          const done = unitProgress(study, step.id).done;
          const current = rows.currentId === step.id;
          return (
            <span
              key={step.id}
              title={`${step.step} · ${step.title}`}
              data-testid={`korean-step-chip-${step.id}`}
              data-done={done ? 'true' : 'false'}
              data-current={current ? 'true' : 'false'}
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-1.5 py-[2px] text-[10px] font-bold',
                done ? 'bg-emerald-50 text-emerald-700' : current ? 'text-white' : 'bg-slate-100 text-slate-400',
              )}
              style={current && !done ? { backgroundColor: accent } : undefined}
            >
              {done ? '✓' : ''}{step.step}
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-2" data-testid="korean-step-roadmap" data-current={rows.currentId}>
      {groups.map((lv) => {
        const info = KOREAN_LEVELS[lv];
        const steps = rows.byLevel[lv];
        const doneCount = steps.filter((s) => s.done).length;
        return (
          <div key={lv} className="rounded-2xl border border-slate-200 bg-white p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-black text-slate-700">
                {info.emoji} {t(info.label)} <span className="font-semibold text-slate-400">· {t(info.slot)}</span>
              </p>
              <p className="text-[10.5px] font-bold text-slate-400">{doneCount}/5</p>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {steps.map((step) => {
                const current = rows.currentId === step.id;
                const Wrapper = onOpen ? 'button' : 'div';
                return (
                  <Wrapper
                    key={step.id}
                    {...(onOpen ? { type: 'button', onClick: () => onOpen(step.id) } : {})}
                    data-testid={`korean-step-${step.id}`}
                    data-done={step.done ? 'true' : 'false'}
                    data-current={current ? 'true' : 'false'}
                    className={cn(
                      'relative flex flex-col items-center rounded-xl border px-1 pb-1.5 pt-2 text-center transition',
                      step.done ? 'border-emerald-200 bg-emerald-50/70' : current ? 'bg-white shadow-sm' : 'border-slate-200 bg-slate-50',
                      onOpen ? 'hover:-translate-y-0.5 hover:shadow' : '',
                    )}
                    style={current && !step.done ? { borderColor: accent, boxShadow: `0 0 0 1px ${accent}33` } : undefined}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white',
                        step.done ? 'bg-emerald-500' : current ? '' : 'bg-slate-300',
                      )}
                      style={!step.done && current ? { backgroundColor: accent } : undefined}
                    >
                      {step.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : step.no}
                    </span>
                    <span className={cn('mt-1 text-[9.5px] font-black leading-tight', step.done ? 'text-emerald-700' : current ? 'text-slate-900' : 'text-slate-500')}>
                      {t(step.step)}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-[8.5px] leading-tight text-slate-500" data-no-i18n>
                      {lang === 'ko' ? step.title : step.title_en}
                    </span>
                    {current ? (
                      <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-full px-1.5 py-[1px] text-[7.5px] font-black text-white" style={{ backgroundColor: accent }}>
                        {t('지금')}
                      </span>
                    ) : null}
                  </Wrapper>
                );
              })}
            </div>
          </div>
        );
      })}
      {rows.currentId ? null : (
        <p className="flex items-center justify-center gap-1 rounded-xl bg-emerald-50 px-2 py-1.5 text-[11px] font-bold text-emerald-700">
          <Lock className="h-3 w-3" /> {t('10단계를 모두 마쳤습니다 — 복습으로 이어 가세요!')}
        </p>
      )}
    </div>
  );
}
