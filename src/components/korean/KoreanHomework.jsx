import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, Gamepad2, RotateCcw, Sparkles, Target, Trophy } from 'lucide-react';
import { completeDrill, homeworkWithProgress } from '@/lib/koreanHomework.js';
import { syncLearnerRemote } from '@/lib/koreanStudy.js';
import { KOREAN_DOMAINS } from '@/data/koreanLevelTest.js';
import { getKoreanUnit } from '@/data/koreanWebzine.js';
import { useKLang } from '@/lib/koreanI18n.jsx';
import { cn } from '@/lib/utils';

/**
 * KoreanHomework — 이번 주 내 맞춤 숙제 (약점 자동 배정)
 *
 * 입학진단 5영역 + 게임 오답노트로 가장 약한 곳을 골라 3개 숙제를 준다.
 *   ① 약점 영역 연습 3문제  ② 웹진 단원 다시 읽기  ③ 게임 80점 재도전
 * 학생 화면 맨 위에 두고, 완료하면 초록 체크가 된다. (한 화면에 한 가지 행동)
 */
export default function KoreanHomework({
  profile,
  academyCode = 'koreanclick',
  accent = '#B4232A',
  onGoGame,
  onGoPrep,
  onChanged,
}) {
  const { tasks } = useMemo(() => homeworkWithProgress(profile, academyCode), [profile, academyCode]);
  const { t } = useKLang();
  /** 숙제 제목·설명·버튼은 화면 언어로 다시 만든다 (원본은 한국어 데이터) */
  const view = (task) => {
    if (task.kind === 'drill') {
      const d = KOREAN_DOMAINS.find((x) => x.id === task.domain);
      return {
        title: `${d?.emoji || ''} ${t(d?.label || '')} ${t('3문제')}`.trim(),
        desc: `${t(d?.desc || '')} — ${t('약점 영역을 짧게 잡습니다.')}`,
        cta: t('연습 시작'),
      };
    }
    if (task.kind === 'unit') {
      const unit = getKoreanUnit(task.unitId);
      return {
        title: t('📖 웹진 「{title}」 다시 읽기', { title: unit?.title || t('단원') }),
        desc: t('이해 확인 3문제까지 다시 통과하면 완료됩니다.'),
        cta: t('웹진 열기'),
      };
    }
    return { title: t('🎮 게임 다시 도전 · 80점'), desc: t('틀린 카드가 나온 단원입니다. 80점을 넘으면 완료.'), cta: t('게임 시작') };
  };
  const [openTaskId, setOpenTaskId] = useState(null);
  const [picks, setPicks] = useState({});
  const [checked, setChecked] = useState(false);

  const doneCount = tasks.filter((t) => t.done).length;
  const openTask = tasks.find((t) => t.id === openTaskId) || null;

  function openDrill(task) {
    setOpenTaskId(task.id);
    setPicks({});
    setChecked(false);
  }

  function submitDrill(task) {
    const correct = task.questions.filter((q) => picks[q.id] === q.options[q.answer]).length;
    const score = Math.round((correct / task.questions.length) * 100);
    setChecked(true);
    if (score >= 67) {
      completeDrill(academyCode, task.id, score);
      // 원장 화면 숙제 현황에 바로 뜨게 서버에도 한 줄 남긴다(실패해도 화면은 그대로).
      syncLearnerRemote({
        action: 'study',
        academy_code: academyCode,
        learner_id: profile?.enrollment?.learnerId || '',
        learner_name: profile?.enrollment?.name || '',
        level: profile?.enrollment?.level || '',
        kind: 'drill',
        stage_id: task.domain,
        minutes: 2,
        check_score: score,
      });
      onChanged?.();
    }
  }

  const drillCorrect = openTask ? openTask.questions.filter((q) => picks[q.id] === q.options[q.answer]).length : 0;

  return (
    <section className="rounded-3xl border-2 border-amber-200 bg-amber-50/50 p-5 shadow-sm sm:p-6" data-testid="korean-homework">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[12px] font-bold text-amber-700">
            <Target className="h-4 w-4" /> {t('이번 주 내 맞춤 숙제')}
          </p>
          <h2 className="mt-2 text-xl font-bold text-slate-900">
            {doneCount === tasks.length ? t('이번 주 숙제를 모두 마쳤어요! 🎉') : t('숙제 {a} / {b} 완료', { a: doneCount, b: tasks.length })}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            {t('진단 점수와 게임 오답에서 가장 약한 곳만 골라 만들었어요. 하루 하나면 충분합니다.')}
          </p>
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-amber-700" data-testid="korean-homework-progress">
          {doneCount}/{tasks.length}
        </span>
      </div>

      <ol className="mt-4 space-y-2.5">
        {tasks.map((task, i) => (
          <li
            key={task.id}
            data-testid={`korean-homework-task-${task.id}`}
            data-done={task.done ? 'true' : 'false'}
            className={cn('rounded-2xl border-2 bg-white p-4', task.done ? 'border-emerald-200' : 'border-slate-200')}
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-slate-900">{view(task).title}</p>
                <p className="mt-0.5 text-sm text-slate-500">{view(task).desc}</p>
              </div>
              {task.done
                ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {t('완료')}</span>
                : <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-500"><Circle className="h-3.5 w-3.5" /> {t('남음')}</span>}
            </div>

            {!task.done ? (
              <div className="mt-3">
                {task.kind === 'drill' ? (
                  <button
                    type="button"
                    onClick={() => openDrill(task)}
                    data-testid={`korean-homework-start-${task.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Sparkles className="h-4 w-4" /> {view(task).cta} <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
                {task.kind === 'unit' ? (
                  <button
                    type="button"
                    onClick={() => onGoPrep?.(task.unitId)}
                    data-testid={`korean-homework-start-${task.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    📖 {view(task).cta} <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
                {task.kind === 'game' ? (
                  <button
                    type="button"
                    onClick={() => onGoGame?.(task.stageId)}
                    data-testid={`korean-homework-start-${task.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Gamepad2 className="h-4 w-4" /> {view(task).cta} <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* 영역 연습 3문제 — 그 자리에서 바로 */}
            {openTaskId === task.id && task.kind === 'drill' ? (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4" data-testid="korean-drill">
                {task.questions.map((q, qi) => (
                  <div key={q.id} className="mb-3 last:mb-0">
                    <p className="text-sm font-bold text-slate-900">{qi + 1}. {q.q}</p>
                    <div className="mt-1.5 grid gap-1.5">
                      {q.options.map((option) => {
                        const chosen = picks[q.id] === option;
                        const isAnswer = option === q.options[q.answer];
                        const tone = checked
                          ? isAnswer ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : chosen ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-500'
                          : chosen ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700';
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => { if (!checked) setPicks((p) => ({ ...p, [q.id]: option })); }}
                            data-testid="korean-drill-option"
                            data-answer={isAnswer ? 'true' : 'false'}
                            className={cn('rounded-lg border px-3 py-2 text-left text-sm font-semibold', tone)}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {!checked ? (
                    <button
                      type="button"
                      onClick={() => submitDrill(task)}
                      disabled={task.questions.some((q) => !picks[q.id])}
                      data-testid="korean-drill-submit"
                      className="rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                      style={{ backgroundColor: accent }}
                    >
                      {t('채점하기')}
                    </button>
                  ) : (
                    <>
                      <p className={cn('text-sm font-bold', drillCorrect >= 2 ? 'text-emerald-700' : 'text-rose-600')} data-testid="korean-drill-result">
                        {drillCorrect >= 2 ? <><Trophy className="mr-1 inline h-4 w-4" />{t('{a}/{b} 통과! 숙제 완료', { a: drillCorrect, b: task.questions.length })}</> : t('{a}/{b} — 설명을 보고 다시 풀어요', { a: drillCorrect, b: task.questions.length })}
                      </p>
                      <button type="button" onClick={() => { setChecked(false); setPicks({}); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600">
                        <RotateCcw className="h-3.5 w-3.5" /> {t('다시 풀기')}
                      </button>
                      <button type="button" onClick={() => setOpenTaskId(null)} className="rounded-lg px-3 py-2 text-xs font-bold text-slate-500">{t('닫기')}</button>
                    </>
                  )}
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
